#!/usr/bin/env node
// Validate all election data: structure, vocab, referential integrity, sources.
// Exits non-zero on any error. Run in CI on every push/PR.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { parse } from "yaml";

const VEC_RESULTS_URL_OVERRIDES = {
  narracan:
    "https://www.vec.vic.gov.au/results/state-election-results/state-by-elections-timeline/narracan-district-supplementary-election-results",
};

const DATA_DIR = new URL("../data/", import.meta.url).pathname;
const STATUSES = ["provisional", "announced", "endorsed", "nominated", "withdrawn", "disendorsed", "elected", "defeated"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

let errors = 0;
const fail = (file, msg) => { errors++; console.error(`FAIL ${file}: ${msg}`); };

const isDate = (v) => typeof v === "string" && DATE_RE.test(v) && !isNaN(Date.parse(v));
const isUrl = (v) => { try { new URL(v); return true; } catch { return false; } };

function checkSource(file, ctx, s) {
  if (!s || typeof s !== "object") return fail(file, `${ctx}: missing source`);
  if (!isUrl(s.url)) fail(file, `${ctx}: source.url invalid`);
  if (!s.publisher) fail(file, `${ctx}: source.publisher required`);
  if (!isDate(s.accessed)) fail(file, `${ctx}: source.accessed must be YYYY-MM-DD`);
  if (s.published && !isDate(s.published)) fail(file, `${ctx}: source.published must be YYYY-MM-DD`);
}



function validatePolls(election, dir) {
  const pollDir = join(dir, "polls");
  let pollCount = 0;
  if (!(existsSync(pollDir) && statSync(pollDir).isDirectory())) return pollCount;
  const COMMISSIONER_TYPES = [
    "media", "self", "academic", "excluded_advocacy", "party", "union", "candidate",
  ];
  const EXCLUDED_TYPES = new Set(["excluded_advocacy", "party", "union", "candidate"]);
  const MODES = ["online", "sms", "phone", "mixed", "other"];
  const PRIMARY_KEYS = ["alp", "lnp", "onp", "grn", "others"];

  for (const f of readdirSync(pollDir)) {
    if (f.startsWith("_") || !f.endsWith(".yaml")) continue;
    pollCount++;
    const file = `${election}/polls/${f}`;
    const raw = parse(readFileSync(join(pollDir, f), "utf8"));
    const p = raw?.poll ?? raw;
    if (!p || typeof p !== "object") {
      fail(file, "missing poll fields");
      continue;
    }
    if (!p.id) fail(file, "id required");
    if (!p.pollster) fail(file, "pollster required");
    if (!p.commissioner) fail(file, "commissioner required");
    if (!COMMISSIONER_TYPES.includes(p.commissioner_type)) {
      fail(file, `invalid commissioner_type: ${p.commissioner_type}`);
    }
    if (!isDate(String(p.fieldwork_start))) fail(file, "fieldwork_start must be YYYY-MM-DD");
    if (!isDate(String(p.fieldwork_end))) fail(file, "fieldwork_end must be YYYY-MM-DD");
    if (p.fieldwork_end < p.fieldwork_start) fail(file, "fieldwork_end before fieldwork_start");
    if (!Number.isInteger(p.sample_size) || p.sample_size < 1) {
      fail(file, "sample_size must be a positive integer");
    }
    if (!MODES.includes(p.mode)) fail(file, `invalid mode: ${p.mode}`);
    if (!p.population) fail(file, "population required");
    if (!p.primaries || typeof p.primaries !== "object") {
      fail(file, "primaries required");
    } else {
      let sum = 0;
      for (const k of PRIMARY_KEYS) {
        const v = p.primaries[k];
        if (typeof v !== "number" || v < 0 || v > 100) {
          fail(file, `primaries.${k} must be a number 0–100`);
        } else {
          sum += v;
        }
      }
      if (Math.abs(sum - 100) > 0.6) {
        fail(file, `primaries sum to ${sum.toFixed(1)}, expected ~100`);
      }
    }
    if (!["allocated", "excluded", "not-stated"].includes(p.undecided_handling)) {
      fail(file, `invalid undecided_handling: ${p.undecided_handling}`);
    }
    if (typeof p.eligible_for_average !== "boolean") {
      fail(file, "eligible_for_average must be boolean");
    }
    if (EXCLUDED_TYPES.has(p.commissioner_type) && p.eligible_for_average) {
      const exc = p.eligibility_exception;
      if (typeof exc !== "string" || !exc.trim()) {
        fail(
          file,
          "party/union/advocacy commissioner requires eligibility_exception when eligible_for_average is true"
        );
      }
    }
    if (
      p.eligibility_exception != null &&
      p.eligibility_exception !== "" &&
      !p.eligible_for_average
    ) {
      fail(file, "eligibility_exception only valid when eligible_for_average is true");
    }
    if (
      p.eligibility_exception != null &&
      p.eligibility_exception !== "" &&
      !EXCLUDED_TYPES.has(p.commissioner_type)
    ) {
      fail(
        file,
        "eligibility_exception only for party/union/advocacy/excluded_advocacy commissioners"
      );
    }
    if (!p.eligible_for_average && !p.exclusion_reason) {
      fail(file, "exclusion_reason required when not eligible for average");
    }
    if (!Array.isArray(p.sources) || p.sources.length === 0) {
      fail(file, "at least one source required");
    } else {
      p.sources.forEach((s, i) => checkSource(file, `sources[${i}]`, s));
    }
  }
  return pollCount;
}

const RESULT_PRIMARY_PARTIES = new Set([
  "labor", "liberal", "nationals", "greens", "one-nation", "others",
]);
const RESULT_FINISH_PARTIES = new Set([
  "labor", "liberal", "nationals", "greens", "one-nation", "independent",
]);

function checkPreferredFinish(file, slug, label, finish, required) {
  if (!finish) {
    if (required) fail(file, `${slug}: ${label} required`);
    return;
  }
  for (const side of ["winner", "runner_up"]) {
    const c = finish[side];
    if (!c?.name) fail(file, `${slug}: ${label}.${side}.name required`);
    if (!RESULT_FINISH_PARTIES.has(c?.party)) {
      fail(file, `${slug}: ${label}.${side} unknown party ${c?.party}`);
    }
    if (!Number.isInteger(c?.votes) || c.votes < 0) {
      fail(file, `${slug}: ${label}.${side}.votes`);
    }
    if (typeof c?.pct !== "number" || c.pct < 0 || c.pct > 100) {
      fail(file, `${slug}: ${label}.${side}.pct`);
    }
  }
  if (typeof finish.margin_pp !== "number") {
    fail(file, `${slug}: ${label} margin_pp required`);
  } else if (finish.winner?.pct != null) {
    const expected = finish.winner.pct - 50;
    if (Math.abs(finish.margin_pp - expected) > 0.08) {
      fail(file, `${slug}: ${label} margin_pp ${finish.margin_pp} != ${expected.toFixed(2)}`);
    }
  }
  if (finish.winner?.pct != null && finish.runner_up?.pct != null) {
    const sum = finish.winner.pct + finish.runner_up.pct;
    if (Math.abs(sum - 100) > 0.08) {
      fail(file, `${slug}: ${label} pct sum ${sum.toFixed(2)}`);
    }
  }
}

function validateDistrictResults2022(election, dir, districtSlugs) {
  const path = join(dir, "district-results-2022.yaml");
  const file = `${election}/district-results-2022.yaml`;
  if (!(existsSync(path) && statSync(path).isFile())) return 0;
  const raw = parse(readFileSync(path, "utf8"));
  if (raw?.statewide) {
    if (!Array.isArray(raw.statewide.primaries) || raw.statewide.primaries.length === 0) {
      fail(file, "statewide.primaries required");
    } else {
      let pctSum = 0;
      for (const row of raw.statewide.primaries) {
        if (!RESULT_PRIMARY_PARTIES.has(row.party)) {
          fail(file, `statewide: unknown primary party ${row.party}`);
        }
        if (typeof row.pct !== "number") fail(file, `statewide: ${row.party} pct`);
        pctSum += row.pct;
      }
      if (Math.abs(pctSum - 100) > 0.8) {
        fail(file, `statewide primaries pct sum ${pctSum.toFixed(2)}`);
      }
    }
    checkSource(file, "statewide", raw.statewide.source);
  }
  const rows = raw?.districts;
  if (!Array.isArray(rows)) {
    fail(file, "districts array required");
    return 0;
  }
  const seen = new Set();
  for (const d of rows) {
    if (!d?.slug) {
      fail(file, "district missing slug");
      continue;
    }
    if (!districtSlugs.has(d.slug)) fail(file, `${d.slug}: unknown district`);
    if (seen.has(d.slug)) fail(file, `${d.slug}: duplicate`);
    seen.add(d.slug);
    if (!Number.isInteger(d.formal) || d.formal < 1) fail(file, `${d.slug}: formal votes required`);
    if (!Array.isArray(d.primaries) || d.primaries.length === 0) {
      fail(file, `${d.slug}: primaries required`);
    } else {
      let pctSum = 0;
      for (const row of d.primaries) {
        if (!RESULT_PRIMARY_PARTIES.has(row.party)) {
          fail(file, `${d.slug}: unknown primary party ${row.party}`);
        }
        if (!Number.isInteger(row.votes) || row.votes < 0) fail(file, `${d.slug}: ${row.party} votes`);
        if (typeof row.pct !== "number") fail(file, `${d.slug}: ${row.party} pct`);
        pctSum += row.pct;
      }
      if (Math.abs(pctSum - 100) > 0.8) fail(file, `${d.slug}: primaries pct sum ${pctSum.toFixed(2)}`);
    }
    checkPreferredFinish(file, d.slug, "two_candidate_preferred", d.two_candidate_preferred, true);
    checkPreferredFinish(file, d.slug, "two_party_preferred", d.two_party_preferred, false);
    checkSource(file, d.slug, d.source);
    // Narracan's 2022 poll was a supplementary election (28 Jan 2023); VEC now
    // files its results under the by-elections timeline, not results-by-district.
    const vecUrl =
      VEC_RESULTS_URL_OVERRIDES[d.slug] ??
      `https://www.vec.vic.gov.au/results/state-election-results/2022-state-election-results/results-by-district/${d.slug}-district-results`;
    if (d.source?.url && d.source.url !== vecUrl) {
      fail(file, `${d.slug}: source.url must be the VEC district results page`);
    }
  }
  if (seen.size !== districtSlugs.size) {
    fail(file, `expected ${districtSlugs.size} districts, got ${seen.size}`);
  }
  return rows.length;
}


function validateIssuesPolicies(election, dir, load, partySlugs) {
  const JURISDICTIONS = [
    "state_primary",
    "shared_fed_state",
    "federal_primary",
    "local_primary",
    "shared_state_local",
  ];
  const MATRIX_PARTIES = new Set(["greens", "labor", "liberal", "nationals", "one-nation"]);
  const CLAIM_KINDS = new Set(["pledge", "position", "costed_measure", "opposition_to"]);
  const TAXPAYER_LABELS = new Set([
    "Upfront capital",
    "Ongoing operational",
    "Debt / interest",
    "Not specified",
  ]);
  const FINANCING = new Set(["taxpayer", "borrowing", "user_charges", "mixed", "unspecified"]);
  const PBO_STATUS = new Set(["pbo_costed", "uncosted", "not_applicable"]);

  let issueCount = 0;
  let policyCount = 0;
  const issueSlugs = new Set();

  const issuesPath = join(dir, "issues.yaml");
  if (existsSync(issuesPath)) {
    const issues = load("issues.yaml").issues ?? [];
    const issueFile = `${election}/issues.yaml`;
    for (const issue of issues) {
      issueCount++;
      if (!issue.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(issue.slug)) {
        fail(issueFile, `bad issue slug: ${issue.slug}`);
      }
      if (issueSlugs.has(issue.slug)) fail(issueFile, `duplicate issue slug: ${issue.slug}`);
      issueSlugs.add(issue.slug);
      if (!issue.name) fail(issueFile, `${issue.slug}: name required`);
      if (!issue.summary) fail(issueFile, `${issue.slug}: summary required`);
      if (!JURISDICTIONS.includes(issue.jurisdiction)) {
        fail(issueFile, `${issue.slug}: invalid jurisdiction '${issue.jurisdiction}'`);
      }
      if (!issue.jurisdiction_note) {
        fail(issueFile, `${issue.slug}: jurisdiction_note required`);
      }
      for (const s of issue.sources ?? []) {
        checkSource(issueFile, `${issue.slug} source`, s);
      }
    }
    for (const issue of issues) {
      for (const rel of issue.related ?? []) {
        if (!issueSlugs.has(rel)) {
          fail(issueFile, `${issue.slug}: unknown related issue '${rel}'`);
        }
      }
    }
  }

  const policyDir = join(dir, "policies");
  if (existsSync(policyDir) && statSync(policyDir).isDirectory()) {
    if (issueSlugs.size === 0) {
      fail(`${election}/policies`, "policies/ present but issues.yaml missing or empty");
    }
    for (const f of readdirSync(policyDir)) {
      if (f.startsWith("_") || f.startsWith(".") || !f.endsWith(".yaml")) continue;
      policyCount++;
      const file = `${election}/policies/${f}`;
      const raw = parse(readFileSync(join(policyDir, f), "utf8"));
      const p = raw?.policy;
      if (!p) {
        fail(file, "missing top-level 'policy' key");
        continue;
      }
      if (!MATRIX_PARTIES.has(p.party)) {
        fail(file, `party must be one of matrix allowlist; got '${p.party}'`);
      }
      if (!partySlugs.has(p.party)) fail(file, `unknown party: ${p.party}`);
      if (!issueSlugs.has(p.issue)) fail(file, `unknown issue: ${p.issue}`);
      if (!f.startsWith(`${p.party}--${p.issue}`)) {
        fail(file, `filename must be '${p.party}--${p.issue}.yaml'`);
      }
      for (const bad of ["rating", "score", "stars", "rank", "grade"]) {
        if (p[bad] != null) fail(file, `forbidden field '${bad}' (no subjective ratings)`);
      }
      if (!Array.isArray(p.claims) || p.claims.length === 0) {
        fail(file, "claims must have at least one entry");
        continue;
      }
      const claimIds = new Set();
      for (const c of p.claims) {
        if (!c.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.id)) {
          fail(file, `bad claim id: ${c.id}`);
        }
        if (claimIds.has(c.id)) fail(file, `duplicate claim id: ${c.id}`);
        claimIds.add(c.id);
        if (!c.statement) fail(file, `claim ${c.id}: statement required`);
        if (!CLAIM_KINDS.has(c.kind)) fail(file, `claim ${c.id}: invalid kind '${c.kind}'`);
        checkSource(file, `claim ${c.id}`, c.source);
        if (c.rating != null || c.score != null || c.stars != null) {
          fail(file, `claim ${c.id}: forbidden rating/score/stars field`);
        }
        if (c.fiscal) {
          const fsc = c.fiscal;
          if (fsc.taxpayer_label && !TAXPAYER_LABELS.has(fsc.taxpayer_label)) {
            fail(file, `claim ${c.id}: invalid taxpayer_label`);
          }
          if (fsc.financing && !FINANCING.has(fsc.financing)) {
            fail(file, `claim ${c.id}: invalid financing`);
          }
          if (fsc.pbo_status && !PBO_STATUS.has(fsc.pbo_status)) {
            fail(file, `claim ${c.id}: invalid pbo_status`);
          }
          if (fsc.amount_aud != null && (!Number.isInteger(fsc.amount_aud) || fsc.amount_aud < 0)) {
            fail(file, `claim ${c.id}: amount_aud must be a non-negative integer (AUD dollars)`);
          }
          if (fsc.pbo_status === "pbo_costed") {
            checkSource(file, `claim ${c.id} pbo_ref`, fsc.pbo_ref);
          }
        }
      }
    }
  }

  return { issueCount, policyCount };
}

function validateFederal(election, dir, load) {
  const meta = load("election.yaml").election;
  const parties = load("parties.yaml").parties;
  const divisions = load("divisions.yaml").divisions;
  const houseMembers = load("house-members.yaml").house_members ?? [];
  const senateContests = load("senate-contests.yaml").contests ?? [];
  const senateMembers = load("senate-members.yaml").senate_members ?? [];
  const houseSource = load("house-members.yaml").source;
  const senSource = load("senate-members.yaml").source;

  if (!meta.id || meta.id !== election) {
    fail(`${election}/election.yaml`, `id must match directory name (${election})`);
  }
  if (meta.kind !== "federal") fail(`${election}/election.yaml`, "kind must be federal");
  if (!Number.isInteger(meta.parliament_number)) {
    fail(`${election}/election.yaml`, "parliament_number required");
  }
  if (!Number.isInteger(meta.sitting_parliament_number)) {
    fail(`${election}/election.yaml`, "sitting_parliament_number required");
  }
  if (!meta.public_path?.startsWith("/elections/")) {
    fail(`${election}/election.yaml`, "public_path required");
  }
  checkSource(`${election}/election.yaml`, "membership house", houseSource);
  checkSource(`${election}/election.yaml`, "membership senate", senSource);

  const partySlugs = new Set();
  for (const p of parties) {
    if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) fail(`${election}/parties.yaml`, `bad slug: ${p.slug}`);
    if (partySlugs.has(p.slug)) fail(`${election}/parties.yaml`, `duplicate slug: ${p.slug}`);
    partySlugs.add(p.slug);
    if (!p.name) fail(`${election}/parties.yaml`, `${p.slug}: name required`);
  }

  const divisionSlugs = new Set();
  for (const d of divisions) {
    if (!d.slug || !/^[a-z0-9-]+$/.test(d.slug)) fail(`${election}/divisions.yaml`, `bad slug: ${d.slug}`);
    if (divisionSlugs.has(d.slug)) fail(`${election}/divisions.yaml`, `duplicate slug: ${d.slug}`);
    divisionSlugs.add(d.slug);
    if (!d.name) fail(`${election}/divisions.yaml`, `${d.slug}: name required`);
    if (d.incumbent_party && !partySlugs.has(d.incumbent_party)) {
      fail(`${election}/divisions.yaml`, `${d.slug}: unknown incumbent_party '${d.incumbent_party}'`);
    }
  }
  if (meta.house_seats && divisions.length !== meta.house_seats) {
    fail(`${election}/divisions.yaml`, `expected ${meta.house_seats} divisions, got ${divisions.length}`);
  }

  const STATES = new Set(["nsw", "vic", "qld", "wa", "sa", "tas", "act", "nt"]);
  const TERM = new Set(["up", "continuing", "territory", "unknown"]);

  if (houseMembers.length !== divisions.length) {
    fail(`${election}/house-members.yaml`, `expected ${divisions.length} members, got ${houseMembers.length}`);
  }
  const seenDiv = new Set();
  for (const m of houseMembers) {
    if (!m.name) fail(`${election}/house-members.yaml`, "member missing name");
    if (!partySlugs.has(m.party)) fail(`${election}/house-members.yaml`, `${m.name}: unknown party '${m.party}'`);
    if (!divisionSlugs.has(m.division)) fail(`${election}/house-members.yaml`, `${m.name}: unknown division '${m.division}'`);
    if (seenDiv.has(m.division)) fail(`${election}/house-members.yaml`, `duplicate division ${m.division}`);
    seenDiv.add(m.division);
    if (m.state && !STATES.has(m.state)) fail(`${election}/house-members.yaml`, `${m.name}: bad state '${m.state}'`);
  }

  const contestSlugs = new Set();
  for (const c of senateContests) {
    if (!c.slug || !STATES.has(c.slug)) fail(`${election}/senate-contests.yaml`, `bad contest slug: ${c.slug}`);
    if (contestSlugs.has(c.slug)) fail(`${election}/senate-contests.yaml`, `duplicate ${c.slug}`);
    contestSlugs.add(c.slug);
    if (!c.name) fail(`${election}/senate-contests.yaml`, `${c.slug}: name required`);
    if (!Number.isInteger(c.seats) || c.seats < 1) {
      fail(`${election}/senate-contests.yaml`, `${c.slug}: seats required`);
    }
  }
  if (contestSlugs.size !== 8) {
    fail(`${election}/senate-contests.yaml`, `expected 8 contests, got ${contestSlugs.size}`);
  }

  if (meta.senate_seats && senateMembers.length !== meta.senate_seats) {
    fail(`${election}/senate-members.yaml`, `expected ${meta.senate_seats} senators, got ${senateMembers.length}`);
  }
  const perState = {};
  for (const m of senateMembers) {
    if (!m.name) fail(`${election}/senate-members.yaml`, "senator missing name");
    if (!partySlugs.has(m.party)) fail(`${election}/senate-members.yaml`, `${m.name}: unknown party '${m.party}'`);
    if (!STATES.has(m.state)) fail(`${election}/senate-members.yaml`, `${m.name}: bad state '${m.state}'`);
    if (!contestSlugs.has(m.state)) fail(`${election}/senate-members.yaml`, `${m.name}: no contest for state '${m.state}'`);
    if (m.term_status && !TERM.has(m.term_status)) {
      fail(`${election}/senate-members.yaml`, `${m.name}: bad term_status '${m.term_status}'`);
    }
    perState[m.state] = (perState[m.state] ?? 0) + 1;
  }
  for (const c of senateContests) {
    const n = perState[c.slug] ?? 0;
    if (n !== c.seats) {
      fail(`${election}/senate-members.yaml`, `${c.slug}: ${n} members, expected ${c.seats}`);
    }
  }

  console.log(
    `${election}: federal · ${divisions.length} divisions, ${houseMembers.length} MPs, ${senateMembers.length} senators, ${parties.length} parties`
  );
}

function validateStateFoundation(election, dir, load) {
  const meta = load("election.yaml").election;
  const parties = load("parties.yaml").parties;
  const districts = load("districts.yaml").districts;
  const assemblyMembers = load("assembly-members.yaml").assembly_members ?? [];
  const councilMembers = load("council-members.yaml").council_members ?? [];
  const assemblySource = load("assembly-members.yaml").source;
  const councilSource = load("council-members.yaml").source;

  if (!meta.id || meta.id !== election) {
    fail(`${election}/election.yaml`, `id must match directory name (${election})`);
  }
  if (meta.kind !== "state-foundation") {
    fail(`${election}/election.yaml`, "kind must be state-foundation");
  }
  if (!meta.public_path?.startsWith("/elections/")) {
    fail(`${election}/election.yaml`, "public_path required");
  }
  if (!isDate(String(meta.election_day))) {
    fail(`${election}/election.yaml`, "election_day invalid");
  }
  checkSource(`${election}/assembly-members.yaml`, "membership assembly", assemblySource);
  checkSource(`${election}/council-members.yaml`, "membership council", councilSource);

  const partySlugs = new Set();
  for (const p of parties) {
    if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) fail(`${election}/parties.yaml`, `bad slug: ${p.slug}`);
    if (partySlugs.has(p.slug)) fail(`${election}/parties.yaml`, `duplicate slug: ${p.slug}`);
    partySlugs.add(p.slug);
    if (!p.name) fail(`${election}/parties.yaml`, `${p.slug}: name required`);
  }

  const districtSlugs = new Set();
  for (const d of districts) {
    if (!d.slug || !/^[a-z0-9-]+$/.test(d.slug)) fail(`${election}/districts.yaml`, `bad slug: ${d.slug}`);
    if (districtSlugs.has(d.slug)) fail(`${election}/districts.yaml`, `duplicate slug: ${d.slug}`);
    districtSlugs.add(d.slug);
    if (!d.name) fail(`${election}/districts.yaml`, `${d.slug}: name required`);
    if (d.incumbent_party && !partySlugs.has(d.incumbent_party)) {
      fail(`${election}/districts.yaml`, `${d.slug}: unknown incumbent_party '${d.incumbent_party}'`);
    }
  }
  if (meta.assembly_seats && districts.length !== meta.assembly_seats) {
    fail(`${election}/districts.yaml`, `expected ${meta.assembly_seats} districts, got ${districts.length}`);
  }

  if (assemblyMembers.length !== districts.length) {
    fail(
      `${election}/assembly-members.yaml`,
      `expected ${districts.length} members, got ${assemblyMembers.length}`
    );
  }
  const seenDist = new Set();
  for (const m of assemblyMembers) {
    if (!m.name) fail(`${election}/assembly-members.yaml`, "member missing name");
    if (!partySlugs.has(m.party)) {
      fail(`${election}/assembly-members.yaml`, `${m.name}: unknown party '${m.party}'`);
    }
    if (!districtSlugs.has(m.district)) {
      fail(`${election}/assembly-members.yaml`, `${m.name}: unknown district '${m.district}'`);
    }
    if (seenDist.has(m.district)) {
      fail(`${election}/assembly-members.yaml`, `duplicate district ${m.district}`);
    }
    seenDist.add(m.district);
  }

  const TERM = new Set(["up", "continuing", "unknown"]);
  if (meta.council_seats && councilMembers.length !== meta.council_seats) {
    fail(
      `${election}/council-members.yaml`,
      `expected ${meta.council_seats} members, got ${councilMembers.length}`
    );
  }
  let upCount = 0;
  for (const m of councilMembers) {
    if (!m.name) fail(`${election}/council-members.yaml`, "member missing name");
    if (!partySlugs.has(m.party)) {
      fail(`${election}/council-members.yaml`, `${m.name}: unknown party '${m.party}'`);
    }
    if (m.term_status && !TERM.has(m.term_status)) {
      fail(`${election}/council-members.yaml`, `${m.name}: bad term_status '${m.term_status}'`);
    }
    if (m.term_status === "up") upCount++;
  }
  if (meta.council_seats_up != null && upCount !== meta.council_seats_up) {
    fail(
      `${election}/council-members.yaml`,
      `expected ${meta.council_seats_up} term_status=up, got ${upCount}`
    );
  }

  // Optional candidacy ledger: same record format and rules as vic2026.
  // Council candidacies/retirements use contest/seat "nsw" (statewide).
  const councilContests = new Set([meta.jurisdiction ?? "nsw"]);
  let retirementCount = 0;
  if (existsSync(join(dir, "retirements.yaml"))) {
    const file = `${election}/retirements.yaml`;
    const retirements = load("retirements.yaml").retirements ?? [];
    const seenRet = new Set();
    for (const r of retirements) {
      retirementCount++;
      if (!r.name) fail(file, "retirement missing name");
      if (!partySlugs.has(r.party)) fail(file, `${r.name}: unknown party '${r.party}'`);
      if (!["MLA", "MLC"].includes(r.role)) fail(file, `${r.name}: role must be MLA|MLC`);
      const validSeats = r.role === "MLC" ? councilContests : districtSlugs;
      if (!validSeats.has(r.seat)) fail(file, `${r.name}: unknown seat '${r.seat}' for role ${r.role}`);
      if (!isDate(String(r.announced))) fail(file, `${r.name}: announced must be YYYY-MM-DD`);
      checkSource(file, r.name, r.source);
      const key = `${r.role}:${r.seat}:${r.name}`;
      if (seenRet.has(key)) fail(file, `duplicate retirement ${key}`);
      seenRet.add(key);
      // A retiring MLA must be the sitting member for that district.
      if (r.role === "MLA") {
        const sitting = assemblyMembers.find((m) => m.district === r.seat);
        if (sitting && sitting.name !== r.name) {
          fail(file, `${r.name}: sitting member for ${r.seat} is ${sitting.name}`);
        }
      }
    }
  }

  let candidateCount = 0;
  const candDir = join(dir, "candidates");
  if (existsSync(candDir)) {
    for (const f of readdirSync(candDir)) {
      if (f.startsWith("_") || !f.endsWith(".yaml")) continue;
      candidateCount++;
      const file = `${election}/candidates/${f}`;
      const c = parse(readFileSync(join(candDir, f), "utf8"))?.candidate;
      if (!c) { fail(file, "missing top-level 'candidate' key"); continue; }
      if (!c.name) fail(file, "name required");
      if (!partySlugs.has(c.party)) fail(file, `unknown party: ${c.party}`);
      if (!["assembly", "council"].includes(c.chamber)) fail(file, "chamber must be assembly|council");
      const contests = c.chamber === "council" ? councilContests : districtSlugs;
      if (!contests.has(c.contest)) fail(file, `unknown ${c.chamber} contest: ${c.contest}`);
      if (!STATUSES.includes(c.status)) fail(file, `invalid status: ${c.status}`);
      if (c.ticket_position != null) {
        if (c.chamber !== "council") fail(file, "ticket_position is only allowed on council records");
        if (!Number.isInteger(c.ticket_position) || c.ticket_position < 1) {
          fail(file, "ticket_position must be a positive integer");
        }
      }
      if (!Array.isArray(c.history) || c.history.length === 0) {
        fail(file, "history must have at least one entry");
      } else {
        for (const h of c.history) {
          if (!STATUSES.includes(h.status)) fail(file, `history: invalid status ${h.status}`);
          if (!isDate(String(h.date))) fail(file, `history ${h.status}: date must be YYYY-MM-DD`);
          checkSource(file, `history ${h.status}`, h.source);
        }
        const last = c.history[c.history.length - 1];
        if (last.status !== c.status) fail(file, `status '${c.status}' != last history entry '${last.status}'`);
      }
      if (!f.startsWith(`${c.contest}--`)) fail(file, `filename must start with '${c.contest}--'`);
    }
  }

  console.log(
    `${election}: state-foundation · ${districts.length} districts, ${assemblyMembers.length} MLAs, ${councilMembers.length} MLCs (${upCount} up), ${parties.length} parties, ${candidateCount} candidates, ${retirementCount} retirements`
  );
}

for (const election of readdirSync(DATA_DIR)) {
  const dir = join(DATA_DIR, election);
  if (!statSync(dir).isDirectory()) continue;
  // _state-polls / _poll-extras are feed data, validated separately below.
  if (election.startsWith("_")) continue;

  const load = (name) => parse(readFileSync(join(dir, name), "utf8"));
  const meta = load("election.yaml").election;

  if (meta.kind === "federal") {
    validateFederal(election, dir, load);
    const federalPolls = validatePolls(election, dir);
    const parties = load("parties.yaml").parties;
    const partySlugs = new Set(parties.map((p) => p.slug));
    const { issueCount, policyCount } = validateIssuesPolicies(election, dir, load, partySlugs);
    console.log(
      `${election}: ${federalPolls} poll(s), ${issueCount} issues, ${policyCount} policies`
    );
    continue;
  }

  if (meta.kind === "state-foundation") {
    validateStateFoundation(election, dir, load);
    for (const d of meta.dates ?? []) {
      checkSource(`${election}/election.yaml`, `date ${d.date}`, d.source);
    }
    const pollCount = validatePolls(election, dir);
    const parties = load("parties.yaml").parties;
    const partySlugs = new Set(parties.map((p) => p.slug));
    const { issueCount, policyCount } = validateIssuesPolicies(election, dir, load, partySlugs);
    console.log(
      `${election}: ${pollCount} poll(s), ${issueCount} issues, ${policyCount} policies`
    );
    continue;
  }

  const districts = load("districts.yaml").districts;
  const regions = load("regions.yaml").regions;
  const parties = load("parties.yaml").parties;

  // election.yaml
  if (!isDate(String(meta.election_day))) fail(`${election}/election.yaml`, "election_day invalid");
  for (const d of meta.dates ?? []) checkSource(`${election}/election.yaml`, `date ${d.date}`, d.source);

  // uniqueness of slugs
  for (const [label, list] of [["district", districts], ["region", regions], ["party", parties]]) {
    const seen = new Set();
    for (const item of list) {
      if (!item.slug || !/^[a-z0-9-]+$/.test(item.slug)) fail(`${election}/${label}s.yaml`, `bad slug: ${item.slug}`);
      if (seen.has(item.slug)) fail(`${election}/${label}s.yaml`, `duplicate slug: ${item.slug}`);
      seen.add(item.slug);
      if (!item.name) fail(`${election}/${label}s.yaml`, `${item.slug}: name required`);
    }
  }

  const districtSlugs = new Set(districts.map((d) => d.slug));
  const regionSlugs = new Set(regions.map((r) => r.slug));
  const partySlugs = new Set(parties.map((p) => p.slug));

  for (const d of districts) {
    if (d.incumbent_party && !partySlugs.has(d.incumbent_party)) {
      fail(`${election}/districts.yaml`, `${d.slug}: unknown incumbent_party '${d.incumbent_party}'`);
    }
    if (d.region && !regionSlugs.has(d.region)) {
      fail(`${election}/districts.yaml`, `${d.slug}: unknown region '${d.region}'`);
    }
  }

  // retirements (optional file)
  try {
    const retirements = load("retirements.yaml").retirements ?? [];
    for (const r of retirements) {
      const file = `${election}/retirements.yaml`;
      if (!r.name) fail(file, "retirement missing name");
      if (!partySlugs.has(r.party)) fail(file, `${r.name}: unknown party '${r.party}'`);
      if (!["MLA", "MLC"].includes(r.role)) fail(file, `${r.name}: role must be MLA|MLC`);
      const validSeats = r.role === "MLC" ? regionSlugs : districtSlugs;
      if (!validSeats.has(r.seat)) fail(file, `${r.name}: unknown seat '${r.seat}' for role ${r.role}`);
      if (!isDate(String(r.announced))) fail(file, `${r.name}: announced must be YYYY-MM-DD`);
      checkSource(file, r.name, r.source);
    }
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }

  // council members (optional file) — who currently holds each upper-house seat
  try {
    const members = load("council-members.yaml").council_members ?? [];
    const file = `${election}/council-members.yaml`;
    const perRegion = {};
    for (const m of members) {
      if (!m.name) fail(file, "council member missing name");
      if (!partySlugs.has(m.party)) fail(file, `${m.name}: unknown party '${m.party}'`);
      if (!regionSlugs.has(m.region)) fail(file, `${m.name}: unknown region '${m.region}'`);
      checkSource(file, m.name, m.source);
      perRegion[m.region] = (perRegion[m.region] ?? 0) + 1;
    }
    // Each Victorian Legislative Council region returns exactly five members.
    // A miscount means a member was dropped or duplicated during entry.
    for (const r of regions) {
      const n = perRegion[r.slug] ?? 0;
      if (members.length && n !== r.seats) {
        fail(file, `${r.slug}: ${n} members recorded, expected ${r.seats}`);
      }
    }
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }

  // candidates
  const candDir = join(dir, "candidates");
  let count = 0;
  for (const f of readdirSync(candDir)) {
    if (f.startsWith("_") || !f.endsWith(".yaml")) continue;
    count++;
    const file = `${election}/candidates/${f}`;
    const c = parse(readFileSync(join(candDir, f), "utf8"))?.candidate;
    if (!c) { fail(file, "missing top-level 'candidate' key"); continue; }

    if (!c.name) fail(file, "name required");
    if (!partySlugs.has(c.party)) fail(file, `unknown party: ${c.party}`);
    if (!["assembly", "council"].includes(c.chamber)) fail(file, `chamber must be assembly|council`);
    const contests = c.chamber === "council" ? regionSlugs : districtSlugs;
    if (!contests.has(c.contest)) fail(file, `unknown ${c.chamber} contest: ${c.contest}`);
    if (!STATUSES.includes(c.status)) fail(file, `invalid status: ${c.status}`);

    if (!Array.isArray(c.history) || c.history.length === 0) {
      fail(file, "history must have at least one entry");
    } else {
      for (const h of c.history) {
        if (!STATUSES.includes(h.status)) fail(file, `history: invalid status ${h.status}`);
        if (!isDate(String(h.date))) fail(file, `history ${h.status}: date must be YYYY-MM-DD`);
        checkSource(file, `history ${h.status}`, h.source);
      }
      const last = c.history[c.history.length - 1];
      if (last.status !== c.status) fail(file, `status '${c.status}' != last history entry '${last.status}'`);
    }

    // filename convention: <contest>--<name-slug>.yaml
    if (!f.startsWith(`${c.contest}--`)) fail(file, `filename must start with '${c.contest}--'`);
  }

  // polls (optional directory) — see docs/poll-methodology.md
  const pollCount = validatePolls(election, dir);

  // Historical 2022 Assembly results (optional file; required to cover every
  // district when present). Not a 2026 forecast.
  const resultCount = validateDistrictResults2022(election, dir, districtSlugs);

  // campaign events (optional file) — neutral, sourced event records
  if (existsSync(join(dir, "campaign-events.yaml"))) {
    const evFile = `${election}/campaign-events.yaml`;
    const seen = new Set();
    for (const ev of load("campaign-events.yaml").events ?? []) {
      if (!ev.id || seen.has(ev.id)) fail(evFile, `event id missing or duplicate: ${ev.id}`);
      seen.add(ev.id);
      if (!isDate(ev.date)) fail(evFile, `${ev.id}: date must be YYYY-MM-DD`);
      if (!ev.title || !ev.summary) fail(evFile, `${ev.id}: title and summary required`);
      if (ev.href && !String(ev.href).startsWith("/")) fail(evFile, `${ev.id}: href must be a site path`);
      if (!Array.isArray(ev.sources) || ev.sources.length === 0) fail(evFile, `${ev.id}: at least one source required`);
      (ev.sources ?? []).forEach((s, i) => checkSource(evFile, `${ev.id} source ${i + 1}`, s));
    }
  }

  const { issueCount, policyCount } = validateIssuesPolicies(election, dir, load, partySlugs);

  console.log(
    `${election}: ${districts.length} districts, ${regions.length} regions, ${parties.length} parties, ${count} candidates, ${pollCount} polls, ${resultCount} district-results-2022, ${issueCount} issues, ${policyCount} policies`
  );
}

// State poll ledgers without a full election ledger (feed only).
const STATE_POLLS = join(DATA_DIR, "_state-polls");
if (existsSync(STATE_POLLS)) {
  for (const j of readdirSync(STATE_POLLS)) {
    const dir = join(STATE_POLLS, j);
    if (!statSync(dir).isDirectory()) continue;
    console.log(`_state-polls/${j}: ${validatePolls(`_state-polls/${j}`, dir)} poll(s)`);
  }
}

// Published voter-group breakdowns and pollster upper-house projections.
const EXTRAS = join(DATA_DIR, "_poll-extras");
if (existsSync(EXTRAS)) {
  const vgFile = "_poll-extras/voter-groups.yaml";
  const vg = parse(readFileSync(join(EXTRAS, "voter-groups.yaml"), "utf8"));
  const DIMS = new Set(["state", "age", "gender", "housing"]);
  for (const t of vg.tables ?? []) {
    if (!t.id || !Array.isArray(t.parties) || !t.groups) fail(vgFile, `table ${t.id}: id, parties, groups required`);
    checkSource(vgFile, `table ${t.id}`, t.source);
    for (const [dim, rows] of Object.entries(t.groups ?? {})) {
      if (!DIMS.has(dim)) fail(vgFile, `table ${t.id}: unknown dimension ${dim}`);
      for (const row of rows) {
        if (!row.label) fail(vgFile, `table ${t.id}: row label required`);
        const vals = t.parties.map((k) => row[k]);
        if (vals.some((v) => v !== null && (typeof v !== "number" || v < 0 || v > 100))) {
          fail(vgFile, `table ${t.id} ${row.label}: values must be 0–100 or null`);
        }
        if (vals.every((v) => typeof v === "number")) {
          const sum = vals.reduce((a, b) => a + b, 0);
          if (Math.abs(sum - 100) > 1.5) fail(vgFile, `table ${t.id} ${row.label}: sums to ${sum}`);
        }
      }
    }
  }
  const uhFile = "_poll-extras/upper-house-projections.yaml";
  const uh = parse(readFileSync(join(EXTRAS, "upper-house-projections.yaml"), "utf8"));
  for (const p of uh.projections ?? []) {
    checkSource(uhFile, `projection ${p.id}`, p.source);
    const total = (p.seats ?? []).reduce((a, s) => a + s.seats, 0);
    if (total !== p.seats_total) fail(uhFile, `projection ${p.id}: seats sum ${total} != ${p.seats_total}`);
  }
  console.log(`_poll-extras: ${(vg.tables ?? []).length} voter-group tables, ${(uh.projections ?? []).length} upper-house projections`);
}


// Removed sources: status: removed plus removed_on, original url kept.
// Applies to any source or candidate link object in data/**/*.yaml.
function checkRemovedMarkers() {
  const walkDir = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name.startsWith(".") || name.startsWith("_")) continue;
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walkDir(p);
      else if (name.endsWith(".yaml") || name.endsWith(".yml")) {
        const rel = p.slice(DATA_DIR.length - "data/".length);
        let doc;
        try { doc = parse(readFileSync(p, "utf8")); } catch { continue; }
        visit(rel, doc, "");
      }
    }
  };
  const visit = (file, node, ctx) => {
    if (node == null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((item, i) => visit(file, item, `${ctx}[${i}]`));
      return;
    }
    const hasUrl = typeof node.url === "string";
    if (node.status === "removed") {
      if (!hasUrl) fail(file, `${ctx || "root"}: status 'removed' is only allowed on an object with a url`);
      const d = node.removed_on instanceof Date ? node.removed_on.toISOString().slice(0, 10) : node.removed_on;
      if (!isDate(d)) fail(file, `${ctx || "root"}: removed_on must be YYYY-MM-DD when status is 'removed'`);
      if (node.archive_url) fail(file, `${ctx || "root"}: a removed source must not also have archive_url`);
    } else if (node.removed_on != null && hasUrl) {
      fail(file, `${ctx || "root"}: removed_on requires status: removed`);
    }
    for (const [k, v] of Object.entries(node)) visit(file, v, ctx ? `${ctx}.${k}` : k);
  };
  walkDir(DATA_DIR);
}

checkRemovedMarkers();

if (errors) { console.error(`\n${errors} error(s)`); process.exit(1); }
console.log("OK: all data valid");
