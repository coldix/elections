// Victoria 2026 results snapshot: after-preference count, Sunday 13 December 2026.
// Every figure here was read from the named source on 13 December 2026 and carries that
// source's own timestamp (AEDT). Nothing is estimated except where the text says so.
// Update this file, the "asAt" lines and the tests together when a newer count is published.

export const VIC_RESULTS_PATH = "/elections/vic/2026/results";

export const SOURCES = {
  vec: { name: "Victorian Electoral Commission, 2026 results", url: "https://www.vec.vic.gov.au/results/2026-results" },
  vecRegions: { name: "Victorian Electoral Commission, region results", url: "https://www.vec.vic.gov.au/results/2026-results/region-election-page" },
  abc: { name: "ABC News, Victorian Election 2026 live results", url: "https://www.abc.net.au/news/elections/vic/2026/results" },
  wiki: { name: "Wikipedia, 2026 Victorian state election (cites VEC and ABC)", url: "https://en.wikipedia.org/wiki/2026_Victorian_state_election" },
  wikiMelton: { name: "Wikipedia, Electoral district of Melton (cites VEC)", url: "https://en.wikipedia.org/wiki/Electoral_district_of_Melton" },
  ace: { name: "ACE Strategies, Victorian election results 2026 (Poll Bludger two-party figure)", url: "https://acestrategies.au/victoria-election-2026/results/" },
  aceOneNation: { name: "ACE Strategies, One Nation's Rise Part 5: A Fifth of the Vote", url: "https://acestrategies.au/news/one-nation-rise-part-5-a-fifth-of-the-vote/" },
  tallyRoomPrefs: { name: "The Tally Room, Victorian preference distribution liveblog (Ben Raue)", url: "https://www.tallyroom.com.au/69309" },
  pollBludger: { name: "The Poll Bludger, preference distributions live", url: "https://www.pollbludger.net/2026/12/11/victorian-election-preference-distributions-live/" },
};

export const AS_AT_DATE = "Sunday 13 December 2026";

export const ASSEMBLY = {
  total: 88,
  majority: 45,
  inDoubt: 0,
  asAt: "ABC page updated 4:09 pm AEDT, Sunday 13 December 2026; Liberal and Nationals split from Wikipedia on the same day",
  counted: "91.2% of the enrolment counted (ABC, 4:09 pm AEDT)",
  parties: [
    { name: "Coalition", seats: 74, note: "Liberal 63, Nationals 11", colour: "#1f4e9c" },
    { name: "Greens", seats: 9, colour: "#2f8f4e" },
    { name: "Labor", seats: 3, colour: "#c0392b" },
    { name: "One Nation", seats: 2, colour: "#e08a1e" },
  ],
  coalition: { liberal: 63, nationals: 11 },
};

export const COUNCIL = {
  total: 40,
  asAt: "Wikipedia seat table, Sunday 13 December 2026 (cites VEC and ABC)",
  decided: [
    { name: "Coalition", seats: 13 },
    { name: "One Nation", seats: 8 },
    { name: "Labor", seats: 6 },
    { name: "Greens", seats: 6 },
  ],
  inDoubt: 7,
};

export const TWO_PARTY = {
  coalition: 60.9,
  labor: 39.1,
  asAt: "11:42 pm AEDT, Friday 11 December 2026",
  counted: "91.2% of the enrolment counted",
  source: "ace",
};

export const PRIMARY = {
  asAt: "6:00 pm AEDT, Sunday 13 December 2026",
  formal: 4060444,
  informal: 250003,
  counted: 4310447,
  countedPct: 91.19,
  enrolled: 4726925,
  parties: [
    { name: "Liberal", votes: 1243817, pct: 30.63 },
    { name: "Nationals", votes: 188561, pct: 4.64 },
    { name: "One Nation", votes: 831032, pct: 20.47 },
    { name: "Labor", votes: 728166, pct: 17.93 },
    { name: "Greens", votes: 610427, pct: 15.03 },
  ],
};

export const DECLARATIONS = {
  asAt: "6:00 pm AEDT, Sunday 13 December 2026",
  districtsDeclared: 8,
  districtsTotal: 88,
  regionsDeclared: 0,
  regionsTotal: 8,
};

export const MELTON = {
  winner: "Jarrod Bingham",
  winnerParty: "Liberal",
  runnerUp: "Matthew Katselis",
  runnerUpParty: "One Nation",
  winnerVotes: 28818,
  runnerUpVotes: 18697,
  winnerPct: 60.65,
  runnerUpPct: 39.35,
  primaries: [
    { name: "Matthew Katselis (One Nation)", pct: 30.63 },
    { name: "Jarrod Bingham (Liberal)", pct: 26.69 },
    { name: "Broden Borg (Labor)", pct: 19.65 },
  ],
};

export function otherPrimary() {
  const named = PRIMARY.parties.reduce((n, p) => n + p.votes, 0);
  const votes = PRIMARY.formal - named;
  return { votes, pct: Math.round((votes / PRIMARY.formal) * 10000) / 100 };
}

export function coalitionPrimary() {
  const votes = PRIMARY.parties.filter((p) => p.name === "Liberal" || p.name === "Nationals").reduce((n, p) => n + p.votes, 0);
  return { votes, pct: Math.round((votes / PRIMARY.formal) * 10000) / 100 };
}

export const nf = (n) => n.toLocaleString("en-AU");

// One Nation after preferences. Added Monday 14 December 2026.
// Preference flows are ACE Strategies' summary of Ben Raue's (The Tally Room) samples,
// figures as counted at 12:45 pm on Saturday 5 December 2026, 84.8% counted.
// The Coalition against One Nation split is Election Tracker's own rough calculation.
export const ON_PREFS_ADDED = "Monday 14 December 2026";

export const ON_PREFS = {
  asAt: "12:45 pm AEDT, Saturday 5 December 2026",
  counted: "84.8% of the lower house vote counted",
  onVsLabor: { seats: 14, onFlowPct: 50.4, estimateOn: 51.5, estimateLabor: 48.5 },
  onVsCoalition: { seats: 15, onFlowPct: 19.3 },
  coalitionToOn: { lara: 73, eureka: 75 },
};

// Apply the 19.3% flow to every vote that was not cast for the Coalition or One Nation.
export function onVsCoalitionEstimate() {
  const co = coalitionPrimary();
  const on = PRIMARY.parties.find((p) => p.name === "One Nation");
  const rest = PRIMARY.formal - co.votes - on.votes;
  const onVotes = on.votes + (ON_PREFS.onVsCoalition.onFlowPct / 100) * rest;
  const onPct = (onVotes / PRIMARY.formal) * 100;
  return { coalition: Math.round(100 - onPct), oneNation: Math.round(onPct), coalitionRaw: 100 - onPct, oneNationRaw: onPct };
}
