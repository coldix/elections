// FORECAST MODEL — this site's own model, not sourced data and not a
// prediction of the result. Kept apart from the poll ledger on purpose.
// Method (docs/forecast-methodology.md): uniform swing on the 2022 Labor v
// Coalition two-party-preferred count in each district, where the statewide
// swing comes from the change in the tracker's primary-vote average since 2022
// under three stated preference-flow scenarios.

/** Assumed share of each party's preferences reaching Labor ahead of the Coalition. */
export const FLOW_SCENARIOS = [
  { id: "low", label: "Lower flows to Labor", grn: 0.8, onp: 0.2, others: 0.4 },
  { id: "central", label: "Central", grn: 0.85, onp: 0.25, others: 0.45 },
  { id: "high", label: "Higher flows to Labor", grn: 0.88, onp: 0.35, others: 0.52 },
];
/**
 * Adjustable assumptions (central-scenario values). The /forecast sliders and the
 * static page both run buildMultiPartyForecast with these; low/high scenarios keep
 * their offsets from central.
 */
export const DEFAULT_PARAMS = Object.freeze({
  onpBaseline: 5, // ONP start (%) where it did not stand in 2022
  lnpOnp: 0.75, // Coalition <-> One Nation flow (symmetric; = 1 - ONP->Labor)
  othersOnp: 0.55, // Others -> One Nation, relative to Others -> Labor
  grn: 0.85, // Greens -> Labor
  othersAlp: 0.45, // Others -> Labor
  onpShift: 0, // poll-average override: points added to ONP, taken off others proportionally
});
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const r2 = (x) => Math.round(x * 100) / 100;

/** Scenario flows for a parameter set (defaults reproduce FLOW_SCENARIOS exactly). */
export function scenariosFor(params = DEFAULT_PARAMS) {
  const p = { ...DEFAULT_PARAMS, ...params };
  const c = FLOW_SCENARIOS[1];
  return FLOW_SCENARIOS.map((s) => ({
    ...s,
    grn: r2(clamp01(s.grn + p.grn - c.grn)),
    onp: r2(clamp01(s.onp + (1 - p.lnpOnp) - c.onp)),
    others: r2(clamp01(s.others + p.othersAlp - c.others)),
    others_onp: r2(clamp01(1 - s.others + p.othersOnp - (1 - c.others))),
  }));
}

/** Apply the poll-average override: shift ONP, take the points off the rest proportionally. */
export function adjustAverage(average, onpShift = 0) {
  if (!onpShift) return average;
  const keys = ["alp", "lnp", "grn", "others"];
  const rest = keys.reduce((a, k) => a + average[k], 0);
  const onp = Math.max(0, Math.min(100, average.onp + onpShift));
  const scale = rest > 0 ? (100 - onp) / rest : 0;
  const out = { ...average, onp: r1(onp) };
  for (const k of keys) out[k] = r1(average[k] * scale);
  return out;
}

export const IN_DOUBT_PP = 3;
export const LEANING_PP = 6;
const MAJORS = new Set(["labor", "liberal", "nationals"]);

const r1 = (x) => Math.round(x * 10) / 10;

function prefIndex(p, f) {
  return p.alp + f.grn * p.grn + f.onp * p.onp + f.others * p.others;
}

/** Statewide primaries from the 2022 results file in ledger keys. */
export function baselineFromResults(results) {
  const pct = (party) => results.statewide.primaries.find((x) => x.party === party)?.pct ?? 0;
  return {
    alp: pct("labor"),
    lnp: r1(pct("liberal") + pct("nationals")),
    grn: pct("greens"),
    onp: pct("one-nation"),
    others: pct("others"),
    tpp_alp: results.statewide.two_party_preferred.labor_pct,
  };
}

export function statewideTpp(average, base, f) {
  return r1(base.tpp_alp + prefIndex(average, f) - prefIndex(base, f));
}

export function classify(marginPp) {
  const m = Math.abs(marginPp);
  if (m <= IN_DOUBT_PP) return "doubt";
  if (m <= LEANING_PP) return "leaning";
  return "firm";
}

/**
 * @param {object} average primaries {alp,lnp,grn,onp,others}
 * @param {object} results parsed district-results-2022.yaml
 * @param {object[]} districts [{slug,name}]
 */
export function buildForecast(average, results, districts, flows = FLOW_SCENARIOS) {
  const base = baselineFromResults(results);
  const names = new Map(districts.map((d) => [d.slug, d.name]));
  const scenarios = flows.map((f) => {
    const tpp = statewideTpp(average, base, f);
    return { ...f, tpp_alp: tpp, swing_to_alp: r1(tpp - base.tpp_alp) };
  });
  const central = scenarios.find((s) => s.id === "central");

  const seats = results.districts.map((d) => {
    const name = names.get(d.slug) ?? d.slug;
    const tcp = d.two_candidate_preferred;
    const tpp = d.two_party_preferred;
    const winner2022 = tcp?.winner?.party ?? null;
    if (!tpp || !winner2022 || !MAJORS.has(winner2022)) {
      return { slug: d.slug, name, modelled: false, winner2022, reason: !tpp ? "No 2022 Labor v Coalition count" : "Won by a non-major candidate in 2022" };
    }
    const alp2022 = tpp.winner.party === "labor" ? tpp.winner.pct : tpp.runner_up.pct;
    const byScenario = Object.fromEntries(
      scenarios.map((s) => [s.id, r1(alp2022 + s.swing_to_alp - 50)])
    );
    const margin = byScenario.central;
    return {
      slug: d.slug,
      name,
      modelled: true,
      winner2022,
      alp_tpp_2022: alp2022,
      margin_central: margin,
      ahead: margin > 0 ? "labor" : margin < 0 ? "coalition" : "tied",
      rating: classify(margin),
      by_scenario: byScenario,
    };
  });

  const modelled = seats.filter((s) => s.modelled);
  const count = (pred) => modelled.filter(pred).length;
  const summary = {
    labor: { firm: 0, leaning: 0, doubt: 0 },
    coalition: { firm: 0, leaning: 0, doubt: 0 },
  };
  for (const s of modelled) {
    const side = s.margin_central >= 0 ? "labor" : "coalition";
    summary[side][s.rating]++;
  }
  const ranges = Object.fromEntries(
    scenarios.map((s) => [
      s.id,
      { labor_ahead: count((x) => x.by_scenario[s.id] > 0), coalition_ahead: count((x) => x.by_scenario[s.id] < 0) },
    ])
  );
  const laborVals = Object.values(ranges).map((r) => r.labor_ahead);
  const coalVals = Object.values(ranges).map((r) => r.coalition_ahead);

  return {
    kind: "forecast-model",
    banner: "Forecast: our model, not a prediction of the result",
    baseline: base,
    average,
    scenarios,
    central_tpp_alp: central.tpp_alp,
    seats,
    summary,
    ranges,
    range: {
      labor_ahead: [Math.min(...laborVals), Math.max(...laborVals)],
      coalition_ahead: [Math.min(...coalVals), Math.max(...coalVals)],
    },
    not_modelled: seats.filter((s) => !s.modelled).length,
    total: seats.length,
  };
}

/** Load the Vic inputs from the repo data dir (works from scripts and the Astro build). */
/** NSW 2027 inputs: 2023 district results and the 93 districts. */
export async function loadNswInputs() {
  const { readFileSync, existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { parse } = await import("yaml");
  const roots = [join(process.cwd(), "data"), join(process.cwd(), "..", "data")];
  const root = roots.find((r) => existsSync(join(r, "nsw2027", "district-results-2023.yaml")));
  if (!root) throw new Error("data/nsw2027/district-results-2023.yaml not found");
  return {
    results: parse(readFileSync(join(root, "nsw2027", "district-results-2023.yaml"), "utf8")),
    districts: parse(readFileSync(join(root, "nsw2027", "districts.yaml"), "utf8")).districts,
  };
}

export async function loadVicInputs() {
  const { readFileSync, existsSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { parse } = await import("yaml");
  const roots = [join(process.cwd(), "data"), join(process.cwd(), "..", "data")];
  const root = roots.find((r) => existsSync(join(r, "vic2026", "district-results-2022.yaml")));
  if (!root) throw new Error("data/vic2026 not found");
  return {
    results: parse(readFileSync(join(root, "vic2026", "district-results-2022.yaml"), "utf8")),
    districts: parse(readFileSync(join(root, "vic2026", "districts.yaml"), "utf8")).districts,
  };
}

// ---------------------------------------------------------------------------
// Primary-vote layer (multi-party). Our model, not sourced data.
// 1. Each party's 2022 district primary is moved by the same number of points
//    as its statewide change since 2022 (uniform additive swing). One Nation
//    starts from its 2022 district vote, or 0 where it did not stand.
//    Negative values are clamped to 0 and the district renormalised to 100.
// 2. The two highest projected primaries are the finalists.
// 3. Labor v Coalition finalists: the existing uniform two-party swing above
//    (keeps the Labor/Coalition layer unchanged). Any other pair: excluded
//    parties' votes are split between the finalists using the assumed
//    preference weights below (our assumptions, not measured flows).
// 4. If "others" (independents and minor parties lumped together) is
//    projected in the top two, or the seat has no Labor baseline:
//    a. If the 2022 final count was Coalition v Independent, the seat starts
//       from that 2022 two-candidate result and moves by the statewide
//       Coalition primary swing (method "2022 final two + Coalition swing").
//    b. Otherwise "others" is set aside (it is not one candidate) and the top
//       two parties are the finalists.
//    Both are flagged lower_confidence with a plain-English note.
// ---------------------------------------------------------------------------

export const PARTY_KEYS = ["alp", "lnp", "grn", "onp", "others"];
export const PARTY_LABEL = { alp: "Labor", lnp: "Coalition", grn: "Greens", onp: "One Nation", others: "Independent/other" };
const SUMMARY_PARTY = { alp: "labor", lnp: "coalition", grn: "greens", onp: "one-nation", others: "independent" };
const COALITION = new Set(["liberal", "nationals"]);
const PARTY_WORD = { liberal: "Liberal", nationals: "Nationals", independent: "Independent" };

/** Coalition -> One Nation flow, defined as equal to One Nation -> Coalition (1 - o) in the same scenario. */
export const lnpToOnp = (f) => 1 - f.onp;

/** Preference weights from each excluded party; only ratios between the two finalists matter. */
export function prefWeights(f) {
  return {
    alp: { grn: 0.8, lnp: 0.3, onp: 0.1 },
    // Symmetric with One Nation -> Coalition: Coalition voters send 1 - f.onp to ONP (rest to Labor).
    lnp: { alp: f.onp, grn: f.onp * 0.5, onp: lnpToOnp(f) },
    grn: { alp: f.grn, lnp: (1 - f.grn) * 0.67, onp: (1 - f.grn) * 0.33 },
    onp: { alp: f.onp, lnp: 1 - f.onp, grn: f.onp * 0.4 },
    // The 2022 "others" lump was mostly right-of-centre minors (Family First, Freedom, Libertarian, DLP, etc.),
    // so when ONP is a finalist it gets the same right-leaning share (1 − others→Labor) the Coalition would.
    others: { alp: f.others, lnp: 1 - f.others, onp: f.others_onp ?? 1 - f.others, grn: 0.6 * f.others },
  };
}

/**
 * Editor-set assumption (Colin, Oct 2026; 5% since 28 Oct): where One Nation did not stand in
 * 2022, it starts from this share instead of 0, taken off the other parties
 * proportionally so the district still sums to 100. Not a sourced figure: the
 * real 2022 VEC statewide ONP primary was 0.28% (it stood in 5 of 88 districts,
 * averaging about 5% where it stood).
 */
export const ONP_BASELINE_PP = 5;

function districtPrimaries(d, onpBaseline = ONP_BASELINE_PP) {
  const pct = (p) => d.primaries.filter((x) => x.party === p).reduce((a, x) => a + x.pct, 0);
  const p = { alp: pct("labor"), lnp: pct("liberal") + pct("nationals"), grn: pct("greens"), onp: pct("one-nation"), others: pct("others") };
  if (p.onp > 0 || !onpBaseline) return { ...p, onp_baseline: false };
  const rest = p.alp + p.lnp + p.grn + p.others;
  const scale = rest > 0 ? (100 - onpBaseline) / rest : 0;
  return { alp: p.alp * scale, lnp: p.lnp * scale, grn: p.grn * scale, onp: onpBaseline, others: p.others * scale, onp_baseline: true };
}

export function projectPrimaries(d2022, average, base) {
  const raw = {};
  for (const k of PARTY_KEYS) raw[k] = Math.max(0, d2022[k] + (average[k] - base[k]));
  const total = PARTY_KEYS.reduce((a, k) => a + raw[k], 0) || 1;
  return Object.fromEntries(PARTY_KEYS.map((k) => [k, r1((raw[k] / total) * 100)]));
}

/** Two-candidate share for finalist a over b from projected primaries. */
export function twoCandidate(prim, a, b, weights) {
  let va = prim[a];
  let vb = prim[b];
  for (const k of PARTY_KEYS) {
    if (k === a || k === b) continue;
    const w = weights[k] ?? {};
    const wa = w[a] ?? 0.5;
    const wb = w[b] ?? 0.5;
    const share = wa + wb > 0 ? wa / (wa + wb) : 0.5;
    va += prim[k] * share;
    vb += prim[k] * (1 - share);
  }
  return r1((va / (va + vb)) * 100);
}

/**
 * Per-election settings that are not assumptions: the baseline year for notes,
 * and whether an independent's final count against Labor (not only against the
 * Coalition) is carried forward. Victoria 2026 keeps the original behaviour.
 */
export const VIC_MODEL = Object.freeze({ year: 2022, independentVsLabor: false });
export const NSW_MODEL = Object.freeze({ year: 2023, independentVsLabor: true });

export function buildMultiPartyForecast(rawAverage, results, districts, params = {}, model = VIC_MODEL) {
  const p = { ...DEFAULT_PARAMS, ...params };
  const Y = model.year;
  const onpBaseline = p.onpBaseline;
  const average = adjustAverage(rawAverage, p.onpShift);
  const twoParty = buildForecast(average, results, districts, scenariosFor(p));
  const base = twoParty.baseline;
  const names = new Map(districts.map((d) => [d.slug, d.name]));
  const tppBySlug = new Map(twoParty.seats.map((s) => [s.slug, s]));

  const seats = results.districts.map((d) => {
    const name = names.get(d.slug) ?? d.slug;
    const winner2022 = d.two_candidate_preferred?.winner?.party ?? null;
    const p2022 = districtPrimaries(d, onpBaseline);
    const hasLabor = d.primaries.some((x) => x.party === "labor");
    const prim = hasLabor ? projectPrimaries(p2022, average, base) : null;
    const order = prim ? [...PARTY_KEYS].sort((x, y) => prim[y] - prim[x]) : [];
    const othersTop = order.slice(0, 2).includes("others");
    if (!hasLabor || othersTop) {
      const tcp = d.two_candidate_preferred;
      const w = tcp?.winner, r = tcp?.runner_up;
      const coal = [w, r].find((x) => x && COALITION.has(x.party));
      const lab = model.independentVsLabor ? [w, r].find((x) => x && x.party === "labor") : null;
      const major = coal ?? lab;
      const ind = [w, r].find((x) => x && x.party === "independent");
      if (major && ind) {
        const key = coal ? "lnp" : "alp";
        const swing = average[key] - base[key];
        const share = Math.min(100, Math.max(0, major.pct + swing));
        const leader = share >= 50 ? key : "others";
        const margin = r1(Math.abs(share - 50));
        const byScenario = Object.fromEntries(twoParty.scenarios.map((sc) => [sc.id, { leader, margin }]));
        const supp = hasLabor ? "" : ` The ${Y} count was a supplementary election with no Labor candidate, so the usual method cannot run.`;
        const word = coal ? PARTY_WORD[coal.party] : "Labor";
        const side = coal ? "Coalition" : "Labor";
        const other = coal ? "One Nation or Labor" : "One Nation or Coalition";
        const note = `Lower confidence. Starts from the ${Y} final count (${word} ${r1(major.pct)}% v Independent ${r1(ind.pct)}%) and moves it by the statewide ${side} swing (${swing >= 0 ? "+" : ""}${r1(swing)} pts). It assumes a similar independent runs again and ignores any ${other} change here.${supp}`;
        return { slug: d.slug, name, winner2022, onp_baseline: p2022.onp_baseline, status: "modelled", lower_confidence: true, note, method: `${Y} final two + ${side} swing`, primaries: prim, finalists: [key, "others"], leader, margin_central: margin, rating: classify(margin), by_scenario: byScenario };
      }
      if (!hasLabor) {
        return { slug: d.slug, name, winner2022, status: "not-modelled", reason: `No Labor candidate in the ${Y} count (supplementary election), so there is no baseline to swing` };
      }
    }
    const parties = othersTop ? order.filter((k) => k !== "others") : order;
    const [a, b] = parties;
    const lower = othersTop ? { lower_confidence: true, note: `Lower confidence. Independents and minor parties are projected at ${prim.others}% here, enough for the top two, but that vote is split across many candidates, so the model sets it aside and rates the two leading parties. A strong single independent could change this seat.` } : {};
    const byScenario = {};
    const pair = [a, b].sort().join("-");
    const tppSeat = tppBySlug.get(d.slug);
    for (const s of twoParty.scenarios) {
      let shareA;
      if (pair === "alp-lnp" && tppSeat?.modelled) {
        const alpShare = 50 + tppSeat.by_scenario[s.id];
        shareA = a === "alp" ? alpShare : 100 - alpShare;
      } else {
        shareA = twoCandidate(prim, a, b, prefWeights(s));
      }
      byScenario[s.id] = { leader: shareA >= 50 ? a : b, margin: r1(Math.abs(shareA - 50)) };
    }
    const c = byScenario.central;
    return {
      slug: d.slug,
      name,
      winner2022,
      onp_baseline: p2022.onp_baseline,
      status: "modelled",
      method: pair === "alp-lnp" && tppSeat?.modelled ? "two-party swing" : "primary layer + assumed preferences",
      primaries: prim,
      finalists: [a, b],
      leader: c.leader,
      margin_central: c.margin,
      rating: classify(c.margin),
      by_scenario: byScenario,
      ...lower,
    };
  });

  const modelled = seats.filter((s) => s.status === "modelled");
  const summary = {};
  for (const k of Object.values(SUMMARY_PARTY)) summary[k] = { firm: 0, leaning: 0, doubt: 0 };
  for (const s of modelled) summary[SUMMARY_PARTY[s.leader]][s.rating]++;
  const ranges = {};
  for (const sc of twoParty.scenarios) {
    const r = Object.fromEntries(Object.values(SUMMARY_PARTY).map((k) => [k, 0]));
    for (const s of modelled) r[SUMMARY_PARTY[s.by_scenario[sc.id].leader]]++;
    ranges[sc.id] = r;
  }
  // Implied statewide ONP: formal-vote-weighted mean of projected district ONP.
  let wSum = 0, onpSum = 0;
  for (const s of seats) {
    if (!s.primaries) continue;
    const f = results.districts.find((x) => x.slug === s.slug)?.formal ?? 1;
    wSum += f; onpSum += f * s.primaries.onp;
  }
  const onpImplied = wSum ? r1(onpSum / wSum) : null;
  return {
    kind: "forecast-model",
    params: p,
    onp_baseline_pp: onpBaseline,
    onp_baseline_seats: seats.filter((s) => s.onp_baseline).length,
    onp_statewide_2022: base.onp,
    onp_implied_statewide: onpImplied,
    onp_poll_average: average.onp,
    banner: twoParty.banner,
    baseline: base,
    average,
    scenarios: twoParty.scenarios,
    seats,
    summary,
    ranges,
    ind_contest: seats.filter((s) => s.status === "ind-contest").length,
    lower_confidence: seats.filter((s) => s.lower_confidence).length,
    not_modelled: seats.filter((s) => s.status === "not-modelled").length,
    total: seats.length,
    twoParty,
  };
}

/**
 * NSW only: choose the One Nation starting share for districts where it did
 * not stand in 2023 so that the model's implied statewide One Nation vote
 * matches the One Nation poll average the model uses. Victoria keeps its
 * editor-set 5% (DEFAULT_PARAMS.onpBaseline).
 *
 * The implied figure rises steadily with the starting share, so a bisection
 * finds the match. Result is rounded to 0.1 points. If no starting share in
 * [0, maxBaseline] reaches the poll average, the closest end is returned.
 */
export function calibrateOnpBaseline(rawAverage, results, districts, model = NSW_MODEL, { maxBaseline = 12 } = {}) {
  const formal = new Map(results.districts.map((d) => [d.slug, d.formal ?? 1]));
  const run = (b) => buildMultiPartyForecast(rawAverage, results, districts, { onpBaseline: b }, model);
  // Unrounded implied statewide figure (the reported one is rounded to 0.1).
  const implied = (b) => {
    let w = 0, o = 0;
    for (const s of run(b).seats) {
      if (!s.primaries) continue;
      const f = formal.get(s.slug) ?? 1;
      w += f;
      o += f * s.primaries.onp;
    }
    return w ? o / w : null;
  };
  const target = run(0).onp_poll_average;
  if (target == null) return 0;
  let lo = 0, hi = maxBaseline;
  if (implied(lo) >= target) return 0;
  if (implied(hi) <= target) return maxBaseline;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (implied(mid) < target) lo = mid;
    else hi = mid;
  }
  return Math.round(((lo + hi) / 2) * 10) / 10;
}
