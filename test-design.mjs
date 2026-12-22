import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const read = (p) => readFileSync("dist/" + p, "utf8");
const routes = [
  "",
  "about/",
  "recruiters/",
  "writing/",
  "resume/",
  "posts/graphs/",
  "posts/simulator/",
  "projects/ad-attack-path-analyzer/",
  "projects/redpilot-ai/",
  "projects/ceh-v13-exam-simulator/",
];
const site = "https://virutoo.github.io/";
test("reviewed routes, navigation, social metadata and public schema", () => {
  const titles = new Set();
  for (const path of routes) {
    const html = read(path + "index.html");
    assert(read("sitemap.xml").includes("<loc>" + site + path + "</loc>"));
    assert(html.includes('rel="canonical" href="' + site + path + '"'));
    assert(
      html.includes('property="og:image" content="' + site + 'social.png"'),
    );
    for (const url of [
      "/resume/",
      "/about/",
      "/recruiters/",
      "/writing/",
      "/#contact",
    ])
      assert(html.includes('href="' + url + '"'));
    titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
    assert.match(html, /prefers-reduced-motion:\s*reduce/);
    assert.equal(
      JSON.parse(
        html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1],
      )["@graph"][2]["@type"],
      path.startsWith("posts/") ? "BlogPosting" : "WebPage",
    );
    assert(
      !/<script[^>]*\bsrc=|<iframe|<form|(?:src|href)="(?:javascript:|data:text)|portfolio_changes|portfolio_state|careerpilot|freelance/i.test(
        html,
      ),
    );
  }
  assert.equal(titles.size, routes.length);
});
test("architecture disclosures and metadata reflect the current trusted record", () => {
  const meta = JSON.parse(readFileSync("src/metadata.json"));
  for (const [slug, m] of Object.entries(meta)) {
    const page = read("projects/" + slug + "/index.html");
    assert.equal(page.match(/<details /g).length, 4);
    assert(page.includes("/releases/tag/" + m.tag));
    assert(read("index.html").includes(m.tag));
    assert(page.includes("Security boundaries"));
    assert(page.includes("Limitations"));
  }
});
test("reviewed résumé, writing, RSS and contact remain available", () => {
  assert.equal(
    createHash("sha256")
      .update(readFileSync("dist/Rama-Krishnan.pdf"))
      .digest("hex"),
    "f920644117adf343e288225ef5840b4c06582a7fc79ecf17fda314ce9a9261a6",
  );
  for (const p of ["resume", "recruiters"])
    assert(read(p + "/index.html").includes("/Rama-Krishnan.pdf"));
  assert.equal(read("rss.xml").match(/<item>/g).length, 2);
  assert(read("index.html").includes('href="https://github.com/virutoo"'));
  assert(read("writing/index.html").includes('id="query"'));
});
