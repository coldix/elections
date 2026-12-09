// Countdown states and time zone handling for the home page clock.
// Version 1.0.0, 09/12/2026 11:25 AEDT (Melbourne)
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pollTimes,
  zonedInstant,
  countdownState,
  PHASE_TEXT,
  clockLabel,
  concludedHeadline,
} from "../site/src/lib/countdown.mjs";
import { loadStateFoundationElection } from "../scripts/lib/state-foundation.mjs";

const NSW = pollTimes("2027-03-13", { timeZone: "Australia/Sydney" });

test("NSW 2027 polls open 8 am AEDT and close 6 pm AEDT on 13 March 2027", () => {
  assert.equal(NSW.openIso, "2027-03-13T08:00:00+11:00");
  assert.equal(NSW.closeIso, "2027-03-13T18:00:00+11:00");
  assert.equal(new Date(NSW.openMs).toISOString(), "2027-03-12T21:00:00.000Z");
  assert.equal(new Date(NSW.closeMs).toISOString(), "2027-03-13T07:00:00.000Z");
  assert.equal(NSW.openZone, "AEDT");
});

test("home page countdown date matches the NSW election data", () => {
  const { election } = loadStateFoundationElection("nsw2027");
  assert.equal(election.election_day, "2027-03-13");
});

test("offset follows daylight saving, not a fixed +11", () => {
  // Daylight saving ends 4 April 2027 at 3 am AEDT in Sydney and Melbourne.
  assert.equal(zonedInstant("2027-04-03", "08:00", "Australia/Sydney").iso, "2027-04-03T08:00:00+11:00");
  assert.equal(zonedInstant("2027-04-05", "08:00", "Australia/Sydney").iso, "2027-04-05T08:00:00+10:00");
  assert.equal(zonedInstant("2027-06-12", "08:00", "Australia/Melbourne").iso, "2027-06-12T08:00:00+10:00");
  // Brisbane has no daylight saving.
  assert.equal(zonedInstant("2027-03-13", "08:00", "Australia/Brisbane").iso, "2027-03-13T08:00:00+10:00");
});

test("before polls open: days, hours, minutes and seconds", () => {
  // 09/12/2026 10:45 AEDT
  const now = Date.parse("2026-12-09T10:45:00+11:00");
  const s = countdownState(now, NSW.openMs, NSW.closeMs);
  assert.equal(s.phase, "before");
  // 9 Dec 10:45 to 13 Mar 08:00 is 93 days, 21 h 15 m.
  assert.deepEqual({ ...s }, { phase: "before", days: 93, hours: 21, minutes: 15, seconds: 0 });
});

test("one second before polls open", () => {
  const s = countdownState(NSW.openMs - 1000, NSW.openMs, NSW.closeMs);
  assert.deepEqual({ ...s }, { phase: "before", days: 0, hours: 0, minutes: 0, seconds: 1 });
});

test("countdown across a daylight saving change counts real elapsed time", () => {
  // Polls at 8 am AEST on 10 April 2027, counted from 8 am AEDT on 3 April:
  // a week of calendar days but one hour longer in real time.
  const later = pollTimes("2027-04-10", { timeZone: "Australia/Sydney" });
  const start = zonedInstant("2027-04-03", "08:00", "Australia/Sydney").ms;
  const s = countdownState(start, later.openMs, later.closeMs);
  assert.deepEqual({ ...s }, { phase: "before", days: 7, hours: 1, minutes: 0, seconds: 0 });
});

test("from 8 am to just before 6 pm: polls open now", () => {
  for (const now of [NSW.openMs, NSW.openMs + 3600000, NSW.closeMs - 1]) {
    const s = countdownState(now, NSW.openMs, NSW.closeMs);
    assert.equal(s.phase, "open");
    assert.equal(PHASE_TEXT[s.phase], "Polls open now");
    assert.ok(s.days === 0 && s.hours === 0 && s.minutes === 0 && s.seconds === 0);
  }
});

test("from 6 pm on: polls closed, counting under way, never negative", () => {
  for (const now of [NSW.closeMs, NSW.closeMs + 86400000 * 40]) {
    const s = countdownState(now, NSW.openMs, NSW.closeMs);
    assert.equal(s.phase, "closed");
    assert.equal(PHASE_TEXT[s.phase], "Polls closed, counting under way");
    for (const k of ["days", "hours", "minutes", "seconds"]) assert.ok(s[k] >= 0);
  }
});

test("phase text has no em dashes", () => {
  for (const t of Object.values(PHASE_TEXT)) assert.ok(!t.includes("—"));
});

test("clock labels read naturally", () => {
  assert.equal(clockLabel("08:00"), "8 am");
  assert.equal(clockLabel("18:00"), "6 pm");
  assert.equal(clockLabel("12:00"), "12 pm");
  assert.equal(clockLabel("08:30"), "8:30 am");
});

const VIC = pollTimes("2026-11-28", { timeZone: "Australia/Melbourne" });

test("a concluded election is always concluded, whatever the clock says", () => {
  for (const now of [VIC.openMs - 86400000, VIC.openMs + 3600000, VIC.closeMs + 86400000 * 30]) {
    const s = countdownState(now, VIC.openMs, VIC.closeMs, { concluded: true });
    assert.deepEqual({ ...s }, { phase: "concluded", days: 0, hours: 0, minutes: 0, seconds: 0 });
  }
  // Without the option, the same past election is only "closed".
  assert.equal(countdownState(VIC.closeMs + 1000, VIC.openMs, VIC.closeMs).phase, "closed");
});

test("the concluded headline names the election day from the Victoria data", async () => {
  const { loadElection } = await import("../scripts/lib/data.mjs");
  const { formatDateLong } = await import("../site/src/lib/site.mjs");
  const { election } = loadElection("vic2026");
  assert.equal(election.election_day, "2026-11-28");
  const headline = concludedHeadline(formatDateLong(election.election_day));
  assert.equal(headline, "Election held Saturday 28 November 2026");
  assert.ok(!headline.includes("\u2014"));
});
