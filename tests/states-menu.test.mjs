// States drop-down in the top menu.
// Version 1.0.0, 09/12/2026 15:50 AEDT (Melbourne)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { navFor } from "../site/src/lib/nav.mjs";

const headerSrc = readFileSync(fileURLToPath(new URL("../site/src/components/Header.astro", import.meta.url)), "utf8");

test("top menu has States instead of Victoria, and keeps Federal and the rest", () => {
  const labels = navFor("/").global.map((g) => g.label);
  assert.ok(labels.includes("States"));
  assert.ok(!labels.includes("Victoria"));
  for (const keep of ["Federal", "Poll tracker", "Elections", "Forecast", "What's new"]) assert.ok(labels.includes(keep), keep);
  assert.equal(labels[0], "States");
});

test("NSW 2027 is first and marked as the next election; Victoria 2026 is archived", () => {
  const { states } = navFor("/");
  assert.equal(states[0].label, "NSW 2027");
  assert.equal(states[0].href, "/elections/nsw/2027");
  assert.equal(states[0].tag, "Next");
  assert.match(states[0].note, /13 March 2027/);
  assert.equal(states[1].label, "Victoria 2026");
  assert.equal(states[1].href, "/elections/vic/2026");
  assert.equal(states[1].tag, "Archived");
  assert.match(states[1].note, /28 November 2026/);
  assert.equal(states.at(-1).href, "/elections");
});

test("States is current on NSW and Victorian pages, not elsewhere", () => {
  const st = (p) => navFor(p).global.find((g) => g.label === "States").current;
  assert.equal(st("/elections/nsw/2027/polls"), true);
  assert.equal(st("/elections/vic/2026/assembly"), true);
  assert.equal(st("/elections/federal/49"), false);
  assert.equal(st("/"), false);
  assert.equal(navFor("/elections/nsw/2027").states[0].current, true);
  assert.equal(navFor("/elections/nsw/2027").states[1].current, false);
});

test("Forecast menu link goes to NSW 2027 and stays current on archived forecast pages", () => {
  const f = (p) => navFor(p).global.find((g) => g.label === "Forecast");
  assert.equal(f("/").href, "/forecast/nsw-2027");
  assert.equal(f("/forecast/nsw-2027").current, true);
  assert.equal(f("/forecast").current, true);
  assert.equal(f("/forecast/council").current, true);
});

test("the drop-down works without JavaScript: details/summary on desktop, a plain list in the mobile menu", () => {
  assert.match(headerSrc, /<details class="states-drawer">/);
  assert.match(headerSrc, /<summary class:list=\{\["states-toggle"/);
  // Mobile drawer lists the states directly, no nested toggle.
  const mobile = headerSrc.slice(headerSrc.indexOf('class="primary-nav"'));
  assert.match(mobile, /nav\.states\.map/);
  assert.doesNotMatch(mobile.slice(0, mobile.indexOf("</nav>")), /states-drawer/);
});

test("menu copy has no em dashes", () => {
  for (const s of navFor("/").states) {
    assert.ok(!s.label.includes("—") && !s.note.includes("—"), s.label);
  }
});
