// NSW 2027 forecast: 2023 baseline data, the no-data state and the model run.
// Version 1.1.0, 09/12/2026 16:15 AEDT (Melbourne). Adds the One Nation calibration check.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { forecastState, baselineRows, seats2023, pollSources, NSW_SEATS, NSW_MAJORITY } from "../site/src/lib/nsw-forecast.mjs";
import { buildMultiPartyForecast, NSW_MODEL, VIC_MODEL } from "../scripts/lib/forecast.mjs";
import { renderResults, NSW_VIEW } from "../site/src/lib/forecast-view.mjs";
import { loadPolls, computePollAverage } from "../scripts/lib/polls.mjs";

const results = parse(readFileSync(fileURLToPath(new URL("../data/nsw2027/district-results-2023.yaml", import.meta.url)), "utf8"));
const districts = parse(readFileSync(fileURLToPath(new URL("../data/nsw2027/districts.yaml", import.meta.url)), "utf8")).districts;

test("2023 results cover all 93 districts and match the NSWEC totals", () => {
  assert.equal(results.districts.length, NSW_SEATS);
  assert.equal(NSW_MAJORITY, 47);
  const slugs = new Set(districts.map((d) => d.slug));
  for (const d of results.districts) assert.ok(slugs.has(d.slug), d.slug);
  assert.equal(results.districts.reduce((a, d) => a + d.formal, 0), 4701930);
  assert.deepEqual(seats2023(results), { liberal: 25, labor: 45, greens: 3, independent: 9, nationals: 11 });
  for (const d of results.districts) {
    const sum = d.primaries.reduce((a, x) => a + x.pct, 0);
    assert.ok(Math.abs(sum - 100) < 0.4, `${d.slug} primaries sum ${sum}`);
    const tcp = d.two_candidate_preferred;
    assert.ok(Math.abs(tcp.winner.pct + tcp.runner_up.pct - 100) < 0.05, d.slug);
    assert.ok(tcp.winner.pct > 50, d.slug);
  }
});

test("statewide baseline rows add to 100 and include the Coalition total", () => {
  const rows = baselineRows(results);
  assert.equal(rows.find((r) => r.label.startsWith("Coalition")).pct, 35.37);
  assert.ok(Math.abs(rows.reduce((a, r) => a + r.pct, 0) - 100) < 0.05);
});

test("no-data state: no usable average means waiting on polls, never invented figures", () => {
  for (const avg of [null, undefined, { status: "insufficient", status_reason: "Only one eligible poll in the window." }, { status: "ok" }]) {
    const s = forecastState(avg);
    assert.equal(s.mode, "waiting");
    assert.ok(s.reason.length > 0);
  }
  assert.equal(forecastState({ status: "insufficient", status_reason: "Only one eligible poll in the window." }).reason, "Only one eligible poll in the window.");
});

test("model state when the average is usable", () => {
  assert.equal(forecastState({ status: "ok", primaries: { alp: 30, lnp: 24, onp: 24, grn: 14, others: 8 } }).mode, "model");
});

test("NSW model rates every seat and independents against Labor start from their 2023 count", () => {
  const avg = { alp: 30, lnp: 23.5, onp: 24, grn: 14, others: 8.5 };
  const mp = buildMultiPartyForecast(avg, results, districts, {}, NSW_MODEL);
  assert.equal(mp.total, 93);
  assert.equal(mp.not_modelled, 0);
  for (const slug of ["kiama", "lake-macquarie", "sydney"]) {
    const s = mp.seats.find((x) => x.slug === slug);
    assert.equal(s.method, "2023 final two + Labor swing", slug);
    assert.ok(s.lower_confidence);
    assert.doesNotMatch(s.note, /2022/);
  }
  // Same seats under the Victorian setting fall back to the primary layer.
  const vicStyle = buildMultiPartyForecast(avg, results, districts, {}, VIC_MODEL);
  assert.notEqual(vicStyle.seats.find((x) => x.slug === "lake-macquarie").method, "2023 final two + Labor swing");
});

test("NSW seat map links to NSW district pages, shows 47 for a majority and has no em dashes", () => {
  const avg = { alp: 30, lnp: 23.5, onp: 24, grn: 14, others: 8.5 };
  const html = renderResults(buildMultiPartyForecast(avg, results, districts, {}, NSW_MODEL), { view: NSW_VIEW });
  assert.match(html, /\/elections\/nsw\/2027\/districts\/albury/);
  assert.doesNotMatch(html, /\/elections\/vic\//);
  assert.match(html, /47 to govern/);
  assert.match(html, /Projected NSW Legislative Assembly, 93 seats/);
  assert.ok(!html.includes("—"), "em dash in NSW forecast output");
});

test("every ledger poll is listed with a source, and only average inputs are marked used", () => {
  const polls = loadPolls("nsw2027");
  const avg = computePollAverage(polls);
  const rows = pollSources(polls, avg);
  assert.equal(rows.length, polls.length);
  assert.deepEqual(rows.filter((r) => r.in_average).map((r) => r.id).sort(), [...avg.included_poll_ids].sort());
  for (const r of rows) assert.match(r.url, /^https:\/\//, r.id);
});

test("NSW default One Nation start is calibrated so the implied statewide vote matches the poll average", async () => {
  const { calibrateOnpBaseline, DEFAULT_PARAMS } = await import("../scripts/lib/forecast.mjs");
  const average = computePollAverage(loadPolls("nsw2027"));
  const b = calibrateOnpBaseline(average.primaries, results, districts, NSW_MODEL);
  const mp = buildMultiPartyForecast(average.primaries, results, districts, { onpBaseline: b }, NSW_MODEL);
  assert.ok(Math.abs(mp.onp_implied_statewide - mp.onp_poll_average) <= 0.5, "implied " + mp.onp_implied_statewide + " vs poll " + mp.onp_poll_average);
  // Sits on the NSW slider step (0.1).
  assert.equal(Math.round(b * 10) / 10, b);
  // The old 5% start implied well above the poll average.
  const old = buildMultiPartyForecast(average.primaries, results, districts, { onpBaseline: DEFAULT_PARAMS.onpBaseline }, NSW_MODEL);
  assert.ok(old.onp_implied_statewide - old.onp_poll_average > 3);
  // Victoria keeps its editor-set 5%.
  assert.equal(DEFAULT_PARAMS.onpBaseline, 5);
});
