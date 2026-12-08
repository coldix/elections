/**
 * Removed sources: original page deleted, no Internet Archive copy.
 * Marked with `status: removed` + `removed_on`, original url kept. The site
 * links them to /sources/removed instead of the dead address.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

import {
  isRemoved,
  isoDate,
  removedHref,
  sourceHref,
  collectRemovedSources,
  REMOVED_PAGE,
} from "../scripts/lib/removed-sources.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "data");

test("isRemoved only matches status: removed", () => {
  assert.equal(isRemoved({ url: "https://x", status: "removed" }), true);
  assert.equal(isRemoved({ url: "https://x", status: "withdrawn" }), false);
  assert.equal(isRemoved({ url: "https://x" }), false);
  assert.equal(isRemoved(null), false);
});

test("removedHref carries original url, title and date as query text", () => {
  const href = removedHref({
    url: "https://www.premier.vic.gov.au/best-midday-power-offer-country",
    title: "Best Midday Power Offer In The Country",
    status: "removed",
    removed_on: "2026-12-07",
  });
  const u = new URL(href, "https://electiontracker.au");
  assert.equal(u.pathname, REMOVED_PAGE);
  assert.equal(u.searchParams.get("url"), "https://www.premier.vic.gov.au/best-midday-power-offer-country");
  assert.equal(u.searchParams.get("title"), "Best Midday Power Offer In The Country");
  assert.equal(u.searchParams.get("removed"), "2026-12-07");
});

test("removedHref handles YAML Date objects and missing details", () => {
  assert.equal(isoDate(new Date("2026-11-25T00:00:00Z")), "2026-11-25");
  const href = removedHref({ url: "https://a.example/x", status: "removed", removed_on: new Date("2026-11-25T00:00:00Z") });
  assert.equal(href, "/sources/removed?url=https%3A%2F%2Fa.example%2Fx&removed=2026-11-25");
  assert.equal(removedHref({ status: "removed" }), "/sources/removed");
});

test("sourceHref keeps live sources and reroutes removed ones", () => {
  assert.equal(sourceHref({ url: "https://live.example/" }), "https://live.example/");
  assert.equal(
    sourceHref({ url: "https://gone.example/", status: "removed", removed_on: "2026-12-07" }),
    "/sources/removed?url=https%3A%2F%2Fgone.example%2F&removed=2026-12-07",
  );
});

test("the six sources with no archive copy are marked removed", () => {
  const removed = collectRemovedSources(DATA);
  const urls = new Set(removed.map((r) => r.url));
  for (const u of [
    "https://vic.onenation.org.au/clay-esler",
    "https://www.nswlabor.org.au/sam_boughton",
    "https://www.premier.vic.gov.au/best-midday-power-offer-country",
    "https://www.premier.vic.gov.au/even-harder-gun-fall-wrong-hands",
    "https://www.premier.vic.gov.au/new-laws-protect-women-and-children",
    "https://www.premier.vic.gov.au/our-18-billion-energy-jobs-guarantee-regional-victoria",
  ]) {
    assert.ok(urls.has(u), `expected removed: ${u}`);
  }
  for (const r of removed) {
    assert.match(r.removed_on ?? "", /^\d{4}-\d{2}-\d{2}$/, `${r.url} needs removed_on`);
  }
});

test("no removed source is also cited as a live link", () => {
  const removed = new Set(collectRemovedSources(DATA).map((r) => r.url));
  const live = new Set();
  const walkDir = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || name.startsWith("_")) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walkDir(p);
      else if (/\.ya?ml$/.test(name)) visit(parse(readFileSync(p, "utf8")));
    }
  };
  const visit = (node) => {
    if (node == null || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(visit);
    if (typeof node.url === "string" && !isRemoved(node)) live.add(node.url);
    Object.values(node).forEach(visit);
  };
  walkDir(DATA);
  const both = [...removed].filter((u) => live.has(u));
  assert.deepEqual(both, []);
});

test("source schema defs accept the removed marker", () => {
  for (const f of ["candidate", "policy", "poll", "issue", "district-result-2022"]) {
    const schema = JSON.parse(readFileSync(join(ROOT, "schema", `${f}.schema.json`), "utf8"));
    const src = schema.$defs?.source?.properties;
    assert.ok(src, `${f} has $defs.source`);
    assert.deepEqual(src.status?.enum, ["removed"], `${f} source status enum`);
    assert.equal(src.removed_on?.format, "date", `${f} source removed_on`);
  }
});

test("explainer page exists, is plain text safe, and is linked from methodology", () => {
  const page = readFileSync(join(ROOT, "site/src/pages/sources/removed.astro"), "utf8");
  assert.match(page, /This source page has been removed/);
  assert.match(page, /textContent/);
  assert.doesNotMatch(page, /innerHTML/);
  assert.doesNotMatch(page, /\u2014/);
  const methodology = readFileSync(join(ROOT, "site/src/pages/methodology.astro"), "utf8");
  assert.match(methodology, /href="\/sources\/removed"/);
  assert.match(methodology, /id="removed-sources"/);
});

test("check-sources suggests archive or removed as the next step", async () => {
  const { nextStep } = await import("../scripts/check-sources.mjs");
  assert.match(
    nextStep({ wayback: "https://web.archive.org/web/20261101000000/https://x.example/" }),
    /^Next step: archive it\. Wayback copy found: https:\/\/web\.archive\.org/,
  );
  assert.match(nextStep({ wayback: null }), /no Wayback copy found\. Mark it removed/);
  assert.match(nextStep({}), /could not check the Internet Archive/);
});
