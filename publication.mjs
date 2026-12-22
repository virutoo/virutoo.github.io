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
import { collect, validateSnapshot, get } from "./sync.mjs";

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

export const repository = "virutoo/virutoo.github.io";
const prefix = "automation/metadata-";
const env = process.env;
const summary = (text) => appendFileSync(env.GITHUB_STEP_SUMMARY, text + "\n");
const output = (k, v) => appendFileSync(env.GITHUB_OUTPUT, k + "=" + v + "\n");

export function checkDiff(dir, plan, head) {
  if (
    !/^[a-f0-9]{40}$/.test(head) ||
    !plan.changes.length ||
    git(dir, "rev-list", "--parents", "-1", head) !== head + " " + plan.base ||
    git(dir, "diff", "--no-renames", "--name-status", plan.base, head) !==
      "M\t" + file ||
    git(dir, "ls-tree", head, "--", file).split(" ")[0] !== "100644" ||
    digest(execFileSync("git", ["show", head + ":" + file], { cwd: dir })) !==
      plan.hash
  )
    throw Error("Expected one current, verified metadata-only commit");
}

// Use the base checkout for validation. Never import or execute head code here.
export async function review(dir, pr, request = fetch) {
  const { base, head, user } = pr;
  if (!head.ref.startsWith("automation/") && user.type !== "Bot") return;
  if (
    base.ref !== "main" ||
    base.repo.full_name !== repository ||
    head.repo?.full_name !== repository ||
    head.ref !== prefix + base.sha ||
    user.login !== "github-actions[bot]" ||
    user.type !== "Bot"
  )
    throw Error("Unknown automated proposal");
  const plan = await prepare(dir, base.sha, request);
  checkDiff(dir, plan, head.sha);
  return plan.hash;
}

export function protectedMain(rules) {
  const has = (type) => rules.some((r) => r.type === type);
  return (
    ["deletion", "non_fast_forward", "pull_request"].every(has) &&
    rules.some(
      (r) =>
        r.type === "required_status_checks" &&
        r.parameters?.strict_required_status_checks_policy === true &&
        r.parameters.required_status_checks.some(
          (c) => c.context === "build" && c.integration_id === 15368,
        ),
    )
  );
}

function remote(dir, branch) {
  const origin = "https://github.com/" + repository + ".git";
  return {
    read: (suffix) => get("/repos/" + repository + suffix),
    fetch: () => {
      git(dir, "fetch", "--no-tags", origin, "refs/heads/" + branch);
      return git(dir, "rev-parse", "FETCH_HEAD");
    },
    push: () =>
      git(
        dir,
        "-c",
        "credential.helper=",
        "-c",
        "credential.helper=!gh auth git-credential",
        "push",
        origin,
        "HEAD:refs/heads/" + branch,
      ),
    open: async (payload) => {
      // Never retry a POST blindly. Reconcile using the branch on the next run.
      const r = await fetch(
        "https://api.github.com/repos/" + repository + "/pulls",
        {
          method: "POST",
          redirect: "error",
          signal: AbortSignal.timeout(20000),
          headers: {
            Authorization: "Bearer " + env.GH_TOKEN,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );
      if (!r.ok)
        throw Error(
          "PR creation HTTP " +
            r.status +
            " — check Actions PR policy and retry with the existing branch",
        );
      return r.json();
    },
  };
}

export async function propose(dir, plan, expected, io, log = summary) {
  const branch = prefix + plan.base;
  if (
    !plan.changes.length ||
    plan.hash !== expected ||
    digest(plan.bytes) !== expected
  )
    throw Error("Candidate expired");
  io ??= remote(dir, branch);
  async function guard() {
    if (
      (await io.read("/branches/main")).commit.sha !== plan.base ||
      !protectedMain(await io.read("/rules/branches/main"))
    )
      throw Error("Stale main or missing required protections");
  }
  await guard();
  const pulls = await io.read("/pulls?base=main&state=open&per_page=100");
  if (pulls.length >= 100) throw Error("Incomplete PR inventory");
  const pending = pulls.find(
    (p) =>
      p.head.repo?.full_name === repository && p.head.ref.startsWith(prefix),
  );
  if (pending)
    return log(
      "Already pending PR #" +
        Number(pending.number) +
        " — review before another proposal.",
    );
  const prior = await io.read("/pulls?state=all&head=virutoo:" + branch);
  if (prior.length)
    return log(
      "Previously proposed in #" +
        Number(prior[0].number) +
        " — owner review required.",
    );
  const refs = await io.read("/git/matching-refs/heads/" + branch);
  const existing = refs.find((r) => r.ref === "refs/heads/" + branch);
  const sha = existing ? io.fetch() : commit(dir, plan, expected);
  checkDiff(dir, plan, sha);
  await guard();
  if (!existing) io.push();
  log(
    "Proposal branch " +
      branch +
      " at " +
      sha +
      " · metadata SHA-256 " +
      expected,
  );
  if ((await io.read("/git/ref/heads/" + branch)).object.sha !== sha)
    throw Error("Branch moved");
  await guard();
  const pr = await io.open({
    title: "Refresh verified project metadata",
    base: "main",
    head: branch,
    maintainer_can_modify: false,
    body: [
      "Only src/metadata.json may change.",
      ...plan.changes,
      "Base " + plan.base,
      "Head " + sha,
      "SHA-256 " + expected,
      "Source run https://github.com/" +
        repository +
        "/actions/runs/" +
        env.GITHUB_RUN_ID,
      "Owner must approve workflow execution, verify build on this revision and merge manually.",
    ].join("\n\n"),
  });
  if (
    pr.head.sha !== sha ||
    pr.base.sha !== plan.base ||
    pr.head.ref !== branch ||
    pr.base.ref !== "main" ||
    !Number.isSafeInteger(pr.number)
  )
    throw Error("PR moved, review required");
  log(
    "Opened https://github.com/" +
      repository +
      "/pull/" +
      pr.number +
      " · validation pending owner authorization.",
  );
}

export async function audit(read = get, log = summary) {
  const repo = "/repos/" + repository;
  const pulls = await read(repo + "/pulls?base=main&state=open&per_page=100");
  if (pulls.length >= 100) throw Error("Incomplete PR inventory");
  const pending = pulls.filter(
    (pr) =>
      pr.head.repo?.full_name === repository && pr.head.ref.startsWith(prefix),
  );
  if (!pending.length) log("No open metadata proposals.");
  let failed = false;
  for (const pr of pending) {
    if (!/^[a-f0-9]{40}$/.test(pr.head.sha)) throw Error("Invalid head");
    const runs = await read(
      repo +
        "/actions/workflows/pages.yml/runs?event=pull_request&head_sha=" +
        pr.head.sha,
    );
    const run = runs.workflow_runs.find(
      (r) => r.head_sha === pr.head.sha && r.event === "pull_request",
    );
    const jobs =
      run && Number.isSafeInteger(run.id)
        ? (await read(repo + "/actions/runs/" + run.id + "/jobs")).jobs
        : [];
    const build = jobs.find((j) => j.name === "build");
    log(
      "PR #" +
        Number(pr.number) +
        " · " +
        pr.head.sha +
        " · " +
        (run ? "run " + Number(run.id) : "missing run") +
        " · " +
        (build?.conclusion || "awaiting validation"),
    );
    if (build?.conclusion !== "success") failed = true;
  }
  if (failed)
    throw Error("Review workflow approval and validation before merging");
}

async function run(mode) {
  const dir = process.cwd(),
    base = env.GITHUB_SHA;
  if (mode === "audit") return audit();
  if (mode === "marker") {
    writeFileSync(
      "dist/metadata-revision.txt",
      digest(readFileSync(file)) + "\n",
    );
    return;
  }
  if (mode === "review") {
    const pr = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH)).pull_request;
    const hash = await review(dir, pr);
    summary(
      hash
        ? "Verified metadata PR at " + pr.head.sha + " · SHA-256 " + hash
        : "Human submission. Owner review required for content, workflows and policy.",
    );
    return;
  }
  const active = enabled(env);
  const preview =
    mode === "plan" && env.GITHUB_EVENT_NAME === "workflow_dispatch";
  if (!active && !preview) {
    if (mode !== "plan") throw Error("Scheduled proposals disabled");
    output("active", false);
    summary("Automatic metadata proposals are disabled.");
    return;
  }
  if (mode === "verify")
    return verify(dir, base, env.TESTED_HASH, env.CHANGED === "true");
  const plan = await prepare(dir, base);
  if (mode === "propose") return propose(dir, plan, env.TESTED_HASH);
  if (mode !== "plan") throw Error("Unknown command");
  const changed = !!plan.changes.length;
  output("active", active);
  output("changed", changed);
  output("hash", plan.hash);
  if (changed && active) writeFileSync(file, plan.bytes);
  summary(
    (preview ? "Read-only preview" : "Scheduled review") +
      " · " +
      base +
      " · SHA-256 " +
      plan.hash +
      "\n\n" +
      (plan.changes.join("  \n") || "No changes"),
  );
  for (const slug of policy.repositories)
    summary(
      "- https://github.com/virutoo/" +
        slug +
        "/releases/tag/" +
        JSON.parse(plan.bytes)[slug].tag,
    );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await run(process.argv[2]);
