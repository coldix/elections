# Mission: States menu and NSW 2027 forecast

Version 1.0.0, 09/12/2026 15:52 AEDT (Melbourne)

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
