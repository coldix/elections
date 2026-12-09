// NSW 2027 forecast page helpers: which state the page is in, and the
// sources it cites. Kept apart from the page so the states can be tested.
// Version 1.0.0, 09/12/2026 15:50 AEDT (Melbourne)

export const NSW_SEATS = 93;
export const NSW_MAJORITY = 47;

/**
 * The page runs the seat model only when the tracker's poll average is
 * usable. Otherwise it shows an early "waiting on polls" state with the 2023
 * baseline and no projected seats.
 */
export function forecastState(average) {
  if (average && average.status === "ok" && average.primaries) {
    return { mode: "model", reason: null };
  }
  return {
    mode: "waiting",
    reason:
      average?.status_reason ??
      "There are not yet enough recent published NSW polls to build an average.",
  };
}

/** 2023 statewide baseline in plain rows for the waiting state and the sources list. */
export function baselineRows(results) {
  const pct = (party) => results.statewide.primaries.find((x) => x.party === party)?.pct ?? 0;
  return [
    { label: "Labor", pct: pct("labor") },
    { label: "Coalition (Liberal + Nationals)", pct: Math.round((pct("liberal") + pct("nationals")) * 100) / 100 },
    { label: "Greens", pct: pct("greens") },
    { label: "One Nation", pct: pct("one-nation") },
    { label: "Independents and others", pct: pct("others") },
  ];
}

/** 2023 seat result from the district file: winner of each final count. */
export function seats2023(results) {
  const tally = {};
  for (const d of results.districts) {
    const p = d.two_candidate_preferred.winner.party;
    tally[p] = (tally[p] ?? 0) + 1;
  }
  return tally;
}

const POLLSTER = { resolve: "Resolve Political Monitor", demosau: "DemosAU", "roy-morgan": "Roy Morgan", insightfully: "Insightfully" };
const COMMISSIONER = {
  "sydney-morning-herald": "Sydney Morning Herald",
  "premier-national": "PremierNational",
  self: "self-published",
  "minerals-council-of-australia": "Minerals Council of Australia",
};

/** Every NSW poll in the ledger, newest first, marked used or not used in the average. */
export function pollSources(polls, average) {
  const used = new Set(average?.included_poll_ids ?? []);
  const excluded = new Map((average?.excluded_from_average ?? []).map((x) => [x.id, x.reason]));
  return [...polls]
    .sort((a, b) => String(b.fieldwork_end).localeCompare(String(a.fieldwork_end)))
    .map((p) => ({
      id: p.id,
      pollster: POLLSTER[p.pollster] ?? p.pollster,
      commissioner: COMMISSIONER[p.commissioner] ?? p.commissioner,
      fieldwork_start: String(p.fieldwork_start),
      fieldwork_end: String(p.fieldwork_end),
      sample_size: p.sample_size,
      primaries: p.primaries,
      url: p.sources?.[0]?.url ?? null,
      publisher: p.sources?.[0]?.publisher ?? null,
      in_average: used.has(p.id),
      note: used.has(p.id)
        ? "Used in the current average"
        : excluded.has(p.id)
          ? "Not used: commissioned by an advocacy group"
          : "Not used: older than the average's time window",
    }));
}
