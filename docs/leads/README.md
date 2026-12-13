# Lead digests (discovery only)

Use the scanner instead of re-scraping the web in chat every session.

```bash
npm run scan:leads          # fetch + diff (incremental)
npm run scan:leads:report   # re-print last digest, no network
npm run scan:leads:full     # force re-parse all sources
```

Output (gitignored):

- `.cache/scan/leads-latest.md`
- `.cache/scan/leads-latest.json`
- `.cache/scan/state.json` — content hashes + seen lead fingerprints

Sources: `data/vic2026/watch-sources.yaml`.

**Never** treat the digest as authority. Encode YAML only after opening a primary source and applying [methodology.md](../methodology.md). See [ops.md](../ops.md#lead-scan-efficient-discovery).

## Rejected leads

Leads investigated and deliberately **not** encoded. Recorded so the same lead
is not re-triaged from scratch every scan. The scanner has no memory of a
human decision — its `state.json` only suppresses a fingerprint it has already
printed, and that cache is gitignored.

| Lead | Checked | Why not encoded |
|---|---|---|
| Catherine D'Arcy — Greens, Dandenong | 2026-08-23 (superseded 2026-09-14) | Held Aug 2026: Wikipedia cited a Star Journal rally piece that did not name her, and the Greens list had no Dandenong candidate. **Encoded 2026-09-14** after Victorian Greens published a person page (`greens.org.au/vic/person/catherine-darcy`) and listed her on the candidates index. |
| Rufo Paredes — One Nation, Laverton | 2026-09-14 (encoded 2026-10-05) | Held Sep 2026 pending a party primary (tip via GitHub #36). **Encoded 2026-10-05** after One Nation Victoria listed him on its candidates index and published a profile page (`vic.onenation.org.au/rufo-paredes`). |
| Ghada Noune — Liberal, Laverton | 2026-09-14 (encoded) | Previously awaiting Liberal primary; encoded 2026-09-14 from Wyndham TV (22 Aug 2026) reporting Liberals' Wyndham line-up includes Noune for Laverton. Party team URL cited on Wikipedia but browser-unsupported when opened. |
| Insightfully / MCA NSW uranium + VI (Aug 2026) | 2026-09-22 (encoded out of average) | MCA-commissioned Insightfully (5–12 Aug 2026, n=1000). VI encoded under `data/nsw2027/polls/insightfully-2026-08-mca.yaml` with `eligible_for_average: false` (advocacy). MCA release is issues-led; VI topline from One News write-up of the MCA pack. Uranium awareness/support figures not encoded as VI. |

A rejected lead is not a statement that the claim is false — only that nothing
found so far supports it. Encode it the moment a real source appears.
| Age Resolve Vic statewide VI (Sep 2026) | 2026-09-14 (encoded 2026-09-28) | Previously held incomplete on 14 Sep (Age masthead lacked Greens/Others/n). Encoded 28 Sep from Age (ALP/L-NP/ONP) plus Nine/AAP and One News for Greens/n/fieldwork (`resolve-2026-09-age.yaml`). |
| ABC Vic 2026 candidate guide — independents and minor parties | 2026-10-05 | ABC's A–Z guide (secondary) lists independents including Ali Cupper (Mildura), Dom Bonanno (Macedon), Ian Cook (Mulgrave), Lou Costa (Shepparton), Georgie Dragwidge (Albert Park), Hitendra Joshi (Ashwood), Michelle Kennedy (Ivanhoe), Maria Kerr and Ashleigh Vandenberg (Sydenham), Steve Manning (Ovens Valley), Jess Marsh (Footscray), Greg Rublee (Bulleen), David Vanderwolf (Croydon), Liz Wright (Bendigo East) and Christina Zigouras (Malvern). Held until each candidate's own announcement or the VEC nomination list (after 13 Nov) is opened. **2026-10-19:** Jess Marsh (Footscray) and Christina Zigouras (Malvern) encoded as `announced` from their own campaign sites; the rest remain held. |
| Ava Adams — independent, Essendon | 2026-10-19 (encoded 2026-10-26) | Held Oct 19: only a post on her own LinkedIn account. **Encoded 2026-10-26** as `announced` from her authorised campaign site (`avaforessendon.com.au`), which states her independent candidacy for Essendon. |
| AJP Broadmeadows / Preston reshuffle | 2026-10-19 | AJP candidates page now lists Rachel Unicomb for Broadmeadows (ledger: Preston) and Peita Collard for Preston; Candace Feild (ledger: Broadmeadows) no longer listed. No party statement explaining the change, so ledger records left unchanged pending a source or VEC nominations. |
| Jim Penman — Libertarian, Northcote | 2026-10-26 | Not listed on the Libertarians Victoria Election 2026 page (`vic.libertarians.org.au/election26`), which lists 18 other candidates encoded this run. No withdrawal report found; ledger record left `announced` pending a source or VEC nominations. |
| Andrew Forehan — One Nation, Pascoe Vale | 2026-11-06 | No longer on the One Nation Victoria candidates list (`vic.onenation.org.au/candidates`), which now shows no Pascoe Vale candidate; no candidate page found. No withdrawal statement or report found, so the ledger record is left `endorsed` pending a source or the VEC nominations list. |
| Bentleigh Greens — VEC interim nominations | 2026-11-06 | VEC interim nominations spreadsheet (as at 5 Nov 2026 12:19 pm) lists a different Greens nominee for Bentleigh than the ledger's Karli McRostie, while the Greens candidates page still lists McRostie. Held until nominations close (9 Nov) and the VEC publishes the final list. |
| John Margelis — Liberal, Brunswick | 2026-11-07 (encoded) | Encoded as `endorsed` from Liberal Victoria team page (`vicliberal.org.au/team/john-margelis`), opened via headless Chrome (SPA). |
| Bianca Wilke — One Nation, Gippsland South | 2026-11-07 | Stale Wikipedia fingerprint (old spelling/URL `bianca-wilke`). Already encoded as Bianca **Wilkie** in `gippsland-south--wilke-bianca.yaml` with name correction dated 2026-11-06. |
| Angel Dolejsí — Greens, Caulfield | 2026-11-08 | Scanner fingerprint `angel-dolejsi` already encoded as `caulfield--dolejs-angel.yaml` (name uses háček). |
| Leah Van Koulen / Jessie Weatherly / Gavin Trewalla / Wayne Hutchins | 2026-11-08 | Stale Wikipedia spelling fingerprints; already encoded as Van Keulen, Weatherley, Trewella, Hutchinson. |
| Bentleigh Greens — VEC interim nominations | 2026-11-08 (still held) | VEC interim spreadsheet (as at 7 Nov 2026 3:01 pm) lists Claire Proctor as Australian Greens Victoria for Bentleigh; greens.org.au still lists Karli McRostie and has no Claire Proctor person page (404). Held until nominations close (12 noon 9 Nov) and the final VEC list. |
| VEC interim nominations gap (Family First, independents, upper-house tickets, etc.) | 2026-11-08 | Spreadsheet lists 963 nominees; ledger matched ~563. High-priority West Party and LCV Assembly gaps encoded this run. Remainder (large Family First slate, many Independents, council tickets) deferred for systematic encode after nominations close — do not invent. |
| Carmen Jackson, Matthew Jeffrey — independents, The Entrance (NSW 2027) | 2026-11-28 | Wikipedia cites only the NSWEC registers of candidates. A funding/candidate register entry is a lead, not an announcement; held until they announce publicly, media report it, or nominations are published. |
| Sally Edwards — Libertarian, Barwon (NSW 2027) | 2026-11-28 | Wikipedia cites the Libertarian Party NSW candidate directory, but `lpnsw.org.au/state_candidates` (rendered 28 Nov 2026) lists no Sally Edwards and no Barwon candidate. Held. |
| Bailey Mason — AJP, Manly (NSW 2027) | 2026-11-28 (encoded 2026-11-30) | AJP NSW published 15 Assembly candidate pages (encoded 28 Nov 2026); no page for Mason (`/bailey_mason` 404). Ledger record left `announced` from the Manly Observer report. **2026-11-30:** upgraded to `endorsed` from the new AJP page `/bailey_mason_2027`. |
| Sean Van Der Heide — Labor, Coffs Harbour (NSW 2027) | 2026-11-30 (still held) | Wikipedia still lists him with "citation needed"; no NSW Labor candidate page (not on `nswlabor.org.au/state_mps`) and no media report found. Held. |
| Nathan Thomson — Libertarian, Manly; Sarah Gillis — Lane Cove (NSW 2027) | 2026-11-30 | Wikipedia-only. Thomson is not on the rendered Libertarian Party NSW candidates page (`lpnsw.org.au/state_candidates`); Gillis has no citation or party listed. Held. |
| Sean Van Der Heide — Labor, Coffs Harbour (NSW 2027) | 2026-12-07 (still held) | Not on the NSW Labor candidates list (`nswlabor.org.au/state_mps`, checked 7 Dec 2026) and no media report found. Held. |
| Arlo Valmai — Socialist Alliance, Legislative Council (NSW 2027) | 2026-12-07 | No longer listed on the Socialist Alliance NSW 2027 campaign page (which now adds Paula Sanchez, Troy Tutaki, Oscar Nellist and Harry Fairless). No withdrawal statement found, so the ledger record is left `endorsed` pending a source or the NSWEC nominations list. |
| Cronulla Liberal preselection field (NSW 2027) | 2026-12-07 | The Leader (4 Dec 2026) names David Coleman, Meredith Laverty, Glenn Gorick and Allira Wade as preselection nominees; ballot 17 Dec 2026. Nominees are not candidates; encode the winner once reported. |
| Scott Farlow — Liberal, Legislative Council (NSW 2027) | 2026-12-07 | SMH (5 Dec 2026) says he faces his own preselection "next week". Held until the result is reported. |
| Vic Liberal firearms cell | 2026-12-07 | SSAA Victoria says the Coalition's AusCheck amendments are "now policy", but no Liberal party page or Liberal-attributed primary was opened. Cell left empty. |
| Sean Van Der Heide — Labor, Coffs Harbour (NSW 2027) | 2026-12-14 (still held) | Not on the NSW Labor state team page (`nswlabor.org.au/state_mps`, checked 14 Dec 2026) and no media report found. Held. |
| Michael Pilbrow — Labor, Goulburn (NSW 2027) | 2026-12-14 | Only source found is a Wisevoter aggregator item (11 Dec 2026) saying Chris Minns announced him at Moss Vale. Not on the NSW Labor state team page and no Goulburn Post or other named-outlet report opened. Held until the party page or a named outlet confirms. |
| Sal El-Kheir — independent, Granville (NSW 2027) | 2026-12-14 | Only a passing "announced candidates" mention in a Desi Australia round-up (5 Nov 2026); no statement by him or named-outlet report. Held. |
| Andy Wood — Shooters, Fishers and Farmers, Goulburn (NSW 2027) | 2026-12-14 | Named in an ABC Illawarra Facebook candidate round-up; the post could not be opened (fetch timed out) and no SFF page found. Held. |
| Laith Alchinno (Liberal, Cabramatta); Joshua Kirsh (Legislative Council) (NSW 2027) | 2026-12-14 | Wikipedia-only (Alchinno has no citation; Kirsh cites The Australian, fetch got a 403). Held. |
| NSWEC register-only names (Kapoor, Phaserian-Dusk, Gifford, El-Haj, McCool, Khalil, Downes, Wright, Booth, Lipson, Iravani, Phelps, Rowley, McMillan, Jackson, Jeffrey; LC Fischer, Wolfson, Martin, Schmulow) | 2026-12-14 | Wikipedia cites only the NSWEC registers of candidates. Register entries are leads, not announcements (Colin's decision, 18 Nov 2026). Held. |
| Jacqui Scruby — sitting independent, Pittwater (NSW 2027) | 2026-12-14 | Wikipedia cites only the NSWEC register. No public re-contest statement opened. Held. |
| Vic 2026 declared districts — elected/defeated (8 districts) | 2026-12-14 | VEC district results pages and declaration schedule (checked 14 Dec 2026) confirm declared winners: Warrandyte (Nicole Werner, 9 Dec), Sandringham (Brad Rowswell), Brighton (James Newbury), Bulleen (Matthew Guy), Malvern (Amelia Hamer), Kew (Jess Wilson), Caulfield (David Southwick) (all 10 Dec), Mornington (Chris Crewther, 11 Dec), all Liberal. Not encoded: `tests/vec-final-nominations.test.mjs` requires every VEC nominee to stay `nominated`, so `elected`/`defeated` needs a test change first. |
| Peter Primrose — Labor MLC (NSW 2027) | 2026-12-14 | Retiring; valedictory speech 19 Nov 2026 (Hawkesbury Gazette, 20 Nov 2026). Not encoded: `tests/nsw-candidates.test.mjs` requires every NSW retirement to match a sitting MLA by district, so an MLC retirement needs a test change first. |
| Vic 2026 scanner leads (14 Dec 2026) | 2026-12-14 | All 22 named Vic leads were stale spelling/URL fingerprints of candidacies already in the ledger (e.g. Ollie/Oliver Young, Silver Rose Watts, Oscar Lopez Rios). No new Vic candidates. |
