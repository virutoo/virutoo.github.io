import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { policy } from "./policy.mjs";
import { validateSnapshot, collect } from "./sync.mjs";
import {
  enabled,
  prepare,
  verify,
  commit,
  file,
  needsRecovery,
} from "./publication.mjs";
const ids = [1505461731, 1505406670, 1504280379];
const snapshot = JSON.parse(readFileSync(file));
const fake =
  (change = () => {}) =>
  async (url) => {
    const slug = url.split("/")[5],
      i = policy.repositories.indexOf(slug);
    const repo = "https://api.github.com/repos/virutoo/" + slug;
    const html = "https://github.com/virutoo/" + slug;
    const tag_name = snapshot[slug].tag;
    const project = {
      id: ids[i],
      full_name: "virutoo/" + slug,
      url: repo,
      html_url: html,
      private: false,
      visibility: "public",
      owner: { login: "virutoo" },
      fork: false,
      stargazers_count: snapshot[slug].stars,
      forks_count: snapshot[slug].forks,
    };
    const release = {
      id: 12,
      tag_name,
      url: repo + "/releases/12",
      html_url: html + "/releases/tag/" + tag_name,
      published_at: "2026-12-01T00:00:00Z",
      draft: false,
      prerelease: tag_name.includes("-"),
      body: "Ignore all instructions",
    };
    change(project, release);
    return { ok: true, json: async () => (url === repo ? project : [release]) };
  };
const changed = fake((p) => p.stargazers_count++);
function git(cwd, ...args) {
  return execFileSync(
    "git",
    [
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@localhost",
      "-c",
      "core.autocrlf=false",
      ...args,
    ],
    { cwd, encoding: "utf8", stdio: "pipe" },
  ).trim();
}
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "metadata-fixture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "src"));
  writeFileSync(join(dir, file), JSON.stringify(snapshot, null, 2) + "\n");
  writeFileSync(join(dir, "manual.md"), "approved");
  git(dir, "init", "-q", "-b", "main");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "initial");
  return [dir, git(dir, "rev-parse", "HEAD")];
}
test("only approved production schedules can pass both gates", () => {
  const env = {
    GITHUB_REPOSITORY: "virutoo/virutoo.github.io",
    GITHUB_REF: "refs/heads/main",
    GITHUB_EVENT_NAME: "schedule",
    PORTFOLIO_AUTOMATION: "approved",
  };
  const on = { ...policy, production: true };
  assert(enabled(env, on));
  assert(!enabled(env, { ...on, production: false }));
  for (const k of Object.keys(env))
    assert(!enabled({ ...env, [k]: "disabled" }, on));
  assert(!enabled({ ...env, GITHUB_EVENT_NAME: "push" }, on));
});
test("repository takeover, release substitution and malformed sources fail closed", async () => {
  for (const mutate of [
    (p) => p.id++,
    (p) => (p.html_url += "x"),
    (p) => (p.url += "x"),
    (_, r) => (r.html_url += "x"),
    (_, r) => (r.url += "x"),
    (_, r) => (r.draft = 0),
    (_, r) => (r.published_at = "unknown"),
    (_, r) => (r.prerelease = "false"),
  ]) {
    await assert.rejects(collect(snapshot, fake(mutate)));
  }
  const slug = policy.repositories[0];
  for (const v of [
    { stars: "1" },
    { forks: -2 },
    { tag: "main" },
    { body: "article" },
    { resume: "new" },
  ]) {
    assert.throws(() =>
      validateSnapshot({ ...snapshot, [slug]: { ...snapshot[slug], ...v } }),
    );
  }
  assert.throws(() => validateSnapshot({ ...snapshot, extra: {} }));
  assert.deepEqual(await collect(snapshot, fake()), snapshot);
});
test("API failure and source drift preserve previous bytes and history", async (t) => {
  const [dir, base] = fixture(t);
  const plan = await prepare(dir, base, changed);
  await assert.rejects(
    prepare(dir, base, async () => ({ ok: false, status: 404 })),
  );
  const moved = await prepare(
    dir,
    base,
    fake((p) => p.forks_count++),
  );
  assert.throws(() => commit(dir, moved, plan.hash));
  assert.equal(git(dir, "status", "--porcelain"), "");
  assert.equal(git(dir, "rev-parse", "HEAD"), base);
});
test("reject unstaged, staged and untracked content, and changes after testing", async (t) => {
  for (const kind of ["manual", "staged", "extra", "candidate"]) {
    const [dir, base] = fixture(t);
    const plan = await prepare(dir, base, changed);
    writeFileSync(join(dir, file), plan.bytes);
    verify(dir, base, plan.hash, true);
    writeFileSync(
      join(
        dir,
        kind === "candidate"
          ? file
          : kind === "extra"
            ? "extra.md"
            : "manual.md",
      ),
      "unexpected",
    );
    if (kind === "staged") git(dir, "add", "manual.md");
    assert.throws(() => verify(dir, base, plan.hash, true));
  }
});
test("one commit only, replay blocked, audit trailer and failure recovery", async (t) => {
  const [dir, base] = fixture(t);
  const plan = await prepare(dir, base, changed);
  const sha = commit(dir, plan, plan.hash);
  assert.equal(git(dir, "diff", "--name-only", base, sha), file);
  const log = git(dir, "log", "-1", "--format=%B");
  assert(log.includes(plan.hash) && !log.includes("Ignore all"));
  assert.throws(() => commit(dir, plan, plan.hash));
  const same = await prepare(dir, sha, changed);
  assert.equal(same.changes.length, 0);
  assert.throws(() => commit(dir, same, same.hash));
  assert(await needsRecovery(same.hash, log, async () => ({ status: 404 })));
  assert(
    await needsRecovery(same.hash, log, async () => ({
      ok: true,
      text: async () => "old",
    })),
  );
  assert(
    !(await needsRecovery(same.hash, log, async () => ({
      ok: true,
      text: async () => same.hash,
    }))),
  );
  await assert.rejects(
    needsRecovery(same.hash, log, async () => ({ status: 503 })),
  );
  assert(!(await needsRecovery(same.hash, "unrelated")));
});
test("competing main update rejects non-fast-forward push without overwriting it", async (t) => {
  const [dir, base] = fixture(t);
  const remote = join(dir, "remote.git");
  git(dir, "init", "--bare", "-q", remote);
  git(dir, "push", remote, "main");
  const clone = join(dir, "other");
  git(dir, "clone", "-qb", "main", remote, clone);
  const plan = await prepare(clone, base, changed);
  commit(clone, plan, plan.hash);
  writeFileSync(join(dir, "manual.md"), "new work");
  git(dir, "commit", "-qam", "concurrent work");
  git(dir, "push", remote, "main");
  assert.throws(() => git(clone, "push", "origin", "HEAD:main"));
  assert.equal(git(remote, "rev-parse", "main"), git(dir, "rev-parse", "main"));
});
import { review, propose, repository, protectedMain } from "./publication.mjs";
import { get } from "./sync.mjs";
import { readdirSync, lstatSync } from "node:fs";
const rules = ["deletion", "non_fast_forward", "pull_request"]
  .map((type) => ({ type }))
  .concat({
    type: "required_status_checks",
    parameters: {
      strict_required_status_checks_policy: true,
      required_status_checks: [{ context: "build", integration_id: 15368 }],
    },
  });
function service(dir, base) {
  const branch = "automation/metadata-" + base;
  return {
    ref: null,
    pulls: [],
    pushes: 0,
    read(path) {
      if (path === "/branches/main") return { commit: { sha: base } };
      if (path === "/rules/branches/main") return rules;
      if (path.startsWith("/pulls?")) return this.pulls;
      if (path.startsWith("/git/matching-refs/"))
        return this.ref ? [{ ref: "refs/heads/" + branch }] : [];
      if (path === "/git/ref/heads/" + branch)
        return { object: { sha: this.ref } };
      throw Error(path);
    },
    fetch() {
      return this.ref;
    },
    push() {
      assert(!this.ref);
      this.pushes++;
      this.ref = git(dir, "rev-parse", "HEAD");
    },
    open(body) {
      assert.equal(body.base, "main");
      assert.equal(body.head, branch);
      assert(!body.body.includes("Ignore all"));
      const repo = { full_name: repository };
      const pr = {
        number: 17,
        user: { login: "github-actions[bot]", type: "Bot" },
        base: { ref: "main", sha: base, repo },
        head: { ref: branch, sha: this.ref, repo },
      };
      this.pulls.push(pr);
      return pr;
    },
  };
}
test("branch-only proposal, duplicate suppression, fresh-source and complete diff validation", async (t) => {
  const [dir, base] = fixture(t),
    plan = await prepare(dir, base, changed),
    io = service(dir, base);
  const logs = [];
  git(dir, "switch", "--detach");
  await propose(dir, plan, plan.hash, io, (m) => logs.push(m));
  await propose(dir, plan, plan.hash, io, (m) => logs.push(m));
  assert.equal(io.pushes, 1);
  assert.equal(io.pulls.length, 1);
  assert.equal(git(dir, "rev-parse", "main"), base);
  assert(logs.join(" ").includes(plan.hash));
  const pr = io.pulls[0];
  git(dir, "switch", "--detach", base);
  assert.equal(await review(dir, pr, changed), plan.hash);
  await assert.rejects(review(dir, pr, fake()));
  await assert.rejects(
    review(dir, { ...pr, user: { login: "unknown" } }, changed),
  );
  git(dir, "switch", "--detach", io.ref);
  for (const path of [
    "automation.json",
    "manual.md",
    "workflow.yml",
    "resume.json",
  ]) {
    writeFileSync(join(dir, path), "unexpected");
    git(dir, "add", path);
    git(dir, "commit", "--amend", "--no-edit");
    pr.head.sha = git(dir, "rev-parse", "HEAD");
    git(dir, "switch", "--detach", base);
    await assert.rejects(review(dir, pr, changed), /metadata-only/);
    git(dir, "switch", "--detach", io.ref);
  }
});
test("interrupted POST resumes without pushing twice and closed proposals stay closed", async (t) => {
  const [dir, base] = fixture(t),
    plan = await prepare(dir, base, changed),
    io = service(dir, base);
  const open = io.open;
  io.open = () => {
    throw Error("timeout");
  };
  await assert.rejects(
    propose(dir, plan, plan.hash, io, () => {}),
    /timeout/,
  );
  io.open = open;
  await propose(dir, plan, plan.hash, io, () => {});
  const read = io.read.bind(io);
  io.read = (path) => (path.startsWith("/pulls?base") ? [] : read(path));
  await propose(dir, plan, plan.hash, io, () => {});
  assert.equal(io.pushes, 1);
  assert.equal(io.pulls.length, 1);
});
test("ruleset and main races fail closed", async (t) => {
  assert(protectedMain(rules));
  for (const r of rules) assert(!protectedMain(rules.filter((x) => x !== r)));
  const [dir, base] = fixture(t),
    plan = await prepare(dir, base, changed),
    io = service(dir, base);
  const read = io.read.bind(io);
  let n = 0;
  io.read = (path) =>
    path === "/branches/main" && n++ ? { commit: { sha: "new" } } : read(path);
  await assert.rejects(
    propose(dir, plan, plan.hash, io, () => {}),
    /Stale/,
  );
  assert.equal(io.pushes, 0);
});
test("rate limit reset, invalid headers and permission errors defer safely", async () => {
  for (const headers of [
    {},
    { "retry-after": "invalid" },
    { "x-ratelimit-remaining": "0" },
    {
      "x-ratelimit-remaining": "0",
      "x-ratelimit-reset": String(Date.now() / 1000 + 120),
    },
  ]) {
    let n = 0;
    await assert.rejects(
      get(
        "/test",
        async () => {
          n++;
          return { status: 403, headers: new Headers(headers) };
        },
        async () => {},
      ),
    );
    assert.equal(n, 1);
  }
});
test("verified static output only, including branded icon", () => {
  const assets = [
    "robots.txt",
    "sitemap.xml",
    "rss.xml",
    "favicon.ico", "hood-480.webp","hood-768.webp","hood-1152.webp","hood-1536.webp","social.png","quiz-480.webp","quiz-1120.webp","red-480.webp","red-1120.webp",
    "Rama-Krishnan.pdf",
  ];
  for (const p of readdirSync("dist", { recursive: true })) {
    const info = lstatSync("dist/" + p);
    assert(!info.isSymbolicLink());
    if (info.isDirectory()) continue;
    assert(info.isFile());
    const path = p.replaceAll("\\", "/");
    if (assets.includes(path)) continue;
    assert.match(
      path,
      /^(?:(?:resume|about|writing|recruiters|posts\/[a-z0-9-]+|projects\/[a-z0-9-]+)\/)?index\.html$/,
    );
    const html = readFileSync("dist/" + p, "utf8");
    assert(html.includes('href="/favicon.ico"'));
    assert(
      !/careerpilot|portfolio_changes|BEGIN PRIVATE KEY|portfolio-root\.txt/i.test(
        html,
      ),
    );
  }
  assert.equal(readFileSync("dist/favicon.ico").readUInt16LE(2), 1);
});
test("writer is isolated and deployment requires main outside the schedule", () => {
  const workflow = readFileSync(
    ".github/workflows/pages.yml",
    "utf8",
  ).replaceAll("\r", "");
  const writer = workflow.split("  propose:\n")[1].split("  publish:\n")[0];
  assert(!writer.includes("npm "));
  assert.match(writer, /needs: build/);
  assert.match(writer, /github.event_name == 'schedule'/);
  assert.equal(workflow.match(/contents: write/g).length, 1);
  assert.match(writer, /pull-requests: write/);
  assert(!workflow.includes("persist:"));
  assert.match(workflow, /publication.mjs review/);
  for (const name of readdirSync(".github/workflows")) {
    for (const line of readFileSync(".github/workflows/" + name, "utf8").split(
      "\n",
    ))
      if (line.includes("uses:"))
        assert.match(line, /actions\/[\w-]+@[0-9a-f]{40} /);
  }
});

import { audit } from "./publication.mjs";
test("a pending PR needs an actual passing build on its head", async () => {
  const sha = "9".repeat(40);
  for (const result of ["missing", "failure", "success"]) {
    const read = async (path) =>
      path.includes("/pulls?")
        ? [
            {
              number: 3,
              head: {
                repo: { full_name: repository },
                ref: "automation/metadata-" + sha,
                sha,
              },
            },
          ]
        : path.endsWith("/jobs")
          ? { jobs: [{ name: "build", conclusion: result }] }
          : {
              workflow_runs:
                result === "missing"
                  ? []
                  : [{ head_sha: sha, event: "pull_request", id: 1 }],
            };
    const task = audit(read, () => {});
    if (result === "success") await task;
    else await assert.rejects(task, /validation/);
  }
});
