import test from "node:test";
import assert from "node:assert/strict";
import { ASSEMBLY, COUNCIL, TWO_PARTY, PRIMARY, MELTON, SOURCES, ON_PREFS, otherPrimary, coalitionPrimary, onVsCoalitionEstimate } from "../site/src/lib/vic-results-2026.mjs";

test("Assembly seats add up to 88 and the Coalition split matches", () => {
  const sum = ASSEMBLY.parties.reduce((n, p) => n + p.seats, 0) + ASSEMBLY.inDoubt;
  assert.equal(sum, ASSEMBLY.total);
  assert.equal(ASSEMBLY.coalition.liberal + ASSEMBLY.coalition.nationals, ASSEMBLY.parties[0].seats);
});

test("Council decided plus in doubt equals 40", () => {
  assert.equal(COUNCIL.decided.reduce((n, p) => n + p.seats, 0) + COUNCIL.inDoubt, COUNCIL.total);
});

test("two-party figures add to 100 and carry a timestamp and source", () => {
  assert.equal(Math.round((TWO_PARTY.coalition + TWO_PARTY.labor) * 10) / 10, 100);
  assert.match(TWO_PARTY.asAt, /AEDT/);
  assert.ok(SOURCES[TWO_PARTY.source].url.startsWith("https://"));
});

test("Melton two-candidate-preferred percentages match the votes", () => {
  const total = MELTON.winnerVotes + MELTON.runnerUpVotes;
  assert.equal(Math.round((MELTON.winnerVotes / total) * 10000) / 100, MELTON.winnerPct);
  assert.equal(Math.round((MELTON.runnerUpVotes / total) * 10000) / 100, MELTON.runnerUpPct);
});

test("first preferences stay below the formal total and sum sensibly", () => {
  assert.ok(otherPrimary().votes > 0);
  const named = PRIMARY.parties.reduce((n, p) => n + p.votes, 0);
  assert.equal(named + otherPrimary().votes, PRIMARY.formal);
  assert.ok(coalitionPrimary().pct > 35 && coalitionPrimary().pct < 36);
});

test("One Nation preference estimates are labelled and sourced", () => {
  assert.equal(ON_PREFS.onVsLabor.estimateOn + ON_PREFS.onVsLabor.estimateLabor, 100);
  assert.ok(SOURCES.aceOneNation.url.startsWith("https://"));
  assert.ok(SOURCES.tallyRoomPrefs.url.startsWith("https://"));
});

test("Coalition v One Nation rough estimate rounds to 71 and 29", () => {
  const e = onVsCoalitionEstimate();
  assert.equal(e.coalition, 71);
  assert.equal(e.oneNation, 29);
  assert.ok(Math.abs(e.coalitionRaw + e.oneNationRaw - 100) < 1e-9);
});
