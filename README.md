# Australian Election Tracker

> **Updated** 2026-12-09  
> Live at [electiontracker.au](https://electiontracker.au) · `main` deploys automatically

**[electiontracker.au](https://electiontracker.au)** is an open, sourced and
machine-readable Australian election tracker. The repository records candidate
announcements, endorsements, nominations, withdrawals and disendorsements with
dated public sources, then builds a static public site and open JSON/CSV exports.

The site is structured nationally:

- **National home:** [electiontracker.au](https://electiontracker.au)
- **Upcoming election calendar:** [/elections](https://electiontracker.au/elections)
- **Full candidate tracker:** [Victoria 2026](https://electiontracker.au/elections/vic/2026)
- **Sitting members plus a growing candidates ledger:**
  [NSW 2027](https://electiontracker.au/elections/nsw/2027) (candidates and retirements since 17 Nov 2026)
- **Sitting-member tracker (no candidates yet):**
  [Federal (49th Parliament)](https://electiontracker.au/elections/federal/49)
- **Outline foundations only:** ACT 2028, QLD 2028, NT 2028, WA 2029, SA 2030, Tas

Victoria is the first full candidacy ledger (`data/vic2026/`). NSW now has a
sourced candidates and retirements ledger in the same format. Federal publishes
structure and sitting members first; candidates are added when sourced.
Other jurisdictions keep permanent outline URLs that expand in place later.

## What is live

### Victoria 2026 (full tracker)

```text
/elections/vic/2026
/elections/vic/2026/assembly
/elections/vic/2026/council
/elections/vic/2026/districts/:slug
/elections/vic/2026/regions/:slug
/elections/vic/2026/parties/:slug
/elections/vic/2026/polls
/elections/vic/2026/policies
/elections/vic/2026/data
```

88 Assembly districts, eight Council regions, progressive sourced candidates,
polls, policy matrix, and 2022 first-preference / 2CP results on each district
page (historical facts, not a 2026 forecast). Open data: `/data/vic2026/`.

### Poll tracker and Forecast (added 28 Oct 2026)

```text
/poll-tracker
/poll-tracker/voter-groups
/forecast
/forecast/methodology
/forecast/council
```

`/poll-tracker` is a dated feed with one entry per poll across the state and
federal ledgers, with changes since each pollster's previous poll, a margin of
error flag, plain "what changed" notes and source links. Upper house
projections are shown only as each pollster's own figures. `/poll-tracker/voter-groups`
shows published breakdowns by state, age, gender and housing.

`/forecast` is our own model, clearly labelled as such and kept apart from the
sourced data. It applies a uniform swing to each party's 2022 VEC district
primaries, with a One Nation, Greens and independents layer, an editor-set One
Nation baseline and interactive assumption sliders (PRs #58 to #61). Every
assumption is written out on `/forecast/methodology`.

Since 3 Nov 2026 every one of the 88 Assembly seats has a rating. Benambra,
Melton, Mildura, Preston, Shepparton and Narracan are marked lower confidence,
each with a note explaining why (PR #77). `/forecast/council` is the Legislative
Council forecast (PR #78): 40 seats across eight regions, built from the VEC
2022 upper house results in `data/vic2026/council-results-2022.yaml` plus the
statewide poll swing, with three scenarios, a check against 2022 and a note on
the abolition of group voting tickets. The model lives in
`scripts/lib/council.mjs`. Like `/forecast`, it is our own labelled model.

Since 6 Nov 2026 `/forecast/council` also has try-your-own exhaust and same-side
sliders, and the Assembly forecast preference label for Coalition-One Nation is
clearer (maths unchanged) (PR #81). The Council page uses a dedicated share image
`images/og-forecast-council.jpg` as its `og:image` (PR #82).

Since 7 Nov 2026 the Victoria 2026 ledger includes John Margelis
(Liberal, Brunswick). Since 8 Nov 2026 a Lighthouse 19 October to
1 November topline correction records ALP 22 and One Nation 23
(News24; Poll Bludger had them swapped), with effective n 887;
West Party nominations for Emma Mendelsohn (Laverton), Philip
Farrelly (Western Metropolitan) and Geoff Vine (Sunbury), plus four
Legalise Cannabis Assembly nominees (Harley Mackenzie in Carrum,
Liam Urquiola in Cranbourne, Jeff Knipe in Frankston and Renee
Thompson in Mordialloc); and the federal ledger adds an 8 November
RedBridge / Accent poll (PR #84, fieldwork 2 to 6 November, n=1005:
ALP 26, Coalition 25, One Nation 28, Greens 13, Other 8).

Since 9 Nov 2026 the Victoria ledger includes a DemosAU / Premier
National poll (fieldwork 30 October to 5 November, n=1562: ALP 18,
Coalition 33, One Nation 21, Greens 17), and the federal ledger adds a
Resolve Strategic poll for the SMH and The Age (2 to 7 November,
n=2250: ALP 28, Coalition 22, One Nation 25, Greens 13). Ten One Nation
Victoria candidate and policy source links were repointed to the
party's new /candidate/ and /policies/ pages (PR #86, links only).

Since 11 Nov 2026 the Victoria 2026 ledger is reconciled against the VEC's
final nominations report (as at 9 November 2026, 7:58 pm AEDT): all 1,037
official nominations across 88 Assembly districts and 8 Council regions are
recorded, 432 missing candidates were added, 594 existing records moved to
nominated and 19 ballot-name or electorate corrections were made, with earlier
history kept. Fourteen unmatched older records were left unchanged rather than
marked withdrawn. Only names, electorates, chambers and party names were taken
from the report, never contact details (PR #89).

### NSW 2027 (sitting members + candidates)

```text
/elections/nsw/2027
/elections/nsw/2027/districts
/elections/nsw/2027/districts/:slug
/elections/nsw/2027/assembly
/elections/nsw/2027/council
/elections/nsw/2027/parties
/elections/nsw/2027/parties/:slug
/elections/nsw/2027/data
/elections/nsw/2027/candidates
```

Data id `nsw2027` (`kind: state-foundation`). 93 Assembly districts and
sitting MLAs/MLCs of the **58th** Parliament; Council term class (`up` /
`continuing`) for the half-Council election. Since 17 Nov 2026 it also
carries a sourced candidates and retirements ledger (`data/nsw2027/candidates/`,
`retirements.yaml`) in the same format as `vic2026`, covering Legislative Assembly
candidacies and Legislative Council tickets (`contest: nsw`, optional sourced
`ticket_position`).
Open data: `/data/nsw2027/`. Membership from Parliament of NSW downloads.

### Federal — 49th Parliament (sitting members + polls + policies)

```text
/elections/federal/49
/elections/federal/49/representatives
/elections/federal/49/senate
/elections/federal/49/parties
/elections/federal/49/polls
/elections/federal/49/parties/matrix
/elections/federal/49/data
```

Data id `federal-49`. Sitting members of the **48th** Parliament; House and
Senate structure; primary-vote polls and policy matrix. Aliases:
`/elections/federal/next` → `/49`. Open data: `/data/federal-49/`.

### Outline foundations only

`data/election-calendar.yaml` holds sourced dates. `data/election-placeholders.yaml`
supplies chamber structure for pages that are not yet sitting-member or
candidate trackers:

```text
/elections/tas/2027/legislative-council
/elections/nt/2028
/elections/act/2028
/elections/qld/2028
/elections/wa/2029
/elections/tas/next
/elections/sa/2030
```

## Core principles

- **Git is the database.** YAML is the source of truth and Git history is the
  audit trail.
- **Every material status needs evidence.** Missing or invalid sources fail CI.
- **Statuses are distinct.** `announced`, `endorsed`, `nominated`, `withdrawn`,
  `disendorsed`, `elected` and `defeated` are not interchangeable.
- **No how-to-vote advice, and forecasts stay labelled.** Polls summarise recent
  public primary-vote polling; policy pages publish sourced positions without
  ratings. The only forecast is the separate, labelled `/forecast` section,
  which is our model and not sourced data.
- **Neutral structure.** The same fields, ordering rules and display treatment
  apply to every party and independent.
- **Open exports.** JSON and CSV under `/data/<election-id>/` (e.g. `vic2026`,
  `nsw2027`, `federal-49`) without an API key.

Full rules: [docs/methodology.md](docs/methodology.md),
[docs/poll-methodology.md](docs/poll-methodology.md) and
[docs/policy-methodology.md](docs/policy-methodology.md).

## Repository layout

```text
data/
  election-calendar.yaml          national election calendar
  election-placeholders.yaml      outline / chamber structure facts
  vic2026/                        full Victorian ledger (candidates, polls, policies, 2022 results)
  nsw2027/                        NSW sitting members, candidates, retirements (state-foundation)
  federal-49/                     federal sitting members, polls, policies

schema/                            JSON Schemas
scripts/
  validate.mjs                     data and source validation
  validate-coalitions.mjs          coalition display checks
  check-repo-hygiene.mjs           orphan docs, broken links and temp-file checks
  export.mjs                       JSON/CSV generation
  rewrite-scoped-routes.mjs        Victoria route scoping and legacy-link guard
  finalize-sitemap.mjs             final sitemap processing
  scan-leads.mjs                   discovery scanner (report only, never writes data)
  lib/                             shared loaders (data, federal, state-foundation, …)
  lib/source-trust.mjs             source trust tiers for discovery leads

tests/                             fixture tests (parsers, polls, 2022 results, nav)

site/
  src/pages/                       national, federal, NSW and outline routes
  src/vicpages/                    reusable Victorian route templates
  src/components/                  site components
  public/_redirects                permanent redirects from old Victoria URLs

docs/                              product, methodology and operations docs
.github/                            issue templates and CI workflows
```

See [docs/repo-layout.md](docs/repo-layout.md) for the annotated map.

## Running locally

Node 22 is used in CI.

```bash
npm install
npm run check:repo       # orphan docs, broken local links and repository debris
npm run validate         # repository hygiene + election-data validation
npm run export           # rebuild JSON and CSV exports
npm run dev              # validate/export, then run Astro locally
npm run build            # complete production build
npm run test             # fixture tests for the discovery parsers
npm run report:coverage  # coverage report only; does not publish
npm run check:sources    # source URL health report only
npm run scan:leads       # discovery digest only; never writes data
```

The production sequence is:

```text
parser tests → repository hygiene → data validation → export → build metadata
→ Astro build → scoped-route check → sitemap finalisation
```

A failure at any stage prevents publication.

## Documentation

Start with [docs/README.md](docs/README.md). Key documents:

| Document | Purpose |
|---|---|
| [docs/scope.md](docs/scope.md) | Product boundaries and success criteria |
| [docs/methodology.md](docs/methodology.md) | Candidate statuses, sourcing and neutrality |
| [docs/poll-methodology.md](docs/poll-methodology.md) | Poll inclusion and weighted average |
| [docs/policy-methodology.md](docs/policy-methodology.md) | Policy comparison rules |
| [docs/ops.md](docs/ops.md) | Editorial and maintenance workflow |
| [docs/deployment.md](docs/deployment.md) | Cloudflare build and deployment |
| [docs/decisions.md](docs/decisions.md) | Architecture decisions |
| [docs/repo-layout.md](docs/repo-layout.md) | Annotated repository structure |
| [docs/nav-tree.md](docs/nav-tree.md) | Public sitemap and what the header/footer show |
| [docs/people-pages-proposal.md](docs/people-pages-proposal.md) | Unapproved future `/people` concept |
| [docs/handover.md](docs/handover.md) | Current operational handover |

The hygiene checker requires every Markdown document to be reachable from this
README through the documentation index. Broken relative links and orphaned docs
fail validation.

## Candidate links and people pages

There are no `/people` pages at present. Candidate cards may link to:

1. an official candidate, campaign, parliamentary or party profile;
2. one principal public political social account; and
3. Wikipedia only when no better official profile is available.

The possible future people layer remains a proposal only. See
[docs/people-pages-proposal.md](docs/people-pages-proposal.md).

## Deployment

Pushing valid changes to `main` triggers the Cloudflare Workers build. The site
is static and assets-only: there is no runtime database or server process.
Permanent redirects preserve the former root-level Victorian URLs.

See [docs/deployment.md](docs/deployment.md) and
[docs/decisions.md](docs/decisions.md) before changing infrastructure.

## Contributing and corrections

Open a GitHub Issue using the candidacy/status template or submit a pull request.
Named-person changes require public evidence and human review. Corrections are
new commits; history is not rewritten.

## Licence

- Code (`scripts/`, `schema/`, `site/`): MIT, see [LICENSE](LICENSE).
- Data (`data/`): CC BY 4.0, see [data/LICENSE](data/LICENSE).

## Current status

The national shell, upcoming-election calendar, future-election foundation
pages and the full Victoria 2026 tracker are live. Header and footer are
election-scoped (Victoria / Federal / Elections / What’s new, plus a section
bar inside each tracker; since 9 Dec 2026 the top menu has a States menu, see below). The poll tracker and the labelled Forecast section
went live on 28 Oct 2026.

Since 9 Dec 2026 the site looks ahead to NSW 2027 (polls open 8 am AEDT on
Saturday 13 March 2027). The home page leads with NSW 2027 and a live
countdown, with Victoria 2026 in its own archived block
([PR #94](https://github.com/coldix/elections/pull/94)). The survey links
point to the open NSW 2027 survey, and the closed Victorian surveys share one
archive card ([PR #95](https://github.com/coldix/elections/pull/95)). The top
menu has a States menu with NSW 2027 first and Victoria 2026 marked archived,
and a NSW 2027 seat model is live at `/forecast/nsw-2027`, built from the
tracker's NSW poll average and the 2023 NSW result for all 93 districts. The
Victorian forecast pages keep their URLs and are marked archived
([PR #96](https://github.com/coldix/elections/pull/96)). Mission notes:
[docs/missions/2026-12-09-nsw-2027-home-countdown.md](docs/missions/2026-12-09-nsw-2027-home-countdown.md)
and [docs/missions/2026-12-09-states-menu-nsw-forecast.md](docs/missions/2026-12-09-states-menu-nsw-forecast.md).

At this checkpoint the Victorian ledger holds **334** candidacies and **18**
statewide polls, and federal-49 holds **19** primary-vote polls. Every
candidacy rests on a primary, secondary or campaign source — none on Wikipedia
alone. Current gaps and next actions are in
[docs/handover.md](docs/handover.md) and [docs/scope.md](docs/scope.md).
