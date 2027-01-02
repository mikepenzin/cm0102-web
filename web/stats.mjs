// Usage statistics and error reports (web/README.md, "Statistics and the admin panel").
//
// The page sends a heartbeat each minute while the game runs (stats.js): the seconds played since the last one (the tab
// visible, an input in the last 5 minutes), and what its user folder holds (saves, older copies, data sets). A person
// is an account (signed in with Google: "g:" and Google's id) or, without one, a browser: "a:" and a random id that
// the page keeps in localStorage. No IP address and no name of an anonymous player is kept. When a browser signs in,
// its anonymous record points at the account, and the account lists the browser.
//
// Everything lives in one object of the store (stats/stats.json), kept in memory and written every FLUSH ms when it
// changed and when the server stops. Fly may run two machines of the app, so a write first reads the object again
// and adds this machine's changes since its last read to what is there (merge): the counts of both machines stay.
// Error reports go to reports/<day>/<time>-<random>.json, and the last ones stay listed in the object.
// A report the player sends (Send to the developer, report.js) goes there too, with a longer log and a note; its save,
// when the player sends one, goes beside it as <time>-<random>.sav.gz, straight from the page to the store with a link
// this server signs (saveLink, saveDone), as the cloud saves do; when the store does not let the page in (its CORS rules),
// the page sends it through this server (saveBody). Both go with the other report files after 90 days.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { validSaveName } from './cloud.mjs';
import { CAUSE_RULES, causeOf, publicLabel } from './causes.mjs';
import { MAX_HISTORY, addVersion, causeRows, decisionOf, fixOf, hasFix, ownState, reportState } from './causestate.mjs';
import { withoutNames } from './redact.js';
import { sharedFile } from './sharedfile.mjs';
import { stopGroups, stopOf } from './stopgroups.mjs';
import { FEATURE_KEYS, cleanSource } from './usage.js';
import { endCounts } from './visitend.js';
import { crashWordText, crashWordsIn } from './crashword.js';

const KEY = 'stats/stats.json';
const FLUSH = 120000;
const KEEP_DAYS = 400;              // daily totals and people idle this long go (the privacy page says 13 months)
const REPORT_KEY = /^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/;
// The name of a new report's file: its time, six random characters, and a mark of whose it is (x and 16 hex digits of the
// id's hash), so a search for one person's reports passes the others' without a read (personReports). A file of a server
// of before has no mark.
const MARK = /x([0-9a-f]{16})\.json$/;
const markOf = (id) => createHash('sha256').update(String(id)).digest('hex').slice(0, 16);
const newReportKey = (t, id) => `reports/${day(t)}/${t}-${Math.random().toString(36).slice(2, 8)}x${markOf(id)}.json`;
const markIn = (key) => (/-[a-z0-9]{1,6}x[0-9a-f]{16}\.json$/.test(key) ? MARK.exec(key)[1] : null);
// A report's file in the log: without the mark, which follows from the id.
export const reportInLog = (key) => String(key).replace(MARK, '.json');
// The search for a person's reports, a request (the page asks on from where it stopped): files read at most, whole ones
// among them, reads at once, and its time. The start of a file has its id (at and id come first).
const FIND_FILES = 400, FIND_WHOLE = 40, FIND_AT_ONCE = 4, FIND_MS = 4000, FIND_START = 200;
const OLDER_OF_STATE = 50;           // reports of a state that left the list, shown with it (errorsOfState)
const ID_IN_FILE = /^\s*\{\s*"at":\s*"[^"]*",\s*"id":\s*"([^"\\]*)"/;
const STATES = 'reports/states.json';             // the state of each report (states, setState)
const HISTORY = 'reports/history.json';           // the last states of each report, with who and when (causestate.mjs ownState)
const CAUSES = 'reports/causes.json';             // the states of whole causes (setCause, causestate.mjs)
const VERSIONS = 'reports/versions.json';         // the versions the servers ran, to say what a fix is in (noteVersion)
const ANSWERS = 'reports/answers.json';           // the developer's answers, by the id of the report's player (setAnswer)
export const SUPPORT = 'support';                  // who wrote an answer, of the support token (setAnswer's by)
const NO_MAIL = 'reports/nomail.json';            // the accounts that stopped emails with answers (mailStop)
const SUPPORT_ANSWERS = 'reports/support-answers.json';   // the reports answered with the support token, and the emails (supportClaim)
export const SUPPORT_MAILS_A_DAY = 20;            // emails with answers of the support token, all players together
export const SUPPORT_SAVES_A_DAY = 20;            // answers it writes or changes
const SUPPORT_DAYS = 30;                          // it answers reports this young
const MAIL_CLAIM_MS = 60000;                      // an answer's email on its way: no second one meanwhile
export const cleanAnswer = (text) => String(text ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
export const MAX_ANSWER = 2000;                   // characters of an answer
const ANSWERS_A_PLAYER = 20;                      // answers kept for one id, the newest
export const REPORT_STATES = ['open', 'fixed', 'nofix', 'notneeded', 'feature', 'claude'];
const FLUSH_TRIES = 3;              // writes of the object that another writer can beat, a flush
export const MAX_STATES_AT_ONCE = 100;   // reports set to a state in one request
const KEEP_REPORTS = 200;           // reports listed in the object: the last automatic ones, and as many a player sent
export const SENT_A_PERSON_A_DAY = 20;            // reports a person may send a day (UTC)
const SETTLE_MS = 5000;             // after a change of the states: a look whether an older server wrote over it
const MAIN_MS = 30 * 60e3;          // the preview asks the main site for its version this often
const BACK_NOTICE_DAYS = 7;         // a cause that came back longer ago gets no notice
const AUTO_REPORTS_A_DAY = 20;      // automatic reports of one person and cause stored a day, on this machine; more are only counted
const AUTO_IN_ALL_A_DAY = 60;       // and of one person, whatever the cause; the first of a cause is always stored
const FILES_FOR_CAUSES = 24;        // report files read for the causes of old entries, a request of the list
const MAX_OWN = 50;                 // of their own reports a player sees in Help
const KEEP_CAUSES = 500;            // causes counted in the object, the last seen
const CAUSE_ID = /^[0-9a-f]{16}$/;
const REPORT_DAYS = 90;             // report files older than this go (the privacy page says so)
const MAX_SENT_LOG = 2000;          // lines of the log in a report the player sent
export const MAX_SENT_SAVE = 400 << 20;   // a save the player sent, packed (gzip), straight or through this server (on disk)
const SENT_REPORTS_A_DAY = 200;    // reports sent a day, on this machine (each up to about 800 KB of log)
const SENT_SAVES_A_DAY = 40;        // saves sent a day, on this machine: a bound on what the store takes
const SENT_BYTES_A_DAY = 4 * 2 ** 30;           // and their packed bytes (4 GB)
const NOTICE_MS = 90000;            // the notice of a sent report waits this long for its save (notify.mjs)
const ENDS_AN_ADDRESS_A_DAY = 40;  // ended visits counted from one address a day (in memory only, never stored)
const END_KEYS_A_DAY = 300;         // names of a day's ends; a new one past it is not counted
const MAX_BEAT_SECONDS = 180;       // a beat counts at most this much play: the page sends one each minute
const BACK_DAYS = 28;                // the days back after the first visit that a person's record keeps (act: weeks 1 to 4)
const SENT_WRITE = 10 * 60e3;       // bytes sent (bytesSent) make a write of their own this often at most
const SENT_DAYS = 90;               // and go after as many days as the admin page shows
const REGIONS_A_DAY = 60;           // regions of Fly counted a day; a new one past it counts as 'none'
const MAX_USES = 50;                // opens of one feature a beat counts at most
const ANON = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const NO_BOX = 'No error box: sent from Help';
// The browser's own reports (the Reporting API, POST /api/crash): Chrome's crash report of a tab, with its reason when
// it knows one (oom, unresponsive), and its intervention and deprecation reports. No id, IP, account or query is kept:
// the type, the reason, the page's path, the browser and system (browserOf), when, and this server's release.
export const CRASH_TYPES = ['crash', 'intervention', 'deprecation'];
const CRASH_REASONS = ['oom', 'unresponsive'];
const KEEP_CRASHES = 1000;          // crash reports listed in the object, the newest (crashes only: review C182)
const CRASHES_A_MINUTE = 60;        // crash reports taken on this machine, then refused for the rest of the minute
const CRASHES_A_DAY = 3000;         // and a day
const NOTE_IDS_A_DAY = 100;         // deprecation and intervention ids counted a day (browserNotes); a new one past it is not
const REPORTS_AN_ADDRESS = 10;      // reports of any type from one address a minute (in memory only, never stored)
const CRASHES_AN_ADDRESS_A_DAY = 30; // and crash reports from one address a day (in memory only: review C182)
const MAX_CRASH_AGE = 3600e3;       // a report older than an hour is not taken (Chrome sends within about a minute)
const CRASH_JOIN_BEFORE = 90e3;     // a crash this long before the stopped visit was last alive (its minutes are rounded)
const CRASH_JOIN_AFTER = 5 * 60e3;  // or this long after (an unresponsive tab is killed some seconds after it hung)
const day = (t) => new Date(t).toISOString().slice(0, 10);
const count = (v) => {
  const n = Math.floor(Number(v?.n)), b = Math.floor(Number(v?.bytes));
  return { n: Number.isFinite(n) && n >= 0 ? Math.min(n, 1e6) : 0, bytes: Number.isFinite(b) && b >= 0 ? Math.min(b, 1e13) : 0 };
};
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max);
const clone = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const PERSON_COUNTS = ['seconds', 'sessions', 'days', 'reports'];
const dayNo = (t) => Math.floor(t / 86400000);

// The fields of the insights (insights.mjs) in a merge of two records of one person: the steps reached (both's), the days back
// (both machines'), the last day of each feature (the later), the source of the earlier first visit.
function mergeInsight(p, m, t) {
  if (m.steps !== undefined || t.steps !== undefined) p.steps = (m.steps ?? 0) | (t.steps ?? 0);
  if (m.act || t.act) {
    const first = dayNo(p.first);
    p.act = [...new Set([...(t.act ?? []), ...(m.act ?? [])])].filter((d) => d > first && d - first <= BACK_DAYS).sort((a, b) => a - b);
  }
  if (m.feat || t.feat) {
    p.feat = { ...(t.feat ?? {}) };
    for (const [k, d] of Object.entries(m.feat ?? {})) p.feat[k] = Math.max(p.feat[k] ?? 0, d);
  }
  const src = (m.first ?? Infinity) < (t.first ?? Infinity) ? m.src ?? t.src : t.src ?? m.src;
  if (src) p.src = src; else delete p.src;
}
// The counts of a day by the engine's version (by), for the first hours after a deploy (byVersion): the engine as the page names
// it, "jspi my129q4m". A bound on their number: a day has the main site's versions and tabs still open from before.
const ENGINE = /^(jspi|asyncify) [0-9a-z]{4,12}$/, ENGINES_A_DAY = 20, BEFORE_DAYS = 7, VERSION_DAYS = 14;
const DAY_COUNTS = ['seconds', 'sessions', 'new', 'reports', 'allowed', 'declined', 'moved', 'movedSaves'];

// The last automatic reports and the last sent ones, the newest first: a day of automatic ones does not push out what
// players wrote.
function lastReports(list) {
  const n = { auto: 0, sent: 0 };
  return list.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).filter((r) => n[r.sent ? 'sent' : 'auto']++ < KEEP_REPORTS);
}
// An entry of the list that both sides changed: the stored one with this machine's changed fields.
function mergeEntry(before, mine, stored) {
  const out = { ...stored };
  for (const [k, v] of Object.entries(mine)) if (!before || !same(v, before[k])) out[k] = v;
  return out;
}

// The object as the store holds it now (theirs), with this machine's changes since it last read it (from base to
// mine) added. A count adds this machine's part to theirs; any other field of a person comes from the record that saw
// the person last. What this machine removed (an account deleted, a person or a day pruned) goes.
export function mergeStats(base, mine, theirs) {
  const out = clone(theirs);
  out.people ??= {};
  out.days ??= {};
  const notNew = [];                         // new here, but the other machine had them first: counted new once
  for (const id of new Set([...Object.keys(mine.people), ...Object.keys(base.people ?? {})])) {
    const m = mine.people[id], b = base.people?.[id], t = out.people[id];
    if (!m) { delete out.people[id]; continue; }
    if (b && same(m, b)) continue;                          // not changed here: theirs as it is
    if (!t) { out.people[id] = m; continue; }
    if (!b) notNew.push(day(m.first));
    const p = (m.last ?? 0) >= (t.last ?? 0) ? { ...t, ...m } : { ...m, ...t };
    for (const f of PERSON_COUNTS) p[f] = (t[f] ?? 0) + (m[f] ?? 0) - (b?.[f] ?? 0);
    p.first = Math.min(t.first ?? m.first, m.first ?? t.first);
    if (m.devices || t.devices) p.devices = [...new Set([...(t.devices ?? []), ...(m.devices ?? [])])].slice(-20);
    const account = m.account !== b?.account ? m.account : t.account;
    if (account) p.account = account; else delete p.account;
    mergeInsight(p, m, t);
    out.people[id] = p;
  }
  for (const k of new Set([...Object.keys(mine.days), ...Object.keys(base.days ?? {})])) {
    const m = mine.days[k], b = base.days?.[k], t = out.days[k];
    if (!m) { delete out.days[k]; continue; }
    const d = { ...(t ?? {}), active: Math.max(t?.active ?? 0, m.active ?? 0) };
    for (const f of DAY_COUNTS) d[f] = (t?.[f] ?? 0) + (m[f] ?? 0) - (b?.[f] ?? 0);
    for (const of of ['uses', 'ends', 'sent', 'asked']) if (m[of] || t?.[of]) {      // the opens of each feature, the ends of visits, the bytes sent and the requests to the store, as the counts: this machine's part added
      d[of] = {};
      for (const f of new Set([...Object.keys(t?.[of] ?? {}), ...Object.keys(m[of] ?? {})])) {
        const n = (t?.[of]?.[f] ?? 0) + (m[of]?.[f] ?? 0) - (b?.[of]?.[f] ?? 0);
        if (n > 0) d[of][f] = n;
      }
    }
    if (m.by || t?.by) {                        // the counts of each engine version, the same way
      d.by = clone(t?.by ?? {});
      for (const [e, c] of Object.entries(m.by ?? {})) for (const [f, n] of Object.entries(c)) (d.by[e] ??= {})[f] = (d.by[e][f] ?? 0) + n - (b?.by?.[e]?.[f] ?? 0);
    }
    out.days[k] = d;
  }
  for (const k of notNew) if (out.days[k]?.new > 0) out.days[k].new--;
  const today = [mine.today, out.today].filter((x) => x?.day).sort((a, b) => (a.day < b.day ? 1 : -1))[0] ?? mine.today;
  out.today = { day: today.day, ids: [...new Set([...(mine.today?.day === today.day ? mine.today.ids : []),
    ...(out.today?.day === today.day ? out.today.ids : [])])] };
  const kept = new Set((mine.reports ?? []).map((r) => r.key));
  const seen = new Set((base.reports ?? []).map((r) => r.key).filter((k) => !kept.has(k)));   // removed here (90 days)
  // An entry this machine has not changed since it read it gives way to the stored one (the one-off scrub of the names,
  // scrub-reports.mjs, or a later change of another writer); a new one or one changed here stays.
  const stored = new Map((out.reports ?? []).map((r) => [r.key, r]));
  const before = new Map((base.reports ?? []).map((r) => [r.key, r]));
  const ours = (mine.reports ?? []).map((r) => (stored.has(r.key) ? mergeEntry(before.get(r.key), r, stored.get(r.key)) : r));
  out.reports = lastReports([...ours, ...(out.reports ?? [])].filter((r) => !seen.has(r.key) && seen.add(r.key)));
  // The reports of each cause by day, as the days' counts.
  out.causes ??= {};
  for (const id of new Set([...Object.keys(mine.causes ?? {}), ...Object.keys(base.causes ?? {})])) {
    const m = mine.causes?.[id], b = base.causes?.[id]?.days ?? {};
    if (!m) { delete out.causes[id]; continue; }
    const days = { ...(out.causes[id]?.days ?? {}) };
    for (const d of new Set([...Object.keys(m.days), ...Object.keys(b)])) {
      if (!(d in m.days)) { delete days[d]; continue; }                   // removed here (90 days)
      days[d] = (days[d] ?? 0) + m.days[d] - (b[d] ?? 0);
    }
    out.causes[id] = { days };
  }
  // The counts of deprecations and interventions by day: a count adds this machine's part to theirs, as the days do.
  out.browserNotes ??= {};
  for (const d of new Set([...Object.keys(mine.browserNotes ?? {}), ...Object.keys(base.browserNotes ?? {})])) {
    const m = mine.browserNotes?.[d], b = base.browserNotes?.[d] ?? {};
    if (!m) { delete out.browserNotes[d]; continue; }
    const o = { ...(out.browserNotes[d] ?? {}) };
    for (const k of new Set([...Object.keys(m), ...Object.keys(b)])) o[k] = (o[k] ?? 0) + (m[k] ?? 0) - (b[k] ?? 0);
    out.browserNotes[d] = o;
  }
  const crashSeen = new Set();
  const crashGone = new Set((base.crashes ?? []).map((c) => c.key).filter((k) => !(mine.crashes ?? []).some((c) => c.key === k)));
  out.crashes = [...(mine.crashes ?? []), ...(out.crashes ?? [])].filter((c) => !crashGone.has(c.key) && !crashSeen.has(c.key) && crashSeen.add(c.key))
    .sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, KEEP_CRASHES);
  out.version = 1;
  return out;
}

// The browser and the system of a User-Agent, in a few words: no version past the major one, no device model.
export function browserOf(ua = '') {
  const s = String(ua);
  const os = /iPad/.test(s) ? 'iPad' : /iPhone/.test(s) ? 'iPhone' : /Android/.test(s) ? 'Android' : /Mac OS X|Macintosh/.test(s)
    ? (/Mobile\//.test(s) && /Safari/.test(s) && !/Chrome|CriOS/.test(s) ? 'iPad' : 'Mac') : /Windows/.test(s) ? 'Windows' : /CrOS/.test(s) ? 'ChromeOS'
      : /Linux/.test(s) ? 'Linux' : 'other';
  const m = (re) => s.match(re)?.[1];
  const name = m(/Edg\/(\d+)/) ? `Edge ${m(/Edg\/(\d+)/)}` : m(/OPR\/(\d+)/) ? `Opera ${m(/OPR\/(\d+)/)}` : m(/Firefox\/(\d+)/) ? `Firefox ${m(/Firefox\/(\d+)/)}`
    : m(/(?:Chrome|CriOS)\/(\d+)/) ? `Chrome ${m(/(?:Chrome|CriOS)\/(\d+)/)}` : m(/Version\/(\d+)[.\d]* .*Safari/) ? `Safari ${m(/Version\/(\d+)[.\d]* .*Safari/)}` : 'other';
  return `${name} · ${os}`;
}

// How many of these browserOf texts are of an older browser, for the choice of what the page may need
// (docs/features/angular/moving-the-screens.md, section 5): per browser the counts from each version down. Numbers only,
// and 1 or 2 people are 'fewer than 3'. Not known: what does not tell its engine's version (Chrome on an iPhone gives
// Chrome's, and iOS decides there; a page on an iPhone's Home Screen gives none). An iPad's Safari calls itself a Mac unless the player chose the mobile site.
const MAC = 'Safari on Mac, and most iPads';
const BROWSER_FROM = { 'Chrome, Edge': [119, 109], Firefox: [119, 115], 'Safari on iPhone': [17, 16, 15], 'Safari on iPad': [17, 16, 15], [MAC]: [17, 16, 15] };
const UNKNOWN = { chrome: 'Chrome on iPhone and iPad', ios: 'iPhone and iPad: other browsers, apps, the Home Screen', other: 'other browsers' };
export function browserGroups(browsers) {
  const seen = new Map(), add = (k) => seen.set(k, (seen.get(k) ?? 0) + 1);
  for (const b of browsers) {
    const [, name, version, os] = /^(.+?)(?: (\d+))? · (.+)$/.exec(b ?? '') ?? [], ios = os === 'iPhone' || os === 'iPad';
    const family = name === 'Safari' ? (os === 'Mac' ? MAC : `Safari on ${os}`) : ios ? '' : name === 'Chrome' || name === 'Edge' ? 'Chrome, Edge' : name;
    const from = version && Object.hasOwn(BROWSER_FROM, family) ? BROWSER_FROM[family] : null;
    if (from) add(`${family}:${from.find((v) => Number(version) >= v) ?? 0}`);
    else add(ios ? (name === 'Chrome' ? 'chrome' : 'ios') : 'other');
  }
  const people = (k) => { const n = seen.get(k) ?? 0; return n === 1 || n === 2 ? 'fewer than 3' : n; };
  const label = (v, i, from) => (i === 0 ? `${v} and later` : from[i - 1] - 1 === v ? String(v) : `${v} to ${from[i - 1] - 1}`);
  return [...Object.entries(BROWSER_FROM).map(([family, from]) => ({ family,
    versions: [...from.map((v, i) => ({ name: label(v, i, from), people: people(`${family}:${v}`) })), { name: `before ${from.at(-1)}`, people: people(`${family}:0`) }] })),
  { family: 'Not known', versions: Object.entries(UNKNOWN).map(([k, name]) => ({ name, people: people(k) })) }];
}

// The device of a User-Agent for the insights: its class (phone, tablet or desktop), its system and its browser's name
// (browserOf's, without the version).
export function deviceOf(ua = '') {
  const s = String(ua);
  const [br, os] = browserOf(s).split(' · ');
  const cls = os === 'iPad' || (/Android/.test(s) && !/Mobile/.test(s)) || /Tablet/.test(s) ? 'tablet'
    : os === 'iPhone' || /Mobi|Android/.test(s) ? 'phone' : 'desktop';
  return { cls, os, br: br.replace(/ \d+$/, '') };
}

// store: { get(key) -> Buffer|null, put(key, Buffer) } or null (in memory only). now(): the time (tests).
// notify: the notice to the developer of a sent report (notify.mjs), or null. noticeMs: how long it waits for the save.
// site: this site's address for the notice's link to the admin page (CM_SITE_URL; never a request's Host, which a
// sender could set to any address), or '' for none.
export function createStats({ store = null, log = (t) => console.log(t), now = () => Date.now(), flushMs = FLUSH, notify = null, noticeMs = NOTICE_MS, site = '', tag = null, version = null, notifyBack = null, mainVersion = null, takeAsked = null, settleMs = SETTLE_MS } = {}) {
  // notifyBack: the notice of a fixed cause that came back (notify.mjs; tellBack), or null. mainVersion(): on the preview, what
  // the main site runs ({ release, game, engines }), asked of the site itself: its server may be of before versions.json.
  // tag: { channel: 'preview', game } on the Club Legends preview (preview.mjs): each report says so, and the admin
  // page's Errors tab marks it Preview.
  const tagged = tag?.channel ? { channel: tag.channel, ...(tag.game ? { game: tag.game } : {}) } : {};
  // version: { release, game, engines: { jspi, asyncify } } this server runs (server.mjs): noteVersion keeps it.
  const channel = tag?.channel === 'preview' ? 'preview' : 'live';
  let data = { version: 1, people: {}, days: {}, today: { day: day(now()), ids: [] }, reports: [], crashes: [], browserNotes: {}, causes: {} };
  let dirty = false, timer = null, prunedReports = 0;
  let sentToday = { day: '', reports: 0, saves: 0, bytes: 0 };
  let crashCount = { minute: 0, n: 0, day: '', dayN: 0 };   // crash reports taken on this machine (crash)
  const byAddress = new Map();               // address -> reports this minute (crash); emptied each minute, never stored
  let addressMinute = 0;
  const crashesByAddress = new Map();        // address -> crash reports today (crash); emptied each day, never stored
  let addressDay = '';
  const today = () => { const d = day(now()); if (sentToday.day !== d) sentToday = { day: d, reports: 0, saves: 0, bytes: 0 }; return sentToday; };
  let base = clone(data);                    // the object as this machine last read or wrote it (mergeStats)
  const todayIds = new Set();
  // Reports sent today, a person (send), on this machine. salt: a sender with no id is counted by a hash of the address
  // under it, new each day; neither is written anywhere (privacy.html).
  const sentBy1 = { day: '', by: new Map(), salt: null };
  const sentDay = (t) => { if (sentBy1.day !== day(t)) { sentBy1.day = day(t); sentBy1.by.clear(); sentBy1.salt = randomBytes(32); } };
  const autoToday = { day: '', by: new Map() };   // automatic reports today, a person, and a person and cause (report), on this machine

  const ready = (async () => {
    if (!store) return;
    try {
      const buf = await store.get(KEY);
      if (buf) {
        const d = JSON.parse(buf.toString());
        data = { ...data, ...d };
        base = clone(data);
        if (data.today?.day === day(now())) for (const id of data.today.ids ?? []) todayIds.add(id);
      }
    } catch (e) { log(`stats: not read: ${e.message}`); }
  })();

  // The notices of sent reports not yet gone: key -> { timer, go }. Each goes when its save is stored or after
  // noticeMs, once.
  const notices = new Map();
  const mbs = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
  function noticeText(r, save) {
    const said = r.message && r.message !== NO_BOX ? `: "${r.message.slice(0, 160)}"` : ' from Help';
    const what = [r.browser, r.engine].filter(Boolean).join(', ');
    const saved = save?.done ? `Save: ${save.name}, ${mbs(save.size)} packed${save.rawSize ? ` (${mbs(save.rawSize)})` : ''}.`
      : save ? `A save is on its way: ${save.name}.` : 'No save.';
    return `CM 01/02: A player sent a report${said}${what ? ` (${what})` : ''}${r.note ? ', with a note' : ''}. ${saved}${site ? ` ${site.replace(/\/+$/, '')}/admin` : ''}`;
  }
  function noticeLater(key, report) {
    if (!notify?.on) return;
    // Only what the notice says: the report itself (its log of up to 2,000 lines) is not held while it waits.
    const r = { message: report.message, browser: report.browser, engine: report.engine, note: Boolean(report.note) };
    // save: the save as stored here; none, at the end of the wait: the report file says (Fly may run two machines, and
    // the save may have reached the other one).
    const go = async (save = null) => {
      const n = notices.get(key);
      if (!n) return;
      clearTimeout(n.timer);
      notices.delete(key);
      if (!save && store) {
        try { save = JSON.parse((await store.get(key)).toString()).save ?? null; } catch { /* as sent: no save */ }
      }
      await notify.notice(noticeText(r, save));
    };
    const timer = setTimeout(() => go(), noticeMs);
    timer.unref?.();
    notices.set(key, { timer, go, summary: r });
  }

  const dayOf = (k) => (data.days[k] ??= { active: 0, seconds: 0, sessions: 0, new: 0, reports: 0, allowed: 0, declined: 0 });

  // One more of a count (visits, games, reports, stops) of this engine version today; the main site's only.
  function countBy(engine, what, t) {
    if (channel !== 'live' || !ENGINE.test(String(engine ?? ''))) return;
    const by = (dayOf(day(t)).by ??= {});
    if (!by[engine] && Object.keys(by).length >= ENGINES_A_DAY) return;
    (by[engine] ??= {})[what] = (by[engine][what] ?? 0) + 1;
  }

  // The bytes the server sent (sentbytes.mjs), a day, by region and kind: 'fra sounds' -> bytes. Every request has some, so
  // they wait here: they go into the days with the next write, and make one of their own after SENT_WRITE at the latest. Not in
  // summary: the admin page's own question would change its answer each time, and a refresh with no news is a 304 (server.mjs).
  const sent = new Map();                    // day -> Map('fra sounds' -> bytes)
  let sentSince = null;                      // since when some are not written
  function bytesSent(region, kind, n) {
    const t = now(), k = day(t);
    if (!sent.has(k)) sent.set(k, new Map());
    const of = sent.get(k), key = `${region} ${kind}`;
    of.set(key, (of.get(key) ?? 0) + n);
    sentSince ??= t;
  }
  function foldSent() {
    for (const [k, of] of sent) {
      const d = dayOf(k).sent ??= {}, regions = new Set(Object.keys(d).map((x) => x.split(' ')[0]));
      for (const [key, n] of of) {
        let [region, kind] = key.split(' ');
        if (!regions.has(region) && regions.size >= REGIONS_A_DAY) region = 'none'; else regions.add(region);
        d[`${region} ${kind}`] = (d[`${region} ${kind}`] ?? 0) + n;
      }
    }
    sent.clear();
  }
  // The server's own requests to the store (storeasked.mjs, takeAsked) go in with any write; they make none of their own, or
  // the hourly jobs of an idle server would: only a server that stops writes them alone.
  function foldAsked() {
    let some = false;
    for (const [k, of] of takeAsked?.() ?? []) for (const [key, n] of of) if (n) { const d = dayOf(k).asked ??= {}; d[key] = (d[key] ?? 0) + n; some = true; }
    return some;
  }

  // The day turned: yesterday's count of active people stays, today's list starts again.
  function rollDay(t) {
    const k = day(t);
    if (data.today.day === k) return;
    if (data.today.day) dayOf(data.today.day).active = todayIds.size;
    todayIds.clear();
    data.today = { day: k, ids: [] };
  }

  function person(id, t, fields) {
    let p = data.people[id];
    if (!p) {
      // saves, older and sets come with the first beat that reports the folder (the admin page reads them as 0 till then)
      // src: where the first visit came from; steps: the steps of the funnel reached, as bits; act: the days back (insights.mjs)
      p = data.people[id] = { id, first: t, last: t, seconds: 0, sessions: 0, days: 0, lastDay: null, reports: 0, src: cleanSource(fields.src), steps: 1, act: [] };
      dayOf(day(t)).new++;
    }
    delete fields.src;
    Object.assign(p, fields);
    return p;
  }
  // What a beat says for the insights (insights.mjs): the device, the steps reached, a day back, the features used.
  function insight(p, body, user, ua, t) {
    if (ua) p.dev = deviceOf(ua);
    // visit 1, game 2, saved 4, signed in 8 (usage.js STEPS); a record from before has none: insights.mjs works them out
    const steps = 1 | (body.game === true ? 2 : 0) | ((p.saves?.n ?? 0) > 0 ? 4 : 0) | (user ? 8 : 0);
    if (p.steps !== undefined) p.steps |= steps;
    const dn = dayNo(t), first = dayNo(p.first);
    if (p.act && dn > first && dn - first <= BACK_DAYS && !p.act.includes(dn)) p.act.push(dn);
    const uses = body.uses && typeof body.uses === 'object' ? body.uses : {};
    for (const f of FEATURE_KEYS) {
      const n = Math.floor(Number(uses[f]));
      if (!(n > 0)) continue;
      const d = dayOf(day(t));
      d.uses ??= {};
      d.uses[f] = (d.uses[f] ?? 0) + Math.min(n, MAX_USES);
      (p.feat ??= {})[f] = dn;
    }
  }

  // One heartbeat. user: { sub, email, name } when signed in, else null. Returns null, or why it was not taken.
  // account: the account's play is counted on its own answer (cloud.mjs statsOf), so the browser need send no id.
  async function beat(body, user, ua = '', { account = false } = {}) {
    await ready;
    const anon = ANON.test(String(body?.anon ?? '')) ? String(body.anon) : null;
    if (!anon && !(user && account)) return 'no browser id';
    const t = now();
    rollDay(t);
    const id = user ? `g:${user.sub}` : `a:${anon}`;
    const p = person(id, t, { ...(user ? { kind: 'account', email: text(user.email, 200), name: text(user.name, 100) } : { kind: 'anon' }), src: body.src });
    const k = day(t);
    let seconds = Math.floor(Number(body.seconds));
    seconds = Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, MAX_BEAT_SECONDS) : 0;
    const session = text(body.session, 40);
    if (session && session !== p.session) { p.session = session; p.sessions++; dayOf(k).sessions++; p.played = false; countBy(body.engine, 'visits', t); }
    if (body.game === true && !p.played) { p.played = true; countBy(body.engine, 'games', t); }      // played: this visit reached the game, counted once
    if (p.lastDay !== k) { p.lastDay = k; p.days++; }
    p.last = t;
    p.seconds += seconds;
    dayOf(k).seconds += seconds;
    if (body.state) { p.saves = count(body.state.saves); p.older = count(body.state.older); p.sets = count(body.state.sets); }
    if (ua) p.browser = browserOf(ua);
    insight(p, body, user, ua, t);
    p.engine = text(body.engine, 40);
    p.vault = Boolean(body.vault);
    if (body.lang) p.lang = text(body.lang, 16);         // the browser's language (navigator.language), as it is
    if (user) {
      p.cloud = Boolean(body.cloud);
      if (anon) {
        p.devices = [...new Set([...(p.devices ?? []), `a:${anon}`])].slice(-20);
        const a = data.people[`a:${anon}`];
        if (a && a.account !== id) a.account = id;        // the browser's play before the sign-in belongs to the account
      }
    }
    if (!todayIds.has(id)) { todayIds.add(id); data.today.ids.push(id); }
    dirty = true;
    return null;
  }

  // An error report of the page: kept as a file of its own; the last ones are listed. account: as for beat.
  async function report(body, user, ua = '', { account = false } = {}) {
    await ready;
    const anon = ANON.test(String(body?.anon ?? '')) ? String(body.anon) : null;
    if (!anon && !(user && account)) return { error: 'no browser id' };
    const t = now();
    rollDay(t);
    const id = user ? `g:${user.sub}` : `a:${anon}`;
    const r = {
      // No name of a save or a data set (redact.js), also from a page of before the page took them out itself;
      // before the cut, which would leave the beginning of a name (review C405).
      at: new Date(t).toISOString(), id, message: withoutNames([text(body.message, 2000)])[0].slice(0, 500), engine: text(body.engine, 40), browser: browserOf(ua),
      where: text(body.where, 200), log: withoutNames((Array.isArray(body.log) ? body.log : []).slice(-60).map((l) => text(l, 2000))).map((l) => l.slice(0, 400)),
      ...(user && validSaveName(body.play) ? { play: body.play } : {}), ...releaseIn(body, body.where), ...tagged,   // play: an account's only (review C40)
    };
    const counted = () => {
      dayOf(day(t)).reports++;
      countBy(r.engine, 'reports', t);
      if (cause.kind === 'stop') countBy(r.engine, 'stops', t);
      if (data.people[id]) data.people[id].reports = (data.people[id].reports ?? 0) + 1;
      dirty = true;
    };
    const cause = causeOf(r);
    countCause(cause, day(t));
    // A page that stops again and again sends a report each time: past the limits it is counted, not stored, but a fixed
    // cause opens all the same.
    if (autoToday.day !== day(t)) { autoToday.day = day(t); autoToday.by.clear(); }
    const had = (k) => autoToday.by.get(k) ?? 0, ofCause = `${id} ${cause.id}`;
    if (had(ofCause) >= AUTO_REPORTS_A_DAY || (had(ofCause) && had(id) >= AUTO_IN_ALL_A_DAY)) {
      counted();
      await reopen([{ at: r.at, id, engine: r.engine, cause, ...releaseIn(body, r.where), ...tagged }]);
      return { key: null };
    }
    for (const k of [id, ofCause]) autoToday.by.set(k, had(k) + 1);
    const key = newReportKey(t, id);
    if (store) {
      try { await store.put(key, Buffer.from(JSON.stringify(r, null, 1))); } catch (e) { log(`stats: report not written: ${e.message}`); }
    }
    // A sudden stop (loader.js): when its visit was last alive, from its log ("last alive 3 min ago"), to find the
    // browser's crash report of that visit (errorsList).
    const ago = body.where === 'sudden stop' ? r.log.map((l) => /last visit was last alive (\d+) min ago/.exec(l)?.[1]).find(Boolean) : null;
    const aliveAt = ago != null ? t - Number(ago) * 60e3 : null;
    // Its page has the last note (loader.js): it counts no normal close. The list keeps no log, so this is kept beside it (C581).
    const noted = body.where === 'sudden stop' && r.log.some((l) => /^page: the last note says: /.test(l));
    // Or it has it and the note does not say how the visit ended, and why: a normal close may be among these. The last line only: one
    // before it is of the stopped visit's own log, about the stop before (review C392).
    const unread = body.where === 'sudden stop' ? /^page: the last note was not read: (none there|too slow|of an earlier visit|not kept to the end|failed(?: \(\w{1,40}\))?)$/.exec(r.log.at(-1))?.[1] : null;
    const entry = { at: r.at, id, message: r.message, browser: r.browser, engine: r.engine, key, ...(aliveAt ? { aliveAt } : {}), ...(noted ? { noted } : {}), ...(unread ? { unread } : {}), cause, ...releaseIn(body, r.where), ...tagged };
    data.reports = lastReports([entry, ...data.reports]);
    counted();
    await reopen([entry]);
    return { key };
  }

  // A report the player sent (report.js): the message of the error box (or none, from Help), a note, the log of the
  // visit and what the page says of itself (where). It needs no consent of the statistics: the player sends it. With a
  // store, the answer has a token, which lets that page add a save.
  // address: the sender's (yearlink.mjs addressKey), to count the reports of a browser that gives no id (sentBy1); never kept.
  async function send(body, user, ua = '', address = '') {
    await ready;
    const anon = String(body?.anon ?? '');
    const t = now();
    rollDay(t);
    const id = user ? `g:${user.sub}` : ANON.test(anon) ? `a:${anon}` : 'a:unknown';
    // SENT_A_PERSON_A_DAY: what the list has of this person today (the other machine's too), and what came here.
    sentDay(t);
    const who = id === 'a:unknown' ? (address ? `x:${createHmac('sha256', sentBy1.salt).update(address).digest('hex')}` : null) : id;
    const had = who ? Math.max(sentBy1.by.get(who) ?? 0, data.reports.filter((r) => r.sent && r.id === who && r.at.slice(0, 10) === day(t)).length) : 0;
    if (had >= SENT_A_PERSON_A_DAY) return { status: 429, limit: SENT_A_PERSON_A_DAY, error: `you have sent ${SENT_A_PERSON_A_DAY} reports today, the most for one day: send this one tomorrow` };
    if (today().reports >= SENT_REPORTS_A_DAY) return { status: 429, error: 'the server takes no more reports today: try again tomorrow' };
    sentToday.reports++;
    if (who) sentBy1.by.set(who, had + 1);
    const note = String(body?.note ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').slice(0, 2000);
    const token = store ? randomBytes(16).toString('hex') : null;
    const r = {
      at: new Date(t).toISOString(), id, sent: true, message: text(body?.message, 500) || NO_BOX, note,
      engine: text(body?.engine, 40), browser: browserOf(ua), where: text(body?.where, 400),
      log: (Array.isArray(body?.log) ? body.log : []).slice(-MAX_SENT_LOG).map((l) => text(l, 400)),
      ...(token ? { token } : {}), save: null, ...tagged,
    };
    const key = newReportKey(t, id);
    if (store) {
      try { await store.put(key, Buffer.from(JSON.stringify(r, null, 1))); } catch (e) {
        log(`stats: report not written: ${e.message}`);
        if (who) sentBy1.by.set(who, sentBy1.by.get(who) - 1);
        return { error: 'the report was not stored: try again later' };
      }
    }
    const entry = { at: r.at, id, message: r.message, browser: r.browser, engine: r.engine, key, sent: true, note: note.slice(0, 200), cause: causeOf({ ...r, key }), ...releaseIn(body, r.where), ...tagged };
    data.reports = lastReports([entry, ...data.reports]);
    countCause(entry.cause, day(t));
    dayOf(day(t)).reports++;
    countBy(r.engine, 'reports', t);
    if (data.people[id]) data.people[id].reports = (data.people[id].reports ?? 0) + 1;
    dirty = true;
    noticeLater(key, r);
    await reopen([entry]);
    return { key, token, saves: Boolean(token) };
  }

  // The report file of a sent report whose token is this one, or why not.
  async function sentReport(key, token) {
    if (!store || typeof key !== 'string' || !/^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/.test(key)) return { status: 404, error: 'no such report' };
    const buf = await store.get(key);
    const r = buf ? JSON.parse(buf.toString()) : null;
    if (!r?.sent) return { status: 404, error: 'no such report' };
    if (!r.token || typeof token !== 'string' || token !== r.token) return { status: 403, error: 'not the page that sent this report' };
    return { r };
  }

  // A link to send the save of a sent report with ({ key, token, name, size, rawSize }): the size is the packed one,
  // which the link signs. direct: the page may send it to the store (its CORS rules); { direct: false } else, and the page
  // sends it through this server (saveBody). sign: the cloud's presign, whose links name the store's address that passed
  // its check (cloud.mjs, "linkStores"); else the store's own.
  async function saveLink(body, direct = false, sign = null) {
    const { r, status, error } = await sentReport(body?.key, body?.token);
    if (!r) return { status, error };
    const size = Math.floor(Number(body?.size)), rawSize = Math.floor(Number(body?.rawSize));
    if (!(size > 0) || size > MAX_SENT_SAVE) return { status: 413, error: `a save may be ${MAX_SENT_SAVE >> 20} MB at most, packed` };
    today();
    if (sentToday.saves >= SENT_SAVES_A_DAY || sentToday.bytes + size > SENT_BYTES_A_DAY)
      return { status: 503, error: 'the server takes no more saves today: try again tomorrow' };
    sentToday.saves++;
    sentToday.bytes += size;
    const saveKey = body.key.replace(/\.json$/, '.sav.gz');
    r.save = { name: text(body?.name, 120), size, rawSize: rawSize >= 0 ? rawSize : null, key: saveKey, done: false };   // 0: an empty file
    await store.put(body.key, Buffer.from(JSON.stringify(r, null, 1)));
    const presign = sign ?? store.presign;
    if (!direct || !presign) return { direct: false };
    const link = presign('PUT', saveKey, { headers: { 'content-type': 'application/gzip', 'content-length': size } });
    const { 'content-length': _, ...headers } = link.headers;    // the browser sets the length of the body itself
    return { direct: true, url: link.url, headers: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, String(v)])) };
  }

  // The save of a sent report through this server ({ key, token }), after saveLink announced it: for a page that the
  // store does not let in. read() gives its packed bytes; it is called only once the report, its token and the length
  // (the request's) match what was announced, so a request that would not be taken holds no memory.
  async function saveBody(body, read, length) {
    const { r, status, error } = await sentReport(body?.key, body?.token);
    if (!r) return { status, error };
    if (!r.save) return { status: 400, error: 'no save was announced' };
    if (length !== r.save.size) return { status: 400, error: `the save was announced as ${r.save.size} bytes, packed` };
    const got = await read();                           // its bytes, or the file on disk it went to ({ path, size, sha256 })
    const size = got.path ? got.size : got.length;
    if (size !== r.save.size) return { status: 400, error: `the save came with ${size} of its ${r.save.size} bytes` };
    await (store.putFile ?? store.put)(r.save.key, got, 'application/gzip');
    return finishSave(body.key, r, size);
  }

  // The save reached the store ({ key, token }): the report says so, and its token goes.
  async function saveDone(body) {
    const { r, status, error } = await sentReport(body?.key, body?.token);
    if (!r) return { status, error };
    if (!r.save) return { status: 400, error: 'no save was announced' };
    const h = await store.head(r.save.key);
    if (!h) return { status: 404, error: 'the save did not reach the store' };
    return finishSave(body.key, r, h.size);
  }

  // The save is in the store: the report says so, and its token goes.
  async function finishSave(key, r, size) {
    r.save = { ...r.save, size, done: true };
    delete r.token;
    await store.put(key, Buffer.from(JSON.stringify(r, null, 1)));
    const listed = data.reports.find((x) => x.key === key);
    if (listed) { listed.save = { name: r.save.name, size, rawSize: r.save.rawSize }; dirty = true; }
    notices.get(key)?.go({ name: r.save.name, size, rawSize: r.save.rawSize, done: true });
    return { status: 200, ok: true, size };
  }

  // A player's answer to the question about the statistics (stats.js): a count of the day, nothing of the player.
  async function choice(allowed) {
    await ready;
    const t = now();
    rollDay(t);
    const d = dayOf(day(t));
    d[allowed ? 'allowed' : 'declined'] = (d[allowed ? 'allowed' : 'declined'] ?? 0) + 1;
    dirty = true;
  }

  // How a visit ended, told by the next one (visitend.js): counts of the day, with no id. ua: for the system alone. address: the sender's
  // (yearlink.mjs addressKey), for the limit in memory only. False: not counted.
  let endsDay = '', endsBy = new Map();
  async function ended(body, ua = '', address = '', { libraryName = () => null } = {}) {
    await ready;
    const t = now(), names = endCounts(body, { system: browserOf(ua).split(' · ')[1], libraryName });
    if (!names.length) return false;
    rollDay(t);
    if (endsDay !== day(t)) { endsDay = day(t); endsBy = new Map(); }
    const had = endsBy.get(address) ?? 0;
    if (had >= ENDS_AN_ADDRESS_A_DAY || (!had && endsBy.size >= 50000)) return false;
    endsBy.set(address, had + 1);
    const ends = (dayOf(day(t)).ends ??= {});
    for (const k of names) if (k in ends || Object.keys(ends).length < END_KEYS_A_DAY) ends[k] = (ends[k] ?? 0) + 1;
    dirty = true;
    return true;
  }

  // A browser moved its saves to the new address (move.js): counts of the day, nothing of the player.
  async function moved({ saves = 0 } = {}) {
    await ready;
    const t = now();
    rollDay(t);
    const d = dayOf(day(t));
    const n = Math.floor(Number(saves));
    d.moved = (d.moved ?? 0) + 1;
    d.movedSaves = (d.movedSaves ?? 0) + (Number.isFinite(n) && n > 0 ? Math.min(n, 10000) : 0);
    dirty = true;
  }

  // The browser's reports (POST /api/crash, application/reports+json): an array of { type, age, url, user_agent, body }.
  // Only crash, intervention and deprecation. A crash keeps its reason (oom, unresponsive or none), the page's path, the
  // browser and system, when it happened (now - age) and release (this server's, when the report came; engine:
  // ?engine= of the address, asyncify or jspi), in the list `crashes`. A deprecation or an intervention is only counted,
  // by its id and the day (browserNotes): a browser sends one for each page load that uses such a feature, and they
  // must not push the crashes out (review C182). address: the sender's (yearlink.mjs addressKey), for its own limit in
  // memory only. A batch is taken whole or not at all, so the browser's retry of a refused one counts once (review
  // C183). { taken } or { error, status }.
  async function crash(list, release = null, address = '') {
    await ready;
    if (!Array.isArray(list) || !list.length || list.length > 20) return { error: 'an array of 1 to 20 reports', status: 400 };
    const t = now(), minute = Math.floor(t / 60e3), d = day(t);
    if (crashCount.minute !== minute) crashCount = { ...crashCount, minute, n: 0 };
    if (crashCount.day !== d) crashCount = { ...crashCount, day: d, dayN: 0 };
    if (addressMinute !== minute) { byAddress.clear(); addressMinute = minute; }
    if (addressDay !== d) { crashesByAddress.clear(); addressDay = d; }
    const crashes = [], notes = [];
    for (const r of list) {
      if (!r || typeof r !== 'object' || !CRASH_TYPES.includes(r.type) || typeof r.url !== 'string' || typeof r.user_agent !== 'string') continue;
      let u;
      try { u = new URL(r.url); } catch { continue; }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
      const age = Number(r.age ?? 0);
      if (!Number.isFinite(age) || age < 0 || age > MAX_CRASH_AGE) continue;
      const body = r.body && typeof r.body === 'object' ? r.body : {};
      if (r.type !== 'crash') {
        if (/^[\w.-]{1,60}$/.test(String(body.id ?? ''))) notes.push(`${r.type}\n${body.id}`);
        continue;
      }
      const engine = u.searchParams.get('engine');
      const at = t - age;
      // Whether the tab was on screen (the owner, 17 December 2026): visible or hidden only.
      const visibility = body.visibility_state === 'visible' || body.visibility_state === 'hidden' ? body.visibility_state : null;
      crashes.push({ at: new Date(at).toISOString(), type: 'crash', reason: CRASH_REASONS.includes(body.reason) ? body.reason : null, path: text(u.pathname, 100),
        browser: browserOf(r.user_agent), ...(release ? { release: text(release, 40) } : {}), ...(engine === 'asyncify' || engine === 'jspi' ? { engine } : {}),
        ...(visibility ? { visibility } : {}), ...crashWordsIn(body), ...tagged,       // the page's own fixed words (crashword.js)
        key: `${at}-${randomBytes(4).toString('hex')}` });
    }
    if (!crashes.length && !notes.length) return { error: 'no report of type crash, intervention or deprecation (with an id), of the last hour', status: 400 };
    const fromThere = byAddress.get(address) ?? 0, crashedThere = crashesByAddress.get(address) ?? 0;
    if (fromThere + crashes.length + notes.length > REPORTS_AN_ADDRESS || crashedThere + crashes.length > CRASHES_AN_ADDRESS_A_DAY
      || crashCount.n + crashes.length > CRASHES_A_MINUTE || crashCount.dayN + crashes.length > CRASHES_A_DAY) {
      return { error: 'too many reports: try later', status: 429 };
    }
    if (byAddress.size < 10000 || byAddress.has(address)) byAddress.set(address, fromThere + crashes.length + notes.length);
    if (crashes.length && (crashesByAddress.size < 50000 || crashesByAddress.has(address))) crashesByAddress.set(address, crashedThere + crashes.length);
    data.crashes.unshift(...crashes.reverse());
    data.crashes.length = Math.min(data.crashes.length, KEEP_CRASHES);
    crashCount.n += crashes.length; crashCount.dayN += crashes.length;
    const today = (data.browserNotes ??= {})[d] ??= {};
    for (const k of notes) if (k in today || Object.keys(today).length < NOTE_IDS_A_DAY) today[k] = (today[k] ?? 0) + 1;
    dirty = true;
    return { taken: crashes.length + notes.length };
  }

  // The crash report of each sudden stop, where one fits: the same browser and system, its time within
  // CRASH_JOIN_BEFORE before to CRASH_JOIN_AFTER after the visit was last alive; the nearest, each crash once.
  // key -> the crash (its reason: 'oom', 'unresponsive', or null: Chrome said none; its visibility, when told).
  function crashOfStops(reports) {
    const crashes = (data.crashes ?? []).filter((c) => c.type === 'crash').map((c) => ({ ...c, t: Date.parse(c.at) }));
    const used = new Set(), out = new Map();
    for (const r of reports) {
      if (!r.aliveAt) continue;
      let best = null;
      for (const c of crashes) {
        if (used.has(c.key) || c.browser !== r.browser || c.t < r.aliveAt - CRASH_JOIN_BEFORE || c.t > r.aliveAt + CRASH_JOIN_AFTER) continue;
        if (!best || Math.abs(c.t - r.aliveAt) < Math.abs(best.t - r.aliveAt)) best = c;
      }
      if (best) { used.add(best.key); out.set(r.key, best); }
    }
    return out;
  }

  // The browser's reports of the last 30 days by type and reason, most first: [{ type, reason, n, last, words? }] (words: what the page
  // was doing, [{ text, n }], crashword.js) (last: a
  // crash's time; a deprecation's or intervention's day).
  function crashCounts() {
    const since = new Date(now() - 30 * 86400e3).toISOString(), by = new Map();
    const add = (type, reason, n, at, word = '') => {
      const k = `${type}\n${reason ?? ''}`;
      const g = by.get(k) ?? { type, reason: reason ?? null, n: 0, last: at };
      g.n += n; if (at > g.last) g.last = at;
      if (word) { const w = (g.words ??= []).find((x) => x.text === word); if (w) w.n += n; else g.words.push({ text: word, n }); }
      by.set(k, g);
    };
    for (const c of data.crashes ?? []) if (c.at >= since) add(c.type, c.reason, 1, c.at, crashWordText(c));
    for (const [d, counts] of Object.entries(data.browserNotes ?? {})) {
      if (d < since.slice(0, 10)) continue;
      for (const [k, n] of Object.entries(counts)) { const [type, id] = k.split('\n'); add(type, id, n, d); }
    }
    for (const g of by.values()) g.words?.sort((a, b) => b.n - a.n);
    return [...by.values()].sort((a, b) => b.n - a.n || (a.type < b.type ? -1 : 1));
  }

  // A report file for the admin page; a sent save comes with a link to get it (an hour).
  async function reportFile(key) {
    if (!REPORT_KEY.test(key) || !store) return null;
    const buf = await store.get(key);
    if (!buf) return null;
    const { token, ...r } = JSON.parse(buf.toString());
    // An automatic report stored before a pattern of redact.js was there is shown without the names too.
    if (!r.sent) { r.message = withoutNames([r.message ?? ''])[0]; if (Array.isArray(r.log)) r.log = withoutNames(r.log); }
    if (r.save?.done && store.presign) r.saveUrl = store.presign('GET', r.save.key, { expires: 3600 }).url;
    return r;
  }

  // The files of the reports that two machines change at once (sharedfile.mjs: no change is lost). The day of a report's
  // key, or a time, before which an entry goes with the reports.
  const oldest = () => new Date(now() - REPORT_DAYS * 86400000).toISOString();
  const dayOfKey = (k) => /^reports\/(\d{4}-\d{2}-\d{2})\//.exec(k)?.[1] ?? '';
  // The state of each report on its own (the admin's: Errors tab, or the support token), in two files. reports/states.json
  // { key: { state, by, at } }, a report set back to Open taken out, is as it was before the causes: the server of before may
  // run beside this one on the same store (the live site while the preview has a newer one), and it writes the lines it changes
  // whole. What it does not know is in reports/history.json { key: [{ state, by, at, cause? }] }, the newest last, which only
  // servers from here on write. causestate.mjs ownState reads the two together. A state set for a whole cause is written for
  // its listed reports too (cause: its id), so the server of before shows it.
  const pruneKeys = (all) => {
    const from = oldest().slice(0, 10);
    for (const k of Object.keys(all)) if (dayOfKey(k) < from) delete all[k];
  };
  const statesFile = sharedFile({ store, key: STATES, name: 'states', log, now, prune: pruneKeys });
  const historyFile = sharedFile({ store, key: HISTORY, name: 'history of the states', log, now, prune: pruneKeys });
  // The states of whole causes: reports/causes.json { id: { history: [{ state, at, by, fix?, auto? }], told? } }
  // (causestate.mjs; told: tellBack).
  const causesFile = sharedFile({ store, key: CAUSES, name: 'causes', log, now, prune: (all) => {
    for (const id of Object.keys(all)) if (!Object.hasOwn(data.causes, id) && !(all[id].history?.at(-1)?.at >= oldest())) delete all[id];
  } });
  const versionsFile = sharedFile({ store, key: VERSIONS, name: 'versions', log, now });
  // The version this server runs, once: without a store that answers it is tried again at the next flush.
  let versionNoted = !version?.release;
  async function noteVersion() {
    if (versionNoted) return;
    versionNoted = await versionsFile.change((all) => addVersion(all, version, channel, now())).catch((e) => { log(`stats: versions not written: ${e.message}`); return false; });
  }
  // The main site's version, from the preview: every MAIN_MS, and before a fix is named (now true: at most once a minute).
  let mainAsked = -Infinity;
  async function noteMain(soon = false) {
    if (!mainVersion || channel !== 'preview' || now() - mainAsked < (soon ? 60e3 : MAIN_MS)) return;
    mainAsked = now();
    try {
      const v = await mainVersion();
      if (v) await versionsFile.change((all) => addVersion(all, v, 'live', now()));
    } catch (e) { log(`stats: the main site's version is not known: ${e.message}`); }
  }
  // The versions of the main site, the newest first, with what is counted of each (countBy) in the last VERSION_DAYS days, and the
  // BEFORE_DAYS whole days before the newest one's first, of every version: what is usual. A version whose engines ran before
  // (a change of the page only) is not told apart: its counts are with the version that brought them.
  function byVersion(versions, persons) {
    const from = day(now() - VERSION_DAYS * 86400e3), days = Object.entries(data.days).filter(([k]) => k >= from), taken = new Set();
    const rows = versions.filter((v) => v.live).sort((a, b) => a.live - b.live).map((v) => {
      const mine = Object.entries(v.engines ?? {}).map(([how, e]) => `${how} ${e}`).filter((e) => !taken.has(e) && taken.add(e));
      const sum = (f) => days.reduce((n, [, d]) => n + mine.reduce((m, e) => m + (d.by?.[e]?.[f] ?? 0), 0), 0);
      return { release: v.release, game: v.game, live: v.live, visits: sum('visits'), games: sum('games'), reports: sum('reports'), stops: sum('stops'), people: persons.filter((p) => mine.includes(p.engine)).length };
    }).filter((v) => v.visits || v.reports).reverse().slice(0, 4);
    if (!rows.length) return { versions: [], before: null };
    const first = day(rows[0].live), usual = Object.entries(data.days).filter(([k]) => k < first && k >= day(rows[0].live - BEFORE_DAYS * 86400e3));
    const all = (f) => usual.reduce((n, [, d]) => n + (d[f] ?? 0), 0);
    return { versions: rows, before: usual.length ? { days: usual.length, visits: all('sessions'), reports: all('reports') } : null };
  }
  // The versions for the admin's "fixed in": the ones that run now, then the newest first.
  async function versionList() {
    const seen = (v) => Math.max(v.live ?? 0, v.preview ?? 0);
    const { list = [], runs = {} } = await versionsFile.read(), on = (v) => Object.keys(runs).filter((c) => runs[c].release === v.release).sort();
    // runs: the sites that run it now, 'live' and 'preview'.
    return [...list].sort((a, b) => on(b).length - on(a).length || seen(b) - seen(a)).slice(0, 20).map((v) => ({ ...v, ...(on(v).length ? { runs: on(v) } : {}) }));
  }
  // The site's version a report says it came from: its own field, or what report.js says of the page.
  function releaseIn(body, where) {
    const release = /^[0-9a-f]{12}$/.exec(String(body?.release ?? ''))?.[0] ?? /\bpage ([0-9a-f]{12})\b/.exec(where ?? '')?.[1];
    return release ? { release } : {};
  }
  function countCause(cause, d) {
    if (cause.kind === 'note') return;                     // each its own
    const days = ((data.causes ??= {})[cause.id] ??= { days: {} }).days;
    days[d] = (days[d] ?? 0) + 1;
  }

  // Reports to a state: the history first, then states.json as the server of before writes it. false: not written.
  async function setOwn(keys, state, by, at = new Date(now()).toISOString(), cause = null) {
    const line = { state, by: String(by ?? ''), at }, before = {};
    let st;
    try { st = await statesFile.fresh(); } catch (e) { log(`stats: states not read, not changed: ${e.message}`); return false; }
    const kept = await historyFile.change((all) => {
      for (const key of keys) {
        const { own, past } = ownState(Object.hasOwn(st, key) ? st[key] : null, Object.hasOwn(all, key) ? all[key] : []);
        all[key] = [...past, ...(own ? [own] : []), { ...line, ...(cause ? { cause } : {}) }].slice(-MAX_HISTORY);
      }
      return true;
    });
    if (!kept) return false;
    const done = await statesFile.change((all) => {
      for (const key of keys) {
        before[key] = Object.hasOwn(all, key) ? all[key] : null;
        if (state === 'open') delete all[key]; else all[key] = { ...line };
      }
      return true;
    });
    if (done && store && settleMs) setTimeout(() => settle(before, line), settleMs).unref?.();
    return done;
  }
  // A server of before writes states.json without a look whether it changed since its read, so its write may put back what
  // was there before ours. A moment later: a line that is as it was before the change, and not changed since, is set again.
  async function settle(before, line) {
    try {
      const h = await historyFile.fresh();
      await statesFile.change((all) => {
        let changed = false;
        for (const [key, was] of Object.entries(before)) {
          const is = Object.hasOwn(all, key) ? all[key] : null, want = line.state === 'open' ? null : line;
          if (h[key]?.at(-1)?.at !== line.at || !same(is, was) || same(is, want)) continue;
          if (want) all[key] = { ...want }; else delete all[key];
          changed = true;
        }
        return changed;
      });
    } catch (e) { log(`stats: states not looked at again: ${e.message}`); }
  }
  // The states that are not Open, by report (states.json as it is).
  const states = () => statesFile.read();
  async function setState(key, state, by) {
    if (!REPORT_STATES.includes(state)) return { error: 'a state: open, fixed, nofix, notneeded, feature or claude' };
    if (!REPORT_KEY.test(String(key)) || (!data.reports.some((r) => r.key === key) && !(store && await store.get(key)))) return { error: 'no such report', status: 404 };
    const done = await setOwn([key], state, by);
    return done ? { key, state } : { error: 'the states could not be read; try again', status: 503 };
  }

  // Several reports to one state at once (the Errors tab's selection): one read and one write of the file. { saved:
  // [key], failed: [{ key, error }] }; a key that is no report is refused alone, the others are saved.
  async function setStates(keys, state, by) {
    if (!REPORT_STATES.includes(state)) return { error: 'a state: open, fixed, nofix, notneeded, feature or claude' };
    if (!Array.isArray(keys) || !keys.length || keys.length > MAX_STATES_AT_ONCE) return { error: `keys: 1 to ${MAX_STATES_AT_ONCE} reports` };
    const saved = [], failed = [];
    for (const key of [...new Set(keys.map(String))]) {
      if (REPORT_KEY.test(key) && (data.reports.some((r) => r.key === key) || (store && await store.get(key).catch(() => null)))) saved.push(key);
      else failed.push({ key, error: 'no such report' });
    }
    if (!saved.length) return { saved, failed };
    const done = await setOwn(saved, state, by);
    return done ? { state, saved, failed } : { error: 'the states could not be read; try again', status: 503 };
  }

  // A whole cause to a state: every report of it takes it, those that come later too, until one is set on its own. fixedIn,
  // with fixed only: 'live', 'preview', 'next', or a version the site has run (causestate.mjs fixOf). A class with no cause known (sudden
  // stops, a crash with no address) takes none: its reports may be of several faults.
  // key: a report of the cause, for one the other machine took a moment ago, which is not in this one's list yet.
  async function setCause(id, state, by, fixedIn = null, key = null) {
    if (!REPORT_STATES.includes(state)) return { error: 'a state: open, fixed, nofix, notneeded, feature or claude', status: 400 };
    if (fixedIn && state !== 'fixed') return { error: 'fixedIn goes with the state fixed', status: 400 };
    let row = CAUSE_ID.test(String(id)) ? (await causes()).find((c) => c.id === id) : null;
    if (!row && store && CAUSE_ID.test(String(id)) && REPORT_KEY.test(String(key))) {
      const buf = await store.get(key).catch(() => null), c = buf ? causeOf({ ...JSON.parse(buf.toString()), key }) : null;
      if (c?.id === id) row = { ...c, listed: 1 };
    }
    if (!row) return { error: 'no such cause', status: 404 };
    if (!row.known) return { error: 'no cause is known for these: they may be several faults. Set the reports one by one', status: 400 };
    if (fixedIn) await noteMain(true);
    let versions;
    try { versions = fixedIn ? await versionsFile.fresh() : null; } catch { return { error: 'the versions could not be read; try again', status: 503 }; }
    const { fix, error } = fixOf(fixedIn, versions, version, now());
    if (error) return { error, status: 400 };
    const at = new Date(now()).toISOString();
    const done = await causesFile.change((all) => {
      const entry = { state, at, by: String(by ?? ''), ...(fix ? { fix } : {}) };
      all[id] = { ...all[id], history: [...(all[id]?.history ?? []), entry].slice(-MAX_HISTORY) };
      return true;
    });
    // For its listed reports too, for a server of before; the cause's record is what counts here.
    const keys = data.reports.filter((r) => r.cause?.id === id && r.at <= at).map((r) => r.key);
    if (done && keys.length && !(await setOwn(keys, state, by, at, id).catch(() => false))) log('stats: the state of a cause is not in its reports\' own lines');
    return done ? { cause: id, state, reports: row.listed } : { error: 'the causes could not be read or changed meanwhile; try again', status: 503 };
  }
  // A cause that is fixed opens again when one of these reports came from a version with the fix. It is written down, so it
  // stays open when the report has left the list. Never fails its caller: the lists see it without this too (reportState).
  async function reopen(entries) {
    try {
      const [records, versions] = await Promise.all([causesFile.read(), versionsFile.read()]);
      const back = (all, r) => {
        const { decision, reopened } = decisionOf(Object.hasOwn(all, r.cause.id) ? all[r.cause.id] : null);
        return decision?.state === 'fixed' && !reopened && r.at > decision.at && hasFix(decision.fix, r, versions) === 'has';
      };
      const now = entries.filter((r) => r.cause?.known && back(records, r)).sort((a, b) => (a.at < b.at ? -1 : 1));
      if (now.length) await causesFile.change((all) => {
        let changed = false;
        for (const r of now) {
          if (!back(all, r)) continue;
          const entry = { state: 'open', at: r.at, by: '', auto: true, engine: r.engine, ...(r.release ? { release: r.release } : {}), ...(r.channel ? { channel: r.channel } : {}) };
          all[r.cause.id].history = [...all[r.cause.id].history, entry].slice(-MAX_HISTORY);
          changed = true;
        }
        return changed;
      });
    } catch (e) { log(`stats: a cause not opened again: ${e.message}`); }
    await tellBack();
  }
  // The reports that the other servers took: one from a version with the fix opens its cause too, when there is a fix to look at.
  async function reopenOthers() {
    const fixed = Object.values(await causesFile.read()).map(decisionOf).filter(({ decision, reopened }) => decision?.state === 'fixed' && decision.fix && !reopened);
    const from = fixed.map(({ decision }) => decision.at).sort()[0];
    if (from) { await causeOld(from); await reopen(data.reports.filter((r) => r.at > from)); } else await tellBack();
  }
  // A notice for each cause that came back: one for a cause and the version it came back in, by one server only. The one that
  // writes it down (told, with If-Match) sends it; a server with no webhook leaves it to one that has it. A notice that then
  // does not arrive is not sent again: the admin page shows the cause at the top all the same.
  async function tellBack() {
    if (!notifyBack?.on) return;
    try {
      const from = new Date(now() - BACK_NOTICE_DAYS * 86400e3).toISOString();
      const news = (all) => Object.entries(all).flatMap(([id, c]) => {
        const { reopened: r } = decisionOf(c), in_ = r ? r.release ?? r.engine : null;
        return in_ && r.at >= from && !(c.told ?? []).includes(in_) ? [[id, in_, r]] : [];
      });
      if (!news(await causesFile.read()).length) return;
      let mine = [];
      const done = await causesFile.change((all) => {
        mine = news(all);
        for (const [id, in_] of mine) all[id].told = [...(all[id].told ?? []), in_].slice(-20);
        return mine.length > 0;
      });
      if (!done) return;
      for (const [id, , r] of mine) {
        const what = publicLabel(data.reports.find((x) => x.cause?.id === id)?.cause);
        await notifyBack.notice(`CM 01/02: a fixed error came back: ${what}. ${r.channel === 'preview' ? 'On the preview' : 'On the site'}, in ${r.release ? `version ${r.release}` : `engine ${r.engine}`}.${site ? ` ${site.replace(/\/+$/, '')}/admin#errors` : ''}`);
      }
    } catch (e) { log(`stats: a cause that came back: no notice: ${e.message}`); }
  }

  // The causes of the entries that have none (listed before the causes, or by other rules): from the message, or, when the
  // log can say more, from the report's file, a few files a request. Each is kept in its entry, so it is done once. from:
  // only the reports after this time.
  let causing = null;
  function causeOld(from = '') {
    return causing ??= (async () => {
      const old = data.reports.filter((r) => r.cause?.v !== CAUSE_RULES && r.at > from), later = [];
      const keep = (key, fields) => { const r = data.reports.find((x) => x.key === key); if (r) { Object.assign(r, fields); dirty = true; } };
      for (const r of old) {
        const { needsLog, ...cause } = causeOf(r);
        if (needsLog && store) later.push(r.key); else keep(r.key, { cause });
      }
      await Promise.all(later.slice(0, FILES_FOR_CAUSES).map(async (key) => {
        try {
          const buf = await store.get(key), file = buf ? JSON.parse(buf.toString()) : null, r = file ?? data.reports.find((x) => x.key === key);
          if (r) keep(key, { cause: causeOf({ ...r, log: r.log ?? [], key }), ...releaseIn(r, r.where) });
        } catch (e) { log(`stats: a report not read for its cause: ${e.message}`); }        // the next request tries again
      }));
    })().finally(() => { causing = null; });
  }

  // What was decided of the reports: their states and earlier ones, the causes' states, the versions and the answers.
  async function decisions(fresh = false) {
    const [st, hist, records, versions, ans] = await Promise.all([fresh ? statesFile.fresh() : statesFile.read(), fresh ? historyFile.fresh() : historyFile.read(), fresh ? causesFile.fresh() : causesFile.read(), versionsFile.read(), answers(fresh)]);
    return { st, hist, records, versions, ans };
  }
  // An entry as the admin page shows it, with what was decided of it.
  function rowOf({ cause, ...r }, { st, hist, records, versions, ans }) {
    if (!r.sent) r.message = withoutNames([r.message ?? ''])[0];       // as reportFile shows it
    const c = cause ?? (({ needsLog, ...x }) => ({ ...x, waiting: true }))(causeOf(r));      // its file is read by a later request
    const { own, past } = ownState(Object.hasOwn(st, r.key) ? st[r.key] : null, Object.hasOwn(hist, r.key) ? hist[r.key] : []), record = c.known && Object.hasOwn(records, c.id) ? records[c.id] : null;
    return { ...r, cause: c, ...reportState(r, own, record, versions), ...(past.length ? { past } : {}), ...(ans[r.key] ? { answer: ans[r.key] } : {}) };
  }

  // A report's file as an entry of the list, with its whole note and no log.
  const entryOf = (key, r) => {
    const { needsLog, ...cause } = causeOf({ ...r, log: r.log ?? [], key });
    return { at: r.at, id: r.id, message: r.message, browser: r.browser, engine: r.engine, key, ...(r.sent ? { sent: true, note: r.note ?? '' } : {}),
      ...(r.save?.done ? { save: { name: r.save.name, size: r.save.size, rawSize: r.save.rawSize } } : {}), cause, ...releaseIn(r, r.where),
      ...(r.channel ? { channel: r.channel } : {}), ...(r.game ? { game: r.game } : {}) };
  };
  // The reports of one person in the files themselves, the newest first, also those that left the list: the account's and its
  // browsers', of the last REPORT_DAYS (the admin page, People, All reports). One step of the search: before is where the
  // last one stopped ('' at first), and the answer's before is where this one did, null at the end. looked: the reports
  // passed; read: the files read for it; failed: those that could not be; from: the oldest day looked for. gone(): the page
  // that asked has left. One search at a time on this server, which has the players to serve.
  let finding = false;
  async function personReports(id, { before = '', gone = () => false } = {}) {
    await ready;
    const who = String(id ?? '');
    if (!/^g:[0-9A-Za-z_-]{1,64}$/.test(who) && !(who.startsWith('a:') && ANON.test(who.slice(2)))) return { error: 'id: an account\'s or a browser\'s', status: 400 };
    if (before && !/^reports\/\d{4}-\d{2}-\d{2}\/[a-z0-9.-]*$/.test(before)) return { error: 'before: where the last step stopped', status: 400 };
    if (!store?.list) return { error: 'the reports are not kept on this server', status: 404 };
    if (finding) return { error: 'another search is running: try again in a moment', status: 429 };
    finding = true;
    try {
      const root = data.people[who]?.account ?? who;
      const ids = new Set([who, root, ...Object.values(data.people).filter((p) => p.account === root).map((p) => p.id)]), marks = new Set([...ids].map(markOf));
      const start = Date.now(), from = oldest().slice(0, 10), files = [], n = { looked: 0, read: 0, failed: 0 };
      // The time counts once the step got somewhere, or a day that is slow to list would be asked for without end.
      let moved = false;
      const full = () => gone() || (moved && (n.read > FIND_FILES - 2 * FIND_AT_ONCE || files.length >= FIND_WHOLE || Date.now() - start > FIND_MS));
      // The file, when it is one of the person's; else null.
      const look = async (key) => {
        const mark = markIn(key);
        if (mark && !marks.has(mark)) return null;
        try {
          if (!mark && store.getStart) {
            n.read++;
            const has = ID_IN_FILE.exec((await store.getStart(key, FIND_START))?.toString() ?? '')?.[1];
            if (has !== undefined && !ids.has(has)) return null;
          }
          n.read++;
          const r = await reportFile(key);
          return r && ids.has(r.id) ? entryOf(key, r) : null;            // its log is not kept: a step may find many
        } catch { n.failed++; return null; }                       // the count says it; the next search may read it
      };
      let at = before || `reports/${day(now() + 86400000)}/`, d = before ? dayOfKey(before) : day(now()), end = false;
      if (before.endsWith('/')) d = day(Date.parse(d) - 86400000);           // that day was looked through
      for (; !end; d = day(Date.parse(d) - 86400000)) {
        if (d < from) { end = true; break; }
        if (full()) break;
        const keys = (await store.list(`reports/${d}/`)).map((o) => o.key).filter((k) => REPORT_KEY.test(k) && k < at).sort().reverse();
        let i = 0;
        while (i < keys.length && !full()) {
          // As many as may be read at once; those passed by their names cost nothing.
          const part = [];
          for (; i < keys.length && part.length < FIND_AT_ONCE; i++) { n.looked++; const mark = markIn(keys[i]); if (!mark || marks.has(mark)) part.push(keys[i]); }
          files.push(...(await Promise.all(part.map(look))).filter(Boolean));
          at = keys[i - 1];
          moved = true;
        }
        if (i < keys.length) break;
        at = `reports/${d}/`;
        moved = true;
      }
      const known = files.length ? await decisions() : null;
      const reports = files.map((entry) => rowOf(entry, known));
      return { reports, before: end ? null : at, from, ...n };
    } finally { finding = false; }
  }

  // The reports for the admin page's Errors tab (and the support token): each with its cause, its state (back, again:
  // causestate.mjs reportState), its earlier states and the developer's answer. fresh: throws when the states are not read.
  async function errorsList({ fresh = false } = {}) {
    await ready;
    await causeOld();
    const known = await decisions(fresh), { records } = known;
    const chrome = crashOfStops(data.reports ?? []);
    const rows = (data.reports ?? []).map((r) => ({ ...rowOf(r, known),
      ...(chrome.has(r.key) ? { chrome: chrome.get(r.key).reason ?? 'none', ...(chrome.get(r.key).visibility ? { chromeVisibility: chrome.get(r.key).visibility } : {}),
        ...(crashWordText(chrome.get(r.key)) ? { chromeWord: crashWordText(chrome.get(r.key)) } : {}) } : {}) }))
      .map((r) => { const stop = stopOf(r); return stop ? { ...r, stop } : r; });                      // its group in Admin (stopgroups.mjs)
    // Seen to be back, and not written down yet (another server took the report, or the write failed): now, or it would be
    // Fixed again once the report has left the list.
    const lost = rows.filter((r) => r.back && !decisionOf(records[r.cause.id]).reopened);
    if (lost.length) await reopen(lost);
    return rows;
  }
  // The reports in one state, the newest first: the list's, and those set to it on their own that have left the list (older: true),
  // OLDER_OF_STATE of them at most, from their files. Open is no stored state: the list's only. A file is read once and
  // its entry kept, for a report that is done does not change; one that is gone or not read is passed.
  const olderEntries = new Map();
  async function errorsOfState(state, { fresh = false } = {}) {
    const rows = (await errorsList({ fresh })).filter((r) => r.state === state);
    if (state === 'open' || !store) return rows;
    const known = await decisions(fresh), listed = new Set(data.reports.map((r) => r.key)), from = oldest().slice(0, 10), older = [];
    const keys = Object.keys(known.st).filter((k) => known.st[k].state === state && !listed.has(k) && REPORT_KEY.test(k) && dayOfKey(k) >= from).sort().reverse();
    for (let i = 0; i < keys.length && older.length < OLDER_OF_STATE; i += FIND_AT_ONCE) {
      const got = await Promise.all(keys.slice(i, i + FIND_AT_ONCE).map(async (key) => {
        if (!olderEntries.has(key)) {
          const r = await reportFile(key).catch(() => null);
          if (!r) return null;
          if (olderEntries.size >= 4 * OLDER_OF_STATE) olderEntries.delete(olderEntries.keys().next().value);
          olderEntries.set(key, entryOf(key, r));
        }
        return rowOf(olderEntries.get(key), known);
      }));
      older.push(...got.filter((r) => r?.state === state).map((r) => ({ ...r, older: true })));
    }
    return [...rows, ...older.slice(0, OLDER_OF_STATE)].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }
  // The causes of the listed reports, for the admin (causestate.mjs causeRows). list: an errorsList at hand.
  async function causes(list = null) {
    const rows = list ?? await errorsList();
    return causeRows(rows, data.causes ?? {}, await causesFile.read(), (id) => data.people[id]?.account ?? id);
  }

  // The developer's answers to reports (web/README.md, "Answers to reports"): reports/answers.json { id: [{ key, text, at,
  // seen }] }, by the id the report itself carries (g:<sub> for an account, a:<uuid> for a browser), so an answer reaches
  // only the page that holds that id. The text is the admin's, as written (no personal data: the admin box says so).
  const answersFile = sharedFile({ store, key: ANSWERS, name: 'answers', log, now, prune: (all) => pruneAnswers(all) });
  // The last 90 days (as the reports), the newest ANSWERS_A_PLAYER an id.
  function pruneAnswers(all) {
    const from = oldest();
    for (const id of Object.keys(all)) {
      all[id] = all[id].filter((a) => a.at >= from).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, ANSWERS_A_PLAYER);
      if (!all[id].length) delete all[id];
    }
  }
  // { key: { text, at, seen } } for the admin's list. by: only 'support'; an administrator's address stays in the file.
  async function answers(fresh = false) {
    const out = {};
    for (const list of Object.values(await (fresh ? answersFile.fresh() : answersFile.read()))) for (const { key, text, at, seen, emailed, by } of list) out[key] = { text, at, seen, ...(emailed ? { emailed } : {}), ...(by === SUPPORT ? { by } : {}) };
    return out;
  }
  // The admin's answer to a report (key); an empty text takes it away. A new text is unseen again; the same one stays as it is.
  // emailed: when an email with it went last (answermail.mjs). own: only where there is no answer, or one by the same (the support
  // token's, which never writes over the admin's); must: only over one that is there still. An admin's taking away is noted first, so the
  // support token never writes that one again (supportAnswer).
  async function setAnswer(key, textIn, by, { own = false, must = false } = {}) {
    const t = cleanAnswer(textIn);
    if (t.length > MAX_ANSWER) return { error: `an answer may have ${MAX_ANSWER} characters at most`, status: 400 };
    if (!REPORT_KEY.test(String(key)) || !store && !data.reports.some((r) => r.key === key)) return { error: 'no such report', status: 404 };
    let id = data.reports.find((r) => r.key === key)?.id;
    if (store) {
      const buf = await store.get(key).catch(() => null);
      if (!buf) return { error: 'no such report', status: 404 };
      id = JSON.parse(buf.toString()).id;
    }
    if (!/^g:[0-9A-Za-z_-]{1,64}$/.test(String(id)) && !(String(id).startsWith('a:') && ANON.test(String(id).slice(2)))) {
      return { error: 'this report has no player id: an answer cannot reach anyone', status: 400 };
    }
    if (!t && !own && await supportEntry(key, ['ok'], (e) => { e.taken = true; return 'ok'; }) !== 'ok') return { error: 'the answers could not be read or changed meanwhile; try again', status: 503 };
    let entry = null, taken = false;
    const done = await answersFile.change((all) => {
      const had = (all[id] ?? []).find((a) => a.key === key);
      taken = own && (had ? had.by !== by : must);
      if (taken) return false;
      const list = (all[id] ?? []).filter((a) => a.key !== key);
      entry = !t ? null : had?.text === t ? had : { key, text: t, at: new Date(now()).toISOString(), seen: false, by: String(by ?? ''), ...(had?.emailed ? { emailed: had.emailed } : {}), ...(had?.mailing ? { mailing: had.mailing } : {}) };
      if (entry) list.push(entry);
      all[id] = list;
      return true;
    });
    if (!done) return { error: 'the answers could not be read or changed meanwhile; try again', status: 503 };
    if (taken) return { error: 'an admin answered this report or took the answer back meanwhile: that stays', status: 409 };
    return { key, answer: entry && { text: entry.text, at: entry.at, seen: entry.seen, ...(entry.emailed ? { emailed: entry.emailed } : {}) } };
  }
  // The email of an answer (answermail.mjs). mailClaim: the answer to send, marked as on its way, so two presses or two servers
  // send one; null when it is gone or on its way. mailDone: the mark goes; sent: with the time, which it returns.
  const changeAnswer = async (key, fn) => {
    let out = null;
    const done = await answersFile.change((all) => {
      const a = Object.values(all).flat().find((x) => x.key === key);
      out = a ? fn(a) : null;
      return out !== null;
    });
    return done ? out : null;
  };
  const mailClaim = (key) => changeAnswer(key, (a) => (now() - Date.parse(a.mailing ?? 0) < MAIL_CLAIM_MS ? null : (a.mailing = new Date(now()).toISOString(), { text: a.text, site: a.by === SUPPORT })));
  const mailDone = async (key, sent) => {
    const at = new Date(now()).toISOString();
    if (await changeAnswer(key, (a) => { delete a.mailing; if (sent) a.emailed = at; return true; }) === null && sent) log('stats: an answer went by email, but that was not written down');
    return at;
  };
  // What the support token did (answermail.mjs bySupport), and what an admin took back: { [report's key]: { at, done?, saves?: { [day]: n },
  // mailed?, taken? } }, no player. It outlives the answer, so that one taken back is not written again. Two servers count together. As
  // long as such a report can be answered.
  const supportFile = sharedFile({ store, key: SUPPORT_ANSWERS, name: 'answers of the support token', log, now,
    prune: (all) => { const from = supportFrom(); for (const k of Object.keys(all)) if (all[k].at < from) delete all[k]; } });
  const supportFrom = () => new Date(now() - SUPPORT_DAYS * 86400000).toISOString();
  // The report it may answer, or { error, status }: one the player sent, or the page with an error box that stopped the game (loader.js
  // fail()). Not a sudden stop: that is a guess of the next visit, and the player may have closed the tab.
  async function supportReport(key) {
    const r = typeof key === 'string' && REPORT_KEY.test(key) ? await reportFile(key).catch(() => null) : null;
    if (!r) return { error: 'no such report', status: 404 };
    if (!r.sent && r.where !== 'fail') return { error: 'only a report that the player sent, or an error that stopped the game', status: 403 };
    if (!(r.at >= supportFrom())) return { error: `only a report of the last ${SUPPORT_DAYS} days`, status: 403 };
    return { ok: true };
  }
  // One change of its entry of a report. fn(entry, all) says what came of it: a word of `write` is written down. 'failed': it was not.
  async function supportEntry(key, write, fn) {
    let out = 'failed';
    const at = new Date(now()).toISOString();
    const done = await supportFile.change((all) => {
      const entry = { ...all[key], at };
      out = fn(entry, all, at.slice(0, 10));
      if (write.includes(out)) all[key] = entry;
      return write.includes(out);
    }).catch(() => false);
    return done ? out : 'failed';
  }
  // The support token's answer to a report, saved: { answer } or { error, status }. Only where nobody answered, or over its own that no admin
  // edited; never where an admin took one back, whoever wrote it. SUPPORT_SAVES_A_DAY new or changed ones a day, counted before they are saved.
  async function supportAnswer(key, text) {
    const taken = { error: 'an admin took the answer to this report back: it stays away', status: 409 }, unread = { error: 'the answers could not be read or changed; try again', status: 503 };
    let had;
    try { had = (await answers(true))[key]; } catch { return unread; }
    if (had && had.by !== SUPPORT) return { error: 'the owner answered this report: that answer stays', status: 409 };
    const same = had?.text === text;
    const may = await supportEntry(key, same ? [] : ['ok'], (e, all, today) => {
      if (e.taken || (e.done && !had)) return 'taken';            // gone: also one that a version of before this took back
      if (same) return 'ok';
      if (Object.values(all).reduce((n, x) => n + (x.saves?.[today] ?? 0), 0) >= SUPPORT_SAVES_A_DAY) return 'limit';
      e.saves = { ...e.saves, [today]: (e.saves?.[today] ?? 0) + 1 };
      return 'ok';
    });
    if (may === 'taken') return taken;
    if (may === 'limit') return { error: `${SUPPORT_SAVES_A_DAY} answers a day at most: nothing was saved; try again tomorrow (UTC)`, status: 429 };
    if (may !== 'ok') return unread;
    const r = await setAnswer(key, text, SUPPORT, { own: true, must: Boolean(had) });
    if (r.error) return r;
    // Taken back meanwhile, where there was no answer of the token's to miss: what was just written goes again.
    const noted = await supportEntry(key, ['ok'], (e) => (e.taken ? 'taken' : (e.done = true, 'ok')));
    if (noted === 'ok') return r;
    if (noted !== 'taken') return { error: 'the answer is saved, but that was not written down: send the same again', status: 503 };      // it stays (review C373)
    await setAnswer(key, '', SUPPORT, { own: true });
    return taken;
  }
  // Its email of a report, written down before it goes: 'ok', 'already' (one went, or may have gone), 'limit' (of the day) or
  // 'failed' (not written, so not sent). supportRelease: the mail service refused it, so it may be tried again.
  const supportClaim = (key) => supportEntry(key, ['ok'], (e, all, today) => {
    if (e.mailed) return 'already';
    if (Object.values(all).filter((x) => x.mailed?.startsWith(today)).length >= SUPPORT_MAILS_A_DAY) return 'limit';
    e.mailed = e.at;
    return 'ok';
  });
  const supportRelease = (key) => supportEntry(key, ['ok'], (e) => { delete e.mailed; return 'ok'; });
  const noMailFile = sharedFile({ store, key: NO_MAIL, name: 'who stopped emails with answers', log, now });
  // Read fresh before each email: a stop counts at once. Not read: as stopped, for no email goes on a guess.
  const mailStopped = async (sub) => { try { return Object.hasOwn(await noMailFile.fresh(), `g:${sub}`); } catch { return true; } };
  const mailStops = async () => Object.keys(await noMailFile.fresh()).map((id) => id.slice(2));
  const mailStop = (sub, stop) => noMailFile.change((all) => {
    if (Object.hasOwn(all, `g:${sub}`) === stop) return false;
    if (stop) all[`g:${sub}`] = new Date(now()).toISOString(); else delete all[`g:${sub}`];
    return true;
  });
  // The answers of these ids (the page's own: its account, its browser), the newest first. site: written with the support token, not
  // by the developer.
  async function answersOf(ids) {
    const all = await answersFile.read(), out = [];
    for (const id of new Set(ids)) if (id && Object.hasOwn(all, id)) for (const { key, text, at, seen, by } of all[id]) out.push({ key, text, at, seen, ...(by === SUPPORT ? { site: true } : {}) });
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }
  // The reports these ids sent themselves (Help, Your reports), the newest first: when, the start of the player's own text (the
  // note, else the box's message), how it stands in a player's terms, and when it was answered. Nothing else of the report:
  // no key, no cause, no one's name. An automatic report is not one they sent.
  async function sentBy(ids) {
    const own = new Set(ids.filter(Boolean));
    const status = (r) => (r.state === 'fixed' ? (r.soon ? 'next' : 'fixed') : r.state === 'feature' ? 'idea' : r.state === 'nofix' || r.state === 'notneeded' ? 'closed' : 'received');
    return (await errorsList()).filter((r) => r.sent && own.has(r.id)).slice(0, MAX_OWN)
      .map((r) => ({ at: r.at, text: r.note || (r.message === NO_BOX ? '' : r.message), status: status(r), ...(r.answer ? { answered: r.answer.at } : {}) }));
  }
  // The page showed these answers: seen, for its own ids only.
  async function markSeen(ids, keys) {
    const want = new Set(keys.map(String));
    return answersFile.change((all) => {
      let changed = false;
      for (const id of new Set(ids)) for (const a of (id && Object.hasOwn(all, id) ? all[id] : [])) if (want.has(a.key) && !a.seen) { a.seen = true; changed = true; }
      return changed;
    });
  }

  // An account that was deleted: its record goes, and its browsers no longer point at it; its answers go.
  async function forget(sub) {
    await ready;
    const id = `g:${sub}`;
    await answersFile.change((all) => { if (!Object.hasOwn(all, id)) return false; delete all[id]; return true; }).catch(() => {});
    await mailStop(sub, false).catch(() => {});
    delete data.people[id];
    for (const p of Object.values(data.people)) if (p.account === id) delete p.account;
    dirty = true;
  }

  function prune(t) {
    const oldest = t - KEEP_DAYS * 86400000, oldestDay = day(oldest);
    for (const [id, p] of Object.entries(data.people)) if (p.last < oldest) delete data.people[id];
    for (const k of Object.keys(data.days)) if (k < oldestDay) delete data.days[k];
    const oldestSent = day(t - SENT_DAYS * 86400000);
    for (const [k, d] of Object.entries(data.days)) if (k < oldestSent) { delete d.sent; delete d.asked; }
  }

  // Report files older than REPORT_DAYS go, once a day.
  async function pruneReports(t) {
    if (!store?.list || !store?.delete || t - prunedReports < 86400000) return 0;
    prunedReports = t;
    const oldest = day(t - REPORT_DAYS * 86400000);
    let n = 0;
    try {
      for (const o of await store.list('reports/')) {
        const d = /^reports\/(\d{4}-\d{2}-\d{2})\//.exec(o.key)?.[1];
        if (d && d < oldest) { await store.delete(o.key); n++; }
      }
    } catch (e) { log(`stats: old reports not removed: ${e.message}`); }
    data.reports = data.reports.filter((r) => r.at.slice(0, 10) >= oldest);
    data.crashes = (data.crashes ?? []).filter((c) => c.at.slice(0, 10) >= oldest);
    for (const d of Object.keys(data.browserNotes ?? {})) if (d < oldest) delete data.browserNotes[d];
    // Answers older than the reports go too (the file keeps the last 90 days).
    const cut = new Date(t - REPORT_DAYS * 86400000).toISOString();
    await answersFile.change((all) => Object.values(all).some((list) => list.some((a) => a.at < cut))).catch((e) => log(`stats: old answers not removed: ${e.message}`));
    await supportFile.change((all) => Object.values(all).some((x) => x.at < supportFrom())).catch((e) => log(`stats: old answers not removed: ${e.message}`));
    // Their states go with them (the state, who set it and when).
    try {
      for (const f of [statesFile, historyFile]) await f.change((all) => Object.keys(all).some((k) => dayOfKey(k) < oldest));
      for (const [id, c] of Object.entries(data.causes ??= {})) {
        for (const d of Object.keys(c.days)) if (d < oldest) { delete c.days[d]; dirty = true; }
        if (!Object.keys(c.days).length) delete data.causes[id];
      }
      const last = (c) => Object.keys(c.days).sort().at(-1);
      for (const [id] of Object.entries(data.causes).sort(([, a], [, b]) => (last(a) < last(b) ? 1 : -1)).slice(KEEP_CAUSES)) { delete data.causes[id]; dirty = true; }
      const listed = new Set(data.reports.map((r) => r.cause?.id));
      await causesFile.change((all) => Object.entries(all).some(([id, c]) => !listed.has(id) && !Object.hasOwn(data.causes, id) && c.history?.at(-1)?.at < cut));
    } catch (e) { log(`stats: old states not removed: ${e.message}`); }
    return n;
  }

  // last: the server stops, and what waits for a later write goes now.
  async function flush({ last = false } = {}) {
    await ready;
    await noteVersion();
    await pruneReports(now());
    const t = now();
    if (sentSince !== null && (dirty || last || t - sentSince >= SENT_WRITE)) { foldSent(); sentSince = null; dirty = true; }
    if ((dirty || last) && foldAsked()) dirty = true;
    if (!dirty || !store) return false;
    rollDay(t);
    prune(t);
    data.today.ids = [...todayIds];
    dirty = false;
    // Written with If-Match on the version read (If-None-Match when there was none), so a write of another machine or
    // of the one-off scrub of the reports (scrub-reports.mjs) between the read and the write is merged in, not written
    // over: on a 412 the object is read again and merged again, a few times at most; then the changes wait for the next
    // flush. A store without versions (the tests' memory store) is written as before.
    const versioned = typeof store.getWithEtag === 'function';
    for (let tries = 1; ; tries++) {
      let theirs = null, etag = null;
      try {
        if (versioned) {
          const got = await store.getWithEtag(KEY);
          theirs = got ? JSON.parse(got.body.toString()) : null;
          etag = got?.etag ?? null;
        } else {
          const buf = await store.get(KEY);
          theirs = buf ? JSON.parse(buf.toString()) : null;
        }
      } catch (e) { dirty = true; log(`stats: not read before the write: ${e.message}`); return false; }
      // From here to the put nothing waits, so a beat that comes meanwhile lands in the merged object.
      const merged = theirs ? mergeStats(base, data, theirs) : data;
      data = merged;
      base = clone(merged);
      todayIds.clear();
      if (data.today?.day === day(now())) for (const id of data.today.ids ?? []) todayIds.add(id);
      const lost = () => { base = theirs ? clone(theirs) : clone({ ...merged, people: {}, days: {}, reports: [] }); };   // the changes count again next time
      let written;
      try {
        written = await store.put(KEY, Buffer.from(JSON.stringify(merged)), versioned ? (etag ? { ifMatch: etag } : { ifAbsent: true }) : undefined);
      } catch (e) {
        lost();
        dirty = true;
        log(`stats: not written: ${e.message}`);
        return false;
      }
      if (!versioned || written !== null) return true;
      lost();                                        // another writer came first: read again, merge again
      if (tries >= FLUSH_TRIES) { dirty = true; log(`stats: not written: the object changed ${tries} times meanwhile; the next flush tries again`); return false; }
    }
  }

  // What the admin page shows: totals, the days, the people (with their linked browsers) and the last reports.
  async function summary() {
    await ready;
    const listed = await errorsList();
    const t = now();
    rollDay(t);
    const people = Object.values(data.people);
    const persons = people.filter((p) => !p.account);    // a browser that signed in counts with its account
    const since = (days) => persons.filter((p) => p.last >= t - days * 86400000).length;
    const sum = (f) => persons.reduce((a, p) => a + f(p), 0);
    const days = Object.entries(data.days).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-90)
      .map(([k, v]) => ({ day: k, ...v, active: k === data.today.day ? todayIds.size : v.active }));
    if (!days.some((d) => d.day === data.today.day)) days.push({ day: data.today.day, active: todayIds.size, seconds: 0, sessions: 0, new: 0, reports: 0, allowed: 0, declined: 0 });
    // The people of the last 30 days by their browser's language: its first part, but pt-BR and pt-PT apart (any other pt is pt), most first.
    const byLang = new Map();
    for (const p of persons) {
      if (!(p.last >= t - 30 * 86400000)) continue;
      const [first, country] = p.lang ? String(p.lang).toLowerCase().split(/[-_]/) : ['?'];
      const lang = first === 'pt' && (country === 'br' || country === 'pt') ? `pt-${country.toUpperCase()}` : first;
      byLang.set(lang, (byLang.get(lang) ?? 0) + 1);
    }
    const versions = await versionList();
    // The visits from the day of the oldest report in the groups on, to read them against.
    const stops = stopGroups(listed, (id) => data.people[id]?.account ?? id), visits = days.filter((d) => stops.since && d.day >= stops.since.slice(0, 10)).reduce((a, d) => a + (d.sessions ?? 0), 0);
    const languages = [...byLang].map(([lang, people]) => ({ lang, people })).sort((a, b) => b.people - a.people || (a.lang < b.lang ? -1 : 1));
    return {
      languages,
      browsers: browserGroups(persons.filter((p) => p.last >= t - 30 * 86400000).map((p) => p.browser)),
      at: new Date(t).toISOString(),
      totals: {
        people: persons.length, accounts: persons.filter((p) => p.kind === 'account').length, anonymous: persons.filter((p) => p.kind === 'anon').length,
        cloud: persons.filter((p) => p.cloud).length,
        activeToday: todayIds.size, active7: since(7), active30: since(30),
        // hours: every record, so a browser's play before it signed in counts too
        hours: people.reduce((a, p) => a + p.seconds, 0) / 3600, saves: sum((p) => p.saves?.n ?? 0), savesBytes: sum((p) => p.saves?.bytes ?? 0),
        older: sum((p) => p.older?.n ?? 0), olderBytes: sum((p) => p.older?.bytes ?? 0), sets: sum((p) => p.sets?.n ?? 0),
        setsBytes: sum((p) => p.sets?.bytes ?? 0), reports7: data.reports.filter((r) => Date.parse(r.at) >= t - 7 * 86400000).length,
        // the answers to the question about the statistics in the last 30 days (players who said no are counted only here)
        moved: days.reduce((a, d) => a + (d.moved ?? 0), 0), movedSaves: days.reduce((a, d) => a + (d.movedSaves ?? 0), 0),
        allowed30: days.filter((d) => d.day >= day(t - 30 * 86400000)).reduce((a, d) => a + (d.allowed ?? 0), 0),
        declined30: days.filter((d) => d.day >= day(t - 30 * 86400000)).reduce((a, d) => a + (d.declined ?? 0), 0),
      },
      days,
      people: people.sort((a, b) => b.last - a.last),
      // The last 100, and every one a player sent.
      reports: listed.filter((r, i) => i < 100 || r.sent),
      causes: await causes(listed),
      versions,
      byVersion: byVersion((await versionsFile.read()).list ?? [], persons),         // all of them, not versionList's newest 20 (review C516)
      crashes: crashCounts(),
      stops: { ...stops, visits },
    };
  }

  // Every flushMs. What asks another site or tells the developer is not in flush: a server that stops only writes.
  async function tick() {
    sentDay(now());                          // yesterday's senders go when the day ends
    await noteMain();
    await flush();
    await reopenOthers().catch((e) => log(`stats: the causes were not looked at: ${e.message}`));
  }
  function start() {
    if (!store || timer) return;
    noteVersion().then(() => noteMain());
    timer = setInterval(() => { tick().catch((e) => log(`stats: ${e.message}`)); }, flushMs);
    timer.unref?.();
  }
  // The statistics first: Fly gives a machine that stops a few seconds. Then the notices still waiting for a save, for
  // at most 3 s.
  async function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    await flush({ last: true });
    await Promise.race([Promise.all([...notices.values()].map((n) => n.go())), new Promise((ok) => { const t = setTimeout(ok, 3000); t.unref?.(); })]);
  }

  return { senders: () => [...sentBy1.by.keys()], ready, beat, bytesSent, choice, ended, moved, report, crash, send, saveLink, saveDone, saveBody, reportFile, states, setState, setStates, setCause, causes, versionList, noteVersion, errorsList, errorsOfState, personReports, answers, setAnswer, supportReport, supportAnswer, supportClaim, supportRelease, mailClaim, mailDone, mailStop, mailStops, mailStopped, answersOf, sentBy, markSeen, forget, flush, tick, summary, start, stop, get data() { return data; },
    pendingNotices: () => [...notices.values()].map((n) => n.summary) };
}

// The store of an S3 client (s3.mjs): getBuffer and put; head and presign for the saves that players send.
export function statsStore(s3) {
  if (!s3) return null;
  return { get: (key) => s3.getBuffer(key), getStart: (key, n) => s3.getStart(key, n), getWithEtag: (key) => s3.getWithEtag(key),
    // ifMatch, ifAbsent (s3.mjs): null when another version is there
    put: (key, buf, opts = {}) => s3.put(key, buf, { type: 'application/json', ...opts }),
    list: (prefix) => s3.list(prefix), delete: (key) => s3.delete(key), head: (key) => s3.head(key),
    putFile: (key, v, type) => (v?.path ? s3.putFile(key, v, { type }) : s3.put(key, v, { type })),
    ...(s3.presign ? { presign: (method, key, opts) => s3.presign(method, key, opts) } : {}) };
}
