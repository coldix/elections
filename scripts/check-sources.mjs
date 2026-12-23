#!/usr/bin/env node
// Reachability check for every source URL in data/**/*.yaml.
// Report-only: never mutates data. Exit 1 only on clear dead links (404/410/DNS).
// Soft-fail (WARN, exit 0) for bot walls, rate limits, and timeouts.
// Sources marked `status: removed` (original page deleted, no archive copy)
// are skipped when every reference to the URL is marked removed. They are
// listed separately as REMOVED and never count as FAILs.
// A 404 served by CloudFront from Amazon S3 ("Error from cloudfront", S3
// NoSuchKey XML) is not the site's own not-found page. Since mid December 2026
// aec.gov.au answers GitHub-hosted runners that way for every page, including
// its home page, while the same URLs return 200 elsewhere. Such a 404 is
// reported as WARN (CDN block), not FAIL. For each FAIL the
// output suggests the next step: use a Wayback copy if one exists, otherwise
// mark the source removed. Nothing here edits data.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";
import { pathToFileURL } from "node:url";

const DATA_DIR = new URL("../data/", import.meta.url).pathname;
const CONCURRENCY = 12;
const TIMEOUT_MS = 12_000;
const UA =
  "electiontracker-source-check/1.0 (+https://electiontracker.au; ops; source health)";

const FAIL_STATUSES = new Set([404, 410]);
// 999 is LinkedIn's bot wall, not a dead page.
const WARN_STATUSES = new Set([401, 403, 429, 451, 500, 502, 503, 504, 999]);

/** @type {Map<string, string[]>} url -> ["file path", ...] */
const refs = new Map();
/** URLs with at least one reference that is not marked removed. */
const liveRefs = new Set();
/** @type {Map<string, string[]>} url -> removed_on dates of removed references */
const removedRefs = new Map();

function walk(dir) {
  for (const name of readdirSync(dir)) {
    // Skip fixtures / drafts (_EXAMPLE.yaml etc.) — same convention as loadElection.
    if (name.startsWith(".") || name.startsWith("_")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (name.endsWith(".yaml") || name.endsWith(".yml")) collect(p);
  }
}

function add(url, ref) {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return;
  try {
    new URL(url);
  } catch {
    return;
  }
  if (!refs.has(url)) refs.set(url, []);
  const list = refs.get(url);
  if (!list.includes(ref)) list.push(ref);
}

function walkObject(file, node) {
  if (node == null) return;
  if (Array.isArray(node)) {
    for (const item of node) walkObject(file, item);
    return;
  }
  if (typeof node !== "object") return;

  const markedRemoved = node.status === "removed";
  for (const [k, v] of Object.entries(node)) {
    if (k === "url" && typeof v === "string") {
      add(v, file);
      if (!/^https?:\/\//i.test(v)) {
        // not a web address; nothing to classify
      } else if (markedRemoved) {
        if (!removedRefs.has(v)) removedRefs.set(v, []);
        const d = node.removed_on instanceof Date ? node.removed_on.toISOString().slice(0, 10) : node.removed_on;
        if (d) removedRefs.get(v).push(String(d));
      } else {
        liveRefs.add(v);
      }
    } else walkObject(file, v);
  }
}

/** True when every reference to this URL is marked status: removed. */
function isRemovedUrl(url) {
  return removedRefs.has(url) && !liveRefs.has(url);
}

function collect(filePath) {
  const rel = relative(join(DATA_DIR, ".."), filePath);
  let doc;
  try {
    doc = parse(readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`SKIP parse error ${rel}: ${e.message}`);
    return;
  }
  walkObject(rel, doc);
}

async function probe(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const headers = {
    "User-Agent": UA,
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  };
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });
    // Many news CDNs reject HEAD or bot-block it — retry GET once.
    // Some PDF servers (e.g. Vic PBO) answer 404 to HEAD but serve the file on GET.
    if (res.status === 405 || res.status === 501 || res.status === 403 || res.status === 401 || res.status === 404) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers,
      });
    }
    clearTimeout(timer);
    const cdnBlock = await isCdnBlock404(res);
    return { ok: res.ok, status: res.status, error: null, cdnBlock };
  } catch (e) {
    clearTimeout(timer);
    const msg = e.name === "AbortError" ? "timeout" : e.message || String(e);
    return { ok: false, status: 0, error: msg };
  }
}

async function mapPool(items, limit, fn) {
  const results = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

/**
 * True when a 404/410 response was produced by CloudFront's S3 origin rather
 * than by the site itself (see header comment).
 */
async function isCdnBlock404(res) {
  if (res.status !== 404 && res.status !== 410) return false;
  const xcache = res.headers.get("x-cache") || "";
  const server = res.headers.get("server") || "";
  if (!/error from cloudfront/i.test(xcache) || !/amazons3/i.test(server)) return false;
  if (res.bodyUsed || res.headers.get("content-length") === "0") return true;
  try {
    const body = await res.text();
    return !body || /<Code>NoSuchKey<\/Code>|<Code>NotFound<\/Code>/.test(body);
  } catch {
    return true;
  }
}

function classify(result) {
  if (result.cdnBlock) return "warn";
  if (result.error) {
    if (/timeout/i.test(result.error)) return "warn";
    if (/ENOTFOUND|EAI_AGAIN|getaddrinfo|DNS/i.test(result.error)) return "fail";
    if (/ECONNREFUSED|certificate|SSL|TLS|CERT/i.test(result.error)) return "fail";
    return "warn";
  }
  if (result.ok || (result.status >= 200 && result.status < 400)) return "ok";
  if (FAIL_STATUSES.has(result.status)) return "fail";
  if (WARN_STATUSES.has(result.status)) return "warn";
  if (result.status >= 400) return "fail";
  return "warn";
}

/**
 * Look for an Internet Archive copy that returned HTTP 200.
 * Uses the CDX API (the availability API can report a later 204 capture as
 * "closest"). Returns a Wayback URL, null if none, undefined if unknown.
 */
async function findWayback(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const api =
      `https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(url)}` +
      "&output=json&fl=timestamp,statuscode&filter=statuscode:200&limit=-1";
    const res = await fetch(api, { signal: controller.signal, headers: { "User-Agent": UA } });
    if (!res.ok) return undefined;
    const text = (await res.text()).trim();
    if (!text) return null;
    const rows = JSON.parse(text);
    const hits = (Array.isArray(rows) ? rows : []).filter((r) => /^\d{14}$/.test(r?.[0]) && r?.[1] === "200");
    if (!hits.length) return null;
    const ts = hits[hits.length - 1][0];
    return `https://web.archive.org/web/${ts}/${url}`;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

function nextStep(o) {
  if (o.wayback) return `Next step: archive it. Wayback copy found: ${o.wayback}`;
  if (o.wayback === null) return "Next step: no Wayback copy found. Mark it removed (status: removed, removed_on: YYYY-MM-DD).";
  return "Next step: could not check the Internet Archive. Look for a Wayback copy; if none exists, mark it removed.";
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) await main();

async function main() {
walk(DATA_DIR);

const removedOnly = [...refs.keys()].filter(isRemovedUrl).sort();
const urls = [...refs.keys()].filter((u) => !isRemovedUrl(u)).sort();
console.log(`Checking ${urls.length} unique source URL(s) (concurrency ${CONCURRENCY})…\n`);

const outcomes = await mapPool(urls, CONCURRENCY, async (url) => {
  const result = await probe(url);
  return { url, ...result, level: classify(result) };
});

const ok = outcomes.filter((o) => o.level === "ok");
const warn = outcomes.filter((o) => o.level === "warn");
const fail = outcomes.filter((o) => o.level === "fail");

function printGroup(label, list, suggest = false) {
  if (!list.length) return;
  console.log(`\n=== ${label} (${list.length}) ===`);
  for (const o of list) {
    const status = o.error ? o.error : `HTTP ${o.status}${o.cdnBlock ? " (CDN block, not the site's own 404)" : ""}`;
    console.log(`${status}\t${o.url}`);
    if (suggest) console.log(`    ${nextStep(o)}`);
    for (const ref of (refs.get(o.url) || []).slice(0, 3)) {
      console.log(`    ↳ ${ref}`);
    }
    if ((refs.get(o.url) || []).length > 3) {
      console.log(`    ↳ … +${refs.get(o.url).length - 3} more`);
    }
  }
}

// For dead links, suggest: archive if a Wayback copy exists, else mark removed.
await mapPool(fail, 4, async (o) => {
  o.wayback = await findWayback(o.url);
});

printGroup("FAIL — fix or archive", fail, true);
printGroup("WARN — re-check in browser / often bot-block", warn);

if (removedOnly.length) {
  console.log(`\n=== REMOVED: original page deleted, no archive copy, linked to /sources/removed (${removedOnly.length}) ===`);
  for (const url of removedOnly) {
    const dates = [...new Set(removedRefs.get(url) || [])].sort();
    console.log(`removed${dates.length ? ` ${dates.join(", ")}` : ""}\t${url}`);
    for (const ref of (refs.get(url) || []).slice(0, 3)) console.log(`    ↳ ${ref}`);
  }
}

console.log(`\nSummary: ${ok.length} ok, ${warn.length} warn, ${fail.length} fail, ${removedOnly.length} removed (${urls.length + removedOnly.length} total)`);

if (fail.length) {
  console.error("\nSource health: FAIL");
  process.exit(1);
}
console.log("\nSource health: OK (warnings allowed)");
process.exit(0);
}

export { isRemovedUrl, findWayback, nextStep, isCdnBlock404, classify };
