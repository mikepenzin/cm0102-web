// Christmas 2026 (docs/superpowers/specs/2026-12-07-christmas-design.md; web/README.md, "Christmas 2026"): the dates
// of each part, for the page and the server alike. A gift to every player: no features.js key, no early access.
//
// - level: every signed-in account is a Club Legend from 24 December 2026 00:00 to 1 January 2027 24:00 UTC (cloud.mjs
//   planOf, christmas.mjs for the end).
// - card: "Your 2026 in CM" (yearcard.js), 20 December to 6 January.
// - snow: snow on the start screen and a Santa hat on the badge (snow.js), 20 December to 1 January.
// - note: the note of 24 December in What's new (news.js), from that day.
// Each window: [from, until), times in UTC.
export const CHRISTMAS = {
  level: { from: '2026-12-24T00:00:00Z', until: '2027-01-02T00:00:00Z' },
  card: { from: '2026-12-20T00:00:00Z', until: '2027-01-07T00:00:00Z' },
  snow: { from: '2026-12-20T00:00:00Z', until: '2027-01-02T00:00:00Z' },
  note: '2026-12-24',
};
// The days an admin tries on the preview ("Pretend the date is …", Help): each stage of it.
export const PRETEND_DAYS = ['2026-12-20', '2026-12-24', '2027-01-02', '2027-01-15'];
export const DAY_MS = 86400000;

export const inWindow = (w, t) => Boolean(w) && Date.parse(w.from) <= t && t < Date.parse(w.until);

// A pretend day as an admin set it ('YYYY-MM-DD'), or null: only a real day, from 2026 to 2027.
export const pretendDay = (v) => (/^202[67]-\d{2}-\d{2}$/.test(String(v ?? '')) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? String(v) : null);
// The time of a pretend day: its noon, UTC (any hour of the day would do; noon is clear of every boundary).
export const pretendTime = (day) => Date.parse(`${day}T12:00:00Z`);

// The page's clock: the real one, or the admin's pretend day (/api/me pretend, account.js setPageNow).
let pretend = null;
export function setPretend(day) { pretend = pretendDay(day); }
export const pageNow = () => (pretend ? pretendTime(pretend) : Date.now());
export const pageDay = () => new Date(pageNow()).toISOString().slice(0, 10);
export const pretending = () => pretend;

// The parts on at time t.
export const christmasLevel = (t = pageNow()) => inWindow(CHRISTMAS.level, t);
export const cardOn = (t = pageNow()) => inWindow(CHRISTMAS.card, t);
export const snowOn = (t = pageNow()) => inWindow(CHRISTMAS.snow, t);
