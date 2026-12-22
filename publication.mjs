import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  readFileSync,
  writeFileSync,
  appendFileSync,
  lstatSync,
} from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { publishable, policy } from "./policy.mjs";
import { collect, validateSnapshot } from "./sync.mjs";

export const file = "src/metadata.json";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const git = (cwd, ...args) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
export function enabled(env, config = policy) {
  return (
    env.GITHUB_REPOSITORY === "virutoo/virutoo.github.io" &&
    env.GITHUB_REF === "refs/heads/main" &&
    env.GITHUB_EVENT_NAME === "schedule" &&
    env.PORTFOLIO_AUTOMATION === "approved" &&
    publishable(config)
  );
}
export function boundary(dir, base, changed) {
  if (!/^[a-f0-9]{40}$/.test(base) || git(dir, "rev-parse", "HEAD") !== base)
    throw Error("Stale base");
  if (
    !lstatSync(resolve(dir, file)).isFile() ||
    git(dir, "ls-files", "-s", "--", file).split(" ")[0] !== "100644"
  )
    throw Error("Invalid metadata file");
  const names = git(dir, "diff", "--name-only", "HEAD", "--");
  if (
    names !== (changed ? file : "") ||
    git(dir, "ls-files", "--others", "--exclude-standard") ||
    git(dir, "diff", "--cached", "--name-only") ||
    git(dir, "diff", "--summary", "HEAD")
  )
    throw Error("Unexpected workspace change");
}
export async function prepare(dir, base, request = fetch) {
  boundary(dir, base, false);
  const path = resolve(dir, file);
  const original = readFileSync(path, "utf8");
  const before = JSON.parse(original);
  validateSnapshot(before);
  const after = await collect(before, request);
  validateSnapshot(after);
  const changes = [];
  for (const slug of policy.repositories)
    for (const k of policy.fields) {
      if (before[slug][k] !== after[slug][k])
        changes.push(
          slug + " " + k + " " + before[slug][k] + " → " + after[slug][k],
        );
    }
  const bytes = changes.length
    ? JSON.stringify(after, null, 2) + "\n"
    : original;
  return { base, bytes, hash: digest(bytes), changes };
}
export function verify(dir, base, hash, changed) {
  boundary(dir, base, changed);
  const bytes = readFileSync(resolve(dir, file));
  if (digest(bytes) !== hash) throw Error("Candidate changed after validation");
  validateSnapshot(JSON.parse(bytes));
}
export function commit(dir, plan, expected) {
  if (
    !plan.changes.length ||
    plan.hash !== expected ||
    digest(plan.bytes) !== expected
  )
    throw Error("Source moved or no update");
  boundary(dir, plan.base, false);
  writeFileSync(resolve(dir, file), plan.bytes);
  verify(dir, plan.base, expected, true);
  git(dir, "add", "--", file);
  if (git(dir, "diff", "--cached", "--name-only") !== file)
    throw Error("Unexpected staged path");
  git(
    dir,
    "-c",
    "user.name=github-actions[bot]",
    "-c",
    "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit",
    "-m",
    "Refresh verified project metadata",
    "-m",
    plan.changes.join("\n") + "\n\nMetadata-SHA256: " + expected,
  );
  if (
    git(dir, "diff", "--name-only", plan.base, "HEAD") !== file ||
    git(dir, "rev-parse", "HEAD^") !== plan.base ||
    digest(execFileSync("git", ["show", "HEAD:" + file], { cwd: dir })) !==
      expected
  )
    throw Error("Commit differs from tested metadata");
  return git(dir, "rev-parse", "HEAD");
}
export async function needsRecovery(hash, tipMessage, request = fetch) {
  if (!tipMessage.endsWith("Metadata-SHA256: " + hash)) return false;
  const r = await request("https://virutoo.github.io/metadata-revision.txt", {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 404) return true;
  if (!r.ok) throw Error("Live status unavailable");
  return (await r.text()).trim() !== hash;
}
const env = process.env;
function output(k, v) {
  appendFileSync(env.GITHUB_OUTPUT, k + "=" + v + "\n");
}
function summary(text) {
  appendFileSync(env.GITHUB_STEP_SUMMARY, text + "\n");
}
async function run(mode) {
  const dir = process.cwd(),
    base = env.GITHUB_SHA;
  if (mode === "marker") {
    writeFileSync(
      "dist/metadata-revision.txt",
      digest(readFileSync(file)) + "\n",
    );
    return;
  }
  if (!enabled(env)) {
    if (mode !== "plan") throw Error("Scheduled publication disabled");
    output("active", "false");
    summary("Automatic metadata publication is disabled.");
    return;
  }
  if (mode === "verify") {
    verify(dir, base, env.TESTED_HASH, env.CHANGED === "true");
    return;
  }
  const plan = await prepare(dir, base);
  const changed = !!plan.changes.length;
  if (mode === "plan") {
    const recovery =
      !changed &&
      (await needsRecovery(plan.hash, git(dir, "log", "-1", "--format=%B")));
    output("active", changed || recovery);
    output("changed", changed);
    output("hash", plan.hash);
    if (changed) writeFileSync(file, plan.bytes);
    summary(
      "## Verified metadata\nBase " +
        base +
        " · SHA-256 " +
        plan.hash +
        "\n\n" +
        (plan.changes.join("  \n") ||
          (recovery ? "Retry an incomplete deployment" : "No changes")),
    );
    for (const slug of policy.repositories)
      summary(
        "- https://github.com/virutoo/" +
          slug +
          "/releases/tag/" +
          JSON.parse(plan.bytes)[slug].tag,
      );
  } else if (mode === "persist") {
    const sha = commit(dir, plan, env.TESTED_HASH);
    git(
      dir,
      "-c",
      "credential.helper=",
      "-c",
      "credential.helper=!gh auth git-credential",
      "push",
      "origin",
      "HEAD:refs/heads/main",
    );
    output("sha", sha);
    summary("Persisted " + sha + " from tested digest " + plan.hash);
  } else throw Error("Unknown command");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(process.argv[2]);
