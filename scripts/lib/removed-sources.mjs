// Sources whose original page has been deleted and for which no Internet
// Archive copy was found. They are marked in the YAML with
//   status: removed
//   removed_on: YYYY-MM-DD
// and keep their original url. The rendered site links them to the explainer
// page /sources/removed instead of the dead address, and check-sources does
// not count them as FAILs.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse } from "yaml";

export const REMOVED_PAGE = "/sources/removed";

export function isRemoved(node) {
  return Boolean(node) && typeof node === "object" && node.status === "removed";
}

/** Normalise a YAML date (string or Date) to YYYY-MM-DD, or null. */
export function isoDate(v) {
  if (v == null) return null;
  if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

/** Internal link to the explainer page, carrying the original details. */
export function removedHref(node) {
  const params = new URLSearchParams();
  if (typeof node?.url === "string") params.set("url", node.url);
  if (typeof node?.title === "string" && node.title.trim()) params.set("title", node.title.trim());
  const removed = isoDate(node?.removed_on);
  if (removed) params.set("removed", removed);
  const q = params.toString();
  return q ? `${REMOVED_PAGE}?${q}` : REMOVED_PAGE;
}

/** Href to render for a source or candidate link. */
export function sourceHref(node) {
  if (!node || typeof node.url !== "string") return null;
  return isRemoved(node) ? removedHref(node) : node.url;
}

/**
 * Walk data/**\/*.yaml and return every object that carries a `url` and is
 * marked removed: [{ url, title, publisher, removed_on, file }].
 */
export function collectRemovedSources(dataDir) {
  const out = [];
  const seen = new Set();
  const root = join(dataDir, "..");

  function walkFiles(dir) {
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || name.startsWith("_")) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walkFiles(p);
      else if (name.endsWith(".yaml") || name.endsWith(".yml")) visitFile(p);
    }
  }

  function visitFile(p) {
    let doc;
    try {
      doc = parse(readFileSync(p, "utf8"));
    } catch {
      return;
    }
    visit(doc, relative(root, p));
  }

  function visit(node, file) {
    if (node == null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, file);
      return;
    }
    if (typeof node.url === "string" && isRemoved(node)) {
      const key = `${node.url}|${file}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({
          url: node.url,
          title: typeof node.title === "string" ? node.title : null,
          publisher: typeof node.publisher === "string" ? node.publisher : null,
          removed_on: isoDate(node.removed_on),
          file,
        });
      }
    }
    for (const v of Object.values(node)) visit(v, file);
  }

  walkFiles(dataDir);
  return out;
}
