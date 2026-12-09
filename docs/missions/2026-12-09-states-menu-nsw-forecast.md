# Mission: States menu and NSW 2027 forecast

Version 1.1.0, 09/12/2026 16:10 AEDT (Melbourne)

- Repo: coldix/elections, branch `nsw-states-menu-forecast` (from main at d2aad9a, after PR #95)
- AI: Claude (Opus 5.5)
- Started: 09/12/2026 14:54 AEDT

## Decisions (confirmed by Colin before building)

- NSW forecast lives at `/forecast/nsw-2027`. Victoria keeps every current
  forecast URL (`/forecast`, `/forecast/council`, `/forecast/methodology`),
  marked as the final forecast before 28 November 2026. No redirects.
- Full seat model for NSW, which needed 2023 results for all 93 districts.

## Progress

- [x] 2023 NSW district results in `data/nsw2027/district-results-2023.yaml`
      (first preferences grouped by party, final two-candidate counts, and a
      Labor v Coalition count where published). Transcribed from the
      NSWEC-cited results page. Checks: formal votes sum to 4,701,930 (NSWEC
      total); winners give Labor 45, Liberal 25, Nationals 11, independents 9,
      Greens 3; rebuilt statewide primaries match the published figures.
- [x] Model: Victorian behaviour unchanged (output checked byte for byte).
      NSW setting adds one rule: seats where an independent and Labor were the
      final two in 2023 (Kiama, Lake Macquarie, Sydney) start from that count.
- [x] `/forecast/nsw-2027`: seat model, sliders, sources table for every NSW
      poll in the ledger, 2023 result sources, structured data. Early
      "waiting on polls" state when the average is not usable.
- [x] Victorian forecast pages: archive note, titles and descriptions updated.
- [x] Top menu: "States" drop-down (details/summary, keyboard and no-JS safe),
      NSW 2027 first and marked Next, Victoria 2026 archived, calendar link.
      Mobile menu lists the states directly. Forecast link goes to NSW.
- [x] llms.txt and llms-full.txt describe the Forecast section.
- [x] Tests: `tests/states-menu.test.mjs`, `tests/nsw-forecast.test.mjs`.
- [x] `npm test` 104 pass; `npm run build` passes (504 pages); browser check
      of menu (mouse, keyboard, Escape, no JavaScript, mobile) and both
      forecast pages.
- [x] PR #96 opened, not merged or deployed.
- Finished: 09/12/2026 15:55 AEDT

## Notes for Colin

- One Nation start of 5% where it did not stand in 2023 is the same editor
  assumption as Victoria. With it, implied statewide One Nation is 27.8%
  against a 24% poll average. The slider lets readers change it.
- By-elections since 2023 (Epping, Pittwater, Hornsby, Kiama) are not in the
  baseline; the page says so.
- Resolve November 2026 figures come from the ledger. The SMH page is blocked
  to this session, so they were not re-checked here. DemosAU November was
  re-checked against its published page.
- Site-wide title suffix and footer still contain em dashes (shared layout).


## One Nation start recalibrated (Number One, 09/12/2026)

Colin asked for the One Nation default to be fixed, then merge.

- Before: NSW used the Victorian editor-set start of 5% in districts where One
  Nation did not stand in 2023. The model then implied 27.8% statewide for One
  Nation, against a poll average of 24%.
- After: a new function, `calibrateOnpBaseline` in `scripts/lib/forecast.mjs`,
  finds the starting share that makes the model's implied statewide One Nation
  vote match the poll average. With the current average it is 0.3%, and the
  implied statewide figure is 24.0% against the 24% poll average. It is worked
  out at build time from the model itself, so it follows the poll average if
  that changes.
- Central scenario, seats each party leads (in doubt shown apart):
  before, Labor 39, Coalition 29, Greens 2, One Nation 0, independents 9, with
  14 in doubt. After, Labor 39, Coalition 27, Greens 2, One Nation 0,
  independents 10, with 15 in doubt.
- The reader slider stays. On the NSW page its step is 0.1 so 0.3% is a step
  and Reset returns to it. The browser script now compares against the NSW
  defaults, which are passed in the page data.
- Victoria is unchanged: its default is still 5%, and its slider step is 0.5.
  The built Victorian forecast pages differ from before only in the build stamp.
- Page copy on /forecast/nsw-2027 now says the start is set so the model's
  statewide One Nation vote matches the poll average. llms.txt, llms-full.txt
  and the methodology page did not mention the 5% figure.
- Test added in `tests/nsw-forecast.test.mjs`: the implied statewide One
  Nation vote at the NSW default is within 0.5 points of the poll average.
  `npm test`: 105 pass, 0 fail. `npm run build`: passes.
