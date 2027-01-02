// How many emails Resend still takes today and this month (web/README.md, "How many emails a day"): one count in the store, for the
// two machines of the main site and the preview together. Resend's free plan: 100 a day (a UTC calendar day) and 3000 a month, the
// emails that came in counted too, so its own figures, in the answer to each email, correct ours.
//
// In the store, no player in it:
//   mail/budget.json   { day, sent, full?, month, monthSent, dated: { <kind>: { day, n } } }
//     full: the day Resend refused for its quota: nothing more until midnight UTC.
//     dated: how many emails of a kind with a day (the Christmas reminder, the goodbye, a prize's end) found no room at its last
//     hourly look. Those senders keep their own state and try again each hour; the news waits behind them.
//
// Who may have a place: 1, what somebody waits for (an answer to a report, a winner, the thank-you, the welcome): all there is. 2, what
// has a day, and 3, the news: not the last 30 of 100 a day nor the last 300 of 3000 a month, kept for 1. 3 only when none of 2 waits.
import { sharedFile } from './sharedfile.mjs';

export const BUDGET_KEY = 'mail/budget.json';
export const DATED = ['christmas', 'goodbye', 'prize'];
const LOOK_HOURS = 3;              // a kind with a day that did not look this long after midnight is off: the news does not wait for it
const KEPT_DAY = 0.3, KEPT_MONTH = 0.1;
const dayOf = (t) => new Date(t).toISOString().slice(0, 10);

// CM_MAIL_LIMITS: '<a day>/<a month>', 0: no limit (a paid plan has none a day: 0/50000). Anything else: the free plan's.
export function limitsOf(text) {
  const m = /^\s*(\d{1,9})\s*\/\s*(\d{1,9})\s*$/.exec(text ?? '');
  return m ? { day: Number(m[1]) || Infinity, month: Number(m[2]) || Infinity } : { day: 100, month: 3000 };
}

// store: { get, put, getWithEtag? } (stats.mjs statsStore).
export function createMailBudget({ store, limits = limitsOf(), log = () => {}, now = () => Date.now() }) {
  const file = sharedFile({ store, key: BUDGET_KEY, name: 'the count of the emails', log, now });
  const kept = { day: limits.day === Infinity ? 0 : Math.round(limits.day * KEPT_DAY), month: limits.month === Infinity ? 0 : Math.round(limits.month * KEPT_MONTH) };
  // The file as it counts now: a new day and a new month start at none.
  function roll(b) {
    const day = dayOf(now());
    if (b.day !== day) { b.day = day; b.sent = 0; delete b.full; }
    if (b.month !== day.slice(0, 7)) { b.month = day.slice(0, 7); b.monthSent = 0; }
    b.dated ??= {};
    return b;
  }
  const leftFor = (b, tier) => (b.full === b.day ? 0
    : Math.max(0, Math.min(limits.day - b.sent - (tier > 1 ? kept.day : 0), limits.month - b.monthSent - (tier > 1 ? kept.month : 0))));
  const datedWait = (b) => DATED.some((k) => (b.dated[k]?.day === b.day ? b.dated[k].n > 0 : new Date(now()).getUTCHours() < LOOK_HOURS));
  const roomFor = (b, tier) => leftFor(b, tier) > 0 && !(tier > 2 && datedWait(b));

  const shut = new Map();                                // tier -> until when no place is asked for again (1: always asked)
  const refused = {};                                    // kind -> how many found no room since its last round
  // A place for one email, or null. The place is counted before the email goes, so two machines never give the same one.
  async function take(tier = 1, kind = null) {
    let slot = null;
    if (!(tier > 1 && now() < (shut.get(tier) ?? 0))) {
      const written = await file.change((b) => {
        roll(b);
        slot = roomFor(b, tier) ? { day: b.day, month: b.month } : null;
        if (!slot) return false;
        b.sent++; b.monthSent++;
        slot.sent = b.sent; slot.monthSent = b.monthSent;
        return true;
      }).catch((err) => { log(`mail: the count not written: ${err.message}`); return false; });
      // The count not read or not written: what somebody waits for goes all the same (Resend itself says when it is full).
      if (!written) slot = tier > 1 ? null : { day: dayOf(now()), month: dayOf(now()).slice(0, 7), uncounted: true };
      if (!slot && tier > 1) shut.set(tier, now() + 60000);
    }
    if (!slot && kind) refused[kind] = (refused[kind] ?? 0) + 1;
    return slot;
  }
  // What came of a place. used, monthUsed: Resend's figures, when it said them. back: no email went, the place is free again.
  // quota: refused for the quota. A day that ended meanwhile keeps its figures: they say nothing of the new one.
  async function settle(slot, { used = null, monthUsed = null, back = false, quota = false } = {}) {
    if (!slot) return;
    if (!back && !quota && !slot.uncounted && !(used > slot.sent) && (monthUsed === null || monthUsed === slot.monthSent)) return;
    await file.change((b) => {
      roll(b);
      if (b.day === slot.day) {
        if (back && !slot.uncounted && b.sent > 0) b.sent--;
        if (used !== null) b.sent = Math.max(b.sent, used);
        if (quota) b.full = b.day;
      }
      if (b.month === slot.month) {
        if (back && !slot.uncounted && b.monthSent > 0) b.monthSent--;
        if (monthUsed !== null) b.monthSent = monthUsed;       // as it is: Resend's month may start on another day than the calendar's
      }
      return true;
    });
  }
  // A kind with a day ended its hourly look: how many of it found no room.
  async function round(kind) {
    const n = refused[kind] ?? 0;
    refused[kind] = 0;
    await file.change((b) => {
      roll(b);
      if (b.dated[kind]?.day === b.day && b.dated[kind].n === n) return false;
      b.dated[kind] = { day: b.day, n };
      return true;
    });
  }
  const fresh = async () => roll(structuredClone(await file.fresh()));
  async function room(tier) {
    if (tier > 1 && now() < (shut.get(tier) ?? 0)) return false;
    try { return roomFor(await fresh(), tier); } catch { return tier === 1; }
  }
  // For the admin page: the counts, the limits (null: none), and the day the last of those waiting goes (null: none waits).
  async function view(waiting = {}) {
    const b = await fresh(), none = (x) => (x === Infinity ? null : x);
    const dated = Object.fromEntries(DATED.map((k) => [k, b.dated[k]?.n ?? 0]).filter(([, n]) => n));
    return { day: b.day, sent: b.sent, limit: none(limits.day), full: b.full === b.day, monthSent: b.monthSent, monthLimit: none(limits.month), kept: kept.day, dated,
      last: lastDay(b, waiting.first ?? 0, (waiting.news ?? 0) + Object.values(dated).reduce((a, n) => a + n, 0)) };
  }
  function lastDay(was, first, bulk) {
    if (!first && !bulk) return null;
    const b = { ...was };
    for (let t = Date.parse(b.day), i = 0; i < 400; i++, t += 86400000) {
      if (i) {
        b.day = dayOf(t); b.sent = 0;
        if (b.month !== b.day.slice(0, 7)) { b.month = b.day.slice(0, 7); b.monthSent = 0; }
      }
      for (const [tier, n] of [[1, first], [2, bulk]]) {
        const go = Math.min(n, leftFor(b, tier));
        b.sent += go; b.monthSent += go;
        if (tier === 1) first -= go; else bulk -= go;
      }
      if (!first && !bulk) return b.day;
    }
    return null;
  }
  return { take, settle, round, room, view };
}
