import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { policy, automatic } from "./policy.mjs";
const base = "https://api.github.com";
const ids = {
  "ad-attack-path-analyzer": 1505461731,
  "redpilot-ai": 1505406670,
  "ceh-v13-exam-simulator": 1504280379,
};
function exact(obj, keys) {
  if (
    !obj ||
    typeof obj !== "object" ||
    Array.isArray(obj) ||
    Object.keys(obj).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(obj, k))
  )
    throw Error("Unexpected metadata shape");
}
export function validateSnapshot(data) {
  exact(data, Object.keys(ids));
  for (const [slug, m] of Object.entries(data)) {
    exact(m, ["stars", "forks", "tag"]);
    if (
      ![m.stars, m.forks].every((v) => Number.isSafeInteger(v) && v >= 0) ||
      typeof m.tag !== "string" ||
      !validTag.test(m.tag) ||
      (slug !== "redpilot-ai" && m.tag.includes("-"))
    )
      throw Error("Invalid metadata type or release");
  }
}
const validTag =
  /^v[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}(?:-(?:alpha|beta|rc)(?:[.-]?\d{1,6})?)?$/;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function get(path, request = fetch, sleep = wait) {
  for (let n = 0; n < 3; n++) {
    let r;
    try {
      r = await request(base + path, {
        headers: {
          Accept: "application/vnd.github+json",
          ...(process.env.PUBLIC_API_TOKEN
            ? { Authorization: "Bearer " + process.env.PUBLIC_API_TOKEN }
            : {}),
        },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch (e) {
      if (n === 2) throw e;
      await sleep(500 * 2 ** n);
      continue;
    }
    if (r.ok) return r.json();
    const hint = r.headers?.get("retry-after");
    const after = hint
      ? /^\d+$/.test(hint)
        ? Number(hint)
        : (Date.parse(hint) - Date.now()) / 1000
      : 0;
    const reset =
      r.headers?.get("x-ratelimit-remaining") === "0"
        ? Math.ceil(
            Number(r.headers.get("x-ratelimit-reset") || Infinity) -
              Date.now() / 1000,
          ) + 1
        : 0;
    const delay = Math.max(after, reset, 2 ** n);
    if (
      !Number.isFinite(delay) ||
      (r.status === 403 && !hint && !reset) ||
      delay > 15
    )
      throw Error(
        path +
          " HTTP " +
          r.status +
          " — request deferred, preserving snapshot. " +
          (Number.isFinite(delay) && delay > 15
            ? "Wait at least " + Math.ceil(delay) + " seconds."
            : "Check API permissions or rate limits."),
      );
    if (n === 2 || ![403, 429, 500, 502, 503, 504].includes(r.status))
      throw Error(path + " HTTP " + r.status + " — keeping previous snapshot");
    await sleep(delay * 1000);
  }
}

export function stats(repo, slug) {
  if (
    repo.private !== false ||
    repo.visibility !== "public" ||
    repo.full_name !== "virutoo/" + slug ||
    repo.owner?.login !== "virutoo" ||
    repo.fork !== false
  )
    throw Error("Unverified repository");
  const result = { stars: repo.stargazers_count, forks: repo.forks_count };
  if (!Object.values(result).every((v) => Number.isSafeInteger(v) && v >= 0))
    throw Error("Invalid count");
  return result;
}
export async function refresh(current, request = fetch) {
  const result = {};
  for (const slug of Object.keys(current)) {
    if (!/^[a-z0-9-]+$/.test(slug)) throw Error("Invalid slug");
    const releases = await get(
      "/repos/virutoo/" + slug + "/releases?per_page=100",
      request,
    );
    if (!Array.isArray(releases)) throw Error("Expected public releases");
    for (const r of releases) {
      if (
        typeof r.draft !== "boolean" ||
        typeof r.prerelease !== "boolean" ||
        typeof r.tag_name !== "string" ||
        (!r.draft &&
          (!Number.isFinite(Date.parse(r.published_at)) ||
            typeof r.published_at !== "string"))
      )
        throw Error("Invalid release source");
      if (
        !r.draft &&
        validTag.test(r.tag_name) &&
        (r.html_url !==
          "https://github.com/virutoo/" +
            slug +
            "/releases/tag/" +
            r.tag_name ||
          !Number.isSafeInteger(r.id) ||
          r.id < 1 ||
          r.url !== base + "/repos/virutoo/" + slug + "/releases/" + r.id)
      )
        throw Error("Invalid release origin");
    }
    const release = releases
      .filter(
        (r) =>
          !r.draft &&
          r.published_at &&
          typeof r.tag_name === "string" &&
          (slug === "redpilot-ai" ||
            (!r.prerelease && !r.tag_name.includes("-"))) &&
          validTag.test(r.tag_name),
      )
      .sort((a, b) => b.published_at.localeCompare(a.published_at))[0];
    if (!release) throw Error("No compatible release for " + slug);
    result[slug] = release.tag_name;
  }
  return result;
}

export async function discover(request = fetch) {
  const result = new Map();
  for (let page = 1; page <= 10; page++) {
    const repos = await get(
      "/users/virutoo/repos?type=owner&per_page=100&page=" + page,
      request,
    );
    for (const r of repos) {
      if (
        r.private !== false ||
        r.visibility !== "public" ||
        r.owner?.login !== "virutoo" ||
        !Number.isSafeInteger(r.id) ||
        !/^[\w.-]{1,100}$/.test(r.name) ||
        policy.repositories.includes(r.name) ||
        r.name === "virutoo.github.io"
      )
        continue;
      result.set(r.id, {
        name: r.name,
        type: r.fork ? "Fork" : r.archived ? "Archive" : "Original",
      });
    }
    if (repos.length < 100) return [...result.values()];
  }
  throw Error("Incomplete discovery");
}

export async function collect(current, request = fetch, config = policy) {
  validateSnapshot(current);
  const names = Object.keys(current);
  if (
    config.repositories.length !== names.length ||
    new Set(config.repositories).size !== names.length ||
    !names.every((k) => config.repositories.includes(k)) ||
    !["release", "statistics"].every((k) => automatic(k, config)) ||
    config.fields.join(",") !== "tag,stars,forks"
  )
    throw Error("Review policy");
  const result = {};
  for (const slug of names) {
    const r = await get("/repos/virutoo/" + slug, request);
    if (
      r.id !== ids[slug] ||
      r.html_url !== "https://github.com/virutoo/" + slug ||
      r.url !== base + "/repos/virutoo/" + slug
    )
      throw Error("Unverified source ID or URL");
    result[slug] = stats(r, slug);
  }
  const tags = await refresh(current, request);
  for (const slug of names) result[slug].tag = tags[slug];
  return result;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const file = "src/metadata.json";
  const before = JSON.parse(readFileSync(file));
  const next = await collect(before);
  const lines = ["# Public metadata review"];
  for (const [slug, fields] of Object.entries(next)) {
    lines.push("## https://github.com/virutoo/" + slug);
    for (const [k, v] of Object.entries(fields))
      if (before[slug][k] !== v)
        lines.push("- " + k + " " + before[slug][k] + " → " + v);
    lines.push(
      "Release source https://github.com/virutoo/" +
        slug +
        "/releases/tag/" +
        fields.tag,
    );
  }
  if (automatic("discovery"))
    lines.push(
      "Public repositories outside selection · " + (await discover()).length,
    );
  console.log(lines.join("\n"));
  if (process.env.GITHUB_STEP_SUMMARY)
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n", {
      flag: "a",
    });
  if (process.argv.includes("--apply")) {
    writeFileSync(file + ".tmp", JSON.stringify(next, null, 2) + "\n");
    renameSync(file + ".tmp", file);
  }
}
