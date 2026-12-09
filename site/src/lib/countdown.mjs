/**
 * Election-day countdown logic, shared by the Countdown component (build time
 * and browser) and the tests.
 *
 * Version 1.1.0, 09/12/2026 11:20 AEDT (Melbourne). Adds the "concluded" state
 * for an archived election whose result is settled.
 *
 * Poll times are wall-clock times in the election's own time zone. The UTC
 * offset for that date is worked out from the IANA zone (not hard-coded), so a
 * date on either side of a daylight saving change gets the right offset.
 * The browser only ever compares absolute timestamps, so a visitor's own time
 * zone or a daylight saving change during the countdown cannot skew it.
 */

/** Offset (minutes east of UTC) for `timeZone` at the instant `ms`. */
export function offsetMinutesAt(ms, timeZone) {
  const parts = new Intl.DateTimeFormat("en-AU", {
    timeZone,
    timeZoneName: "longOffset",
  }).formatToParts(new Date(ms));
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const m = /GMT([+-])(\d{1,2})(?::?(\d{2}))?/.exec(name);
  if (!m) return 0; // plain "GMT"
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3] ?? 0));
}

const fmtOffset = (mins) => {
  const sign = mins < 0 ? "-" : "+";
  const a = Math.abs(mins);
  return `${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
};

/**
 * Absolute instant for a local wall-clock time, e.g. ("2027-03-13", "08:00",
 * "Australia/Sydney") gives "2027-03-13T08:00:00+11:00".
 */
export function zonedInstant(ymd, hhmm, timeZone) {
  const [y, mo, d] = ymd.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi);
  // First guess with the offset at that wall time read as UTC, then correct
  // once in case the guess landed on the other side of a transition.
  let off = offsetMinutesAt(wallAsUtc, timeZone);
  off = offsetMinutesAt(wallAsUtc - off * 60000, timeZone);
  const ms = wallAsUtc - off * 60000;
  return { ms, offsetMinutes: off, iso: `${ymd}T${hhmm}:00${fmtOffset(off)}` };
}

/** Short zone label for eastern Australia: AEDT in summer, AEST otherwise. */
export function zoneLabel(offsetMinutes) {
  if (offsetMinutes === 660) return "AEDT";
  if (offsetMinutes === 600) return "AEST";
  return `UTC${fmtOffset(offsetMinutes)}`;
}

/** Poll open and close instants for an election day. */
export function pollTimes(ymd, { opens = "08:00", closes = "18:00", timeZone = "Australia/Sydney" } = {}) {
  const open = zonedInstant(ymd, opens, timeZone);
  const close = zonedInstant(ymd, closes, timeZone);
  return {
    openIso: open.iso,
    closeIso: close.iso,
    openMs: open.ms,
    closeMs: close.ms,
    openZone: zoneLabel(open.offsetMinutes),
    closeZone: zoneLabel(close.offsetMinutes),
  };
}

export const PHASE_TEXT = {
  before: "Until polls open",
  open: "Polls open now",
  closed: "Polls closed, counting under way",
};

/**
 * Where the clock stands at `nowMs`. Never returns negative parts: once polls
 * open the parts are all zero and `phase` carries the message.
 *
 * `concluded: true` is for an archived election whose count is finished: the
 * phase is always "concluded", whatever the clock says.
 */
export function countdownState(nowMs, openMs, closeMs, { concluded = false } = {}) {
  if (concluded) return { phase: "concluded", days: 0, hours: 0, minutes: 0, seconds: 0 };
  if (nowMs >= closeMs) return { phase: "closed", days: 0, hours: 0, minutes: 0, seconds: 0 };
  if (nowMs >= openMs) return { phase: "open", days: 0, hours: 0, minutes: 0, seconds: 0 };
  const total = Math.floor((openMs - nowMs) / 1000);
  return {
    phase: "before",
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/** "Election held Saturday 28 November 2026" for a concluded election. */
export function concludedHeadline(dateLong) {
  return `Election held ${dateLong}`;
}

/** "8 am", "6 pm", "8:30 am" from "08:00" style input. */
export function clockLabel(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}
