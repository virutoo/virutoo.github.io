// The public Markdown input is reviewed source, never an imported draft or model response.
import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { validateSnapshot } from "./sync.mjs";
validateSnapshot(JSON.parse(readFileSync("src/metadata.json")));
const reviewed = {
  "posts/graphs.md":
    "69b5a54e0af6c40479cee27632094a390ddb851ca8e82f3eaed97a90c4ad35a1",
  "posts/simulator.md":
    "d7259f56ddaa427a47bcb8955cfb61122c9f95afb0d95d796b39c9074a312069",
};
const pages = "src/pages/";
assert.deepEqual(
  readdirSync(pages, { recursive: true })
    .filter((f) => /\.mdx?$/i.test(f))
    .map((f) => f.replaceAll("\\", "/"))
    .sort(),
  Object.keys(reviewed),
);
for (const [path, hash] of Object.entries(reviewed)) {
  assert(lstatSync(pages + path).isFile());
  assert.equal(
    createHash("sha256")
      .update(readFileSync(pages + path, "utf8").replaceAll("\r\n", "\n"))
      .digest("hex"),
    hash,
    "Review article changes before updating the editorial inventory",
  );
}
for (const { url } of JSON.parse(readFileSync("src/contributions.json")))
  assert.match(
    url,
    /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(issues|pull)\/\d+(#pullrequestreview-\d+)?$/,
  );
