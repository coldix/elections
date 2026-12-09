# Mission: home page leads with NSW 2027, with a live countdown

Version 1.2.0, 09/12/2026 11:24 AEDT (Melbourne)

- Repo: coldix/elections
- Branch: `nsw-2027-home-countdown` (from main at fa7f3eb)
- AI: Claude (Opus 5.5)
- Started: 09/12/2026 10:45 AEDT

## Goal

The home page leads with the next election, the NSW state election, with a
countdown to when polls open. Victoria 2026 moves off the front page but stays
fully reachable as an archived election.

## Date check (done before building)

The brief said Saturday 27 March 2027. The NSW Electoral Commission lists
polling day as **Saturday 13 March 2027, 8 am to 6 pm**. The NSW Government
moved it forward two weeks because 27 March is Easter Saturday. The repo data
(`data/nsw2027/election.yaml`, `data/election-calendar.yaml`) already says
13 March. Colin confirmed 13 March on 09/12/2026.

Source: https://elections.nsw.gov.au/elections/state-elections/2027-nsw-state-election

## Plan and progress

- [x] Confirm date and poll hours against NSWEC
- [x] Countdown logic in `site/src/lib/countdown.mjs` (time zone aware, three phases)
- [x] Tests in `tests/countdown.test.mjs` (before, open, closed, daylight saving)
- [x] Countdown component: days, hours, minutes, seconds; date as text without JavaScript
- [x] Home page: NSW 2027 first, Victoria 2026 as an archived link block
- [x] AI visibility: title, meta description, JSON-LD, llms.txt, llms-full.txt
- [x] Tests and build pass
- [x] PR #94 opened (label `agent:claude`), not merged or deployed
- Finished: 09/12/2026 11:07 AEDT

## Notes

- Victorian URLs are untouched. No redirects change.
- The "Same family" block (about page) and the OZE footer are untouched.

## Checks run

- `npm test`: 89 passed, 0 failed (10 new countdown tests)
- `npm run build`: passed, 504 pages
- Browser check (Playwright, clock faked): before polls open shows the
  numbers; 9:30 am on polling day shows "Polls open now"; 6:05 pm shows
  "Polls closed, counting under way"; JavaScript off shows "Polling day" and
  the date and hours as text. Desktop and mobile widths look right.

## Left for Colin

- The site-wide `<title>` suffix (" — Australian Election Tracker") in the
  Base layout uses an em dash. It touches every page, so it is not changed here.

## Pre-merge fixes (Number One, 09/12/2026)

Colin asked Number One to fix the two review points and merge.

- **Victoria 2026 concluded state.** The countdown component and logic now take a
  `concluded` option. The archived Victoria 2026 page sets it, so the card shows
  "Election held Saturday 28 November 2026" (the date comes from
  `data/vic2026/election.yaml`) with a link to the VEC 2026 state election results
  (https://www.vec.vic.gov.au/results/2026-results). This site has no Victoria 2026
  results page of its own. The concluded card has no clock numbers and no browser
  timer, so it reads the same with or without JavaScript. The NSW countdown on the
  home page is unchanged. Two tests cover the concluded state.
- **Home page survey cards.** An NSW 2027 State Election Survey now exists at
  https://survey.oze.au/s/nsw-2027, so the home page issues card now asks
  "What matters most to you ahead of the NSW 2027 election?" and links to it.
  The Victorian monthly poll and the Victoria 2026 issues survey closed on
  28 November 2026, so the home page monthly card is now labelled as the poll
  archive. `SurveyInvite` is only used on the home page. The survey cards on the
  Victoria and federal pages are unchanged.

## Follow-up, 09/12/2026 12:35 AEDT: survey links

survey.oze.au already leads with the NSW 2027 survey and archives the Victorian
surveys, so nothing changed there. On this site:

- "Have your say" now leads with the NSW 2027 survey (main button, plus a
  results link). The closed Victorian poll and issues survey share one archive card.
- The "Survey" link in the site menu now goes to the NSW 2027 survey instead of
  the closed monthly poll.
- Contextual Victorian pages keep their own links to the Victorian archives.
