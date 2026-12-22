// The states of the causes of error reports, and the version a fix is in (web/README.md, "Causes of error reports"). Pure.
//
// versions: { list: [{ release, game, engines: { jspi, asyncify }, live, preview }] }: every version the servers ran, with
// the time each was first seen, live and on the preview apart: a version of the preview may hold what a later live one
// lacks, so the two have an order each. release is the site's (server.mjs releaseOf); an engine's version is the time of
// its build in base 36. runs: { live: { release, at }, preview: … }: what each site runs now, as last seen.
//
// A cause's record: { history: [{ state, at, by, fix?, auto? }] }, the newest last. fix: { release, game, engines, live,
// preview, engine? } (in this version, or in every one with the build `engine`), or { next: true, at, engines } (in the first live version after that time). auto: the cause
// opened again by itself.
export const MAX_HISTORY = 10;
const MAX_VERSIONS = 600;
const RELEASE = /^[0-9a-f]{12}$/;

// Adds the version that runs on a site; false when the file says so already. channel: 'live' or 'preview'.
export function addVersion(all, version, channel, t) {
  if (!RELEASE.test(version?.release ?? '')) return false;
  const list = (all.list ??= []), runs = (all.runs ??= {});
  let v = list.find((x) => x.release === version.release);
  const moved = runs[channel]?.release !== version.release;
  if (moved) runs[channel] = { release: version.release, at: t };
  if (v?.[channel] != null) return moved;
  if (!v) list.push(v = { release: version.release, game: version.game ?? null, engines: { ...version.engines }, live: null, preview: null });
  v[channel] = t;
  const seen = (x) => Math.max(x.live ?? 0, x.preview ?? 0);
  if (list.length > MAX_VERSIONS) all.list = list.sort((a, b) => seen(a) - seen(b)).slice(-MAX_VERSIONS);
  return true;
}

// What "fixed in" names: 'live' or 'preview' (the version that site runs now), 'next' (the next live one), a release or an
// engine version of the list, or nothing. { fix } or { error }.
export function fixOf(fixedIn, versions, running, t) {
  if (fixedIn === null || fixedIn === undefined || fixedIn === '') return { fix: null };
  const list = versions?.list ?? [];
  if (fixedIn === 'next' && running?.release) return { fix: { next: true, at: t, engines: { ...running.engines } } };
  const first = (x) => Math.min(x.live ?? Infinity, x.preview ?? Infinity);
  const want = fixedIn === 'live' || fixedIn === 'preview' ? versions?.runs?.[fixedIn]?.release : fixedIn;
  const v = typeof want !== 'string' ? null : list.find((x) => x.release === want)
    ?? list.filter((x) => Object.values(x.engines ?? {}).includes(want)).sort((a, b) => first(a) - first(b))[0];
  // engine: named by its build, so it is in every version with that build.
  return v ? { fix: { ...structuredClone(v), ...(v.release === want ? {} : { engine: want }) } } : { error: 'fixedIn: live, preview, next, or a version this site has run (a release or an engine version)' };
}

// The version a fix is in as the list has it now: one named while only the preview ran it may be live since.
// One named by an engine build is as old as the first version with that build, on each site.
const inFix = (fix, v) => v.release === fix.release || (Boolean(fix.engine) && Object.values(v.engines ?? {}).includes(fix.engine));
function fixNow(fix, versions) {
  if (fix.next) return fix;
  const mine = (versions?.list ?? []).filter((v) => inFix(fix, v));
  const first = (on) => mine.map((v) => v[on]).filter((t) => t != null).sort((a, b) => a - b)[0] ?? fix[on] ?? null;
  return { ...fix, live: first('live'), preview: first('preview') };
}

// Whether the version a report came from holds the fix: 'has', 'lacks' or 'unknown'.
export function hasFix(named, report, versions) {
  if (!named) return 'unknown';
  const fix = fixNow(named, versions), list = versions?.list ?? [], onPreview = report.channel === 'preview';
  const on = onPreview && !fix.next ? 'preview' : 'live', [suspend, build] = String(report.engine ?? '').split(' ');
  // The fix's own version, wherever it runs, noted in the list there yet or not.
  if (!fix.next && (report.release === fix.release || (fix.engine && build === fix.engine))) return 'has';
  if (onPreview && !fix.next && fix.preview == null) return 'unknown';            // the fix never ran there
  // A fix that only the preview ran: a live version from before it lacks it; a later one of another build may have it.
  const holds = (v) => (fix.next ? v.live > fix.at : inFix(fix, v) || (fix[on] != null && v[on] >= fix[on])) ? 'has'
    : !fix.next && fix[on] == null && v[on] > fix.preview ? 'unknown' : 'lacks';
  const ran = list.filter((v) => v[on] != null);
  const exact = report.release && ran.find((v) => v.release === report.release);
  if (exact) return holds(exact);
  if (!build) return 'unknown';
  const same = new Set(ran.filter((v) => v.engines?.[suspend] === build).map(holds));
  if (same.size) return same.size === 1 ? [...same][0] : 'unknown';
  // An engine that is not in the list (it ran before the list was kept): older than the fix's, by the time of its build.
  const than = fix.engines?.[suspend];
  return /^[0-9a-z]{6,10}$/.test(build) && than && parseInt(build, 36) < parseInt(than, 36) ? 'lacks' : 'unknown';
}

// Whether players on the site have the fix: a version with it was live. A fix with no version said counts as there.
export function fixLive(fix, versions) {
  if (!fix) return true;
  return (versions?.list ?? []).some((v) => v.live != null && (fix.next ? v.live > fix.at : v.release === fix.release)) || (!fix.next && fix.live != null);
}

// The admin's last decision about a cause, and whether it opened again since.
export function decisionOf(record) {
  const history = record?.history ?? [], reopened = history.at(-1)?.auto ? history.at(-1) : null;
  return { decision: history.findLast((h) => !h.auto) ?? null, reopened };
}

// A report's own state from the two files that hold it (stats.mjs): entry, its line of states.json { state, by, at }, or null
// (none, which is Open there); list, its line of history.json [{ state, by, at, cause? }], the newest last. A server of before
// the history writes the first file only: it keeps no history, and takes the line out for Open. So a newer entry, or one
// that is gone, is its change; an older one is a write of it that came over ours. { own, past }: own null: nothing decided;
// noTime: set back to Open there, when is not known.
export function ownState(entry, list = []) {
  const last = list.at(-1);
  if (!last || entry?.at > last.at) return { own: entry ?? null, past: list };
  if (!entry && last.state !== 'open') return { own: { state: 'open', by: '', at: last.at, noTime: true }, past: list };
  return { own: last, past: list.slice(0, -1) };
}

// A report's state: the newest decision, its own or its cause's. { state, back?, again?, soon? }: soon: fixed, and the
// version with the fix is not live yet; back: it came from a version with the fix; again: it came after the fix, and whether
// its version has it cannot be told.
export function reportState(report, own, record, versions) {
  const { decision, reopened } = decisionOf(record);
  // own.cause: written for the whole cause: its record says more.
  if (!decision || (own && own.at >= decision.at && !(own.cause && own.at === decision.at))) return { state: own?.state ?? 'open' };
  if (decision.state !== 'fixed') return { state: decision.state };
  const fixed = { state: 'fixed', ...(fixLive(decision.fix, versions) ? {} : { soon: true }) };
  if (report.at <= decision.at) return fixed;
  const h = hasFix(decision.fix, report, versions);
  if (h === 'has') return { state: 'open', back: true };
  if (h === 'lacks') return fixed;
  return reopened && report.at >= reopened.at ? { state: 'open' } : { ...fixed, again: true };
}

// The causes of the listed reports (rows: each with its state and cause) for the admin: how many, of how many people, when,
// from which engines, in what state (null: its reports are in several). counts: stats.json's by day, which hold more than
// the list. root(id): the account of a browser that signed in. A note from Help is no cause.
export function causeRows(rows, counts, records, root) {
  const by = new Map();
  for (const r of rows) {
    if (!r.cause || r.cause.kind === 'note') continue;
    if (!by.has(r.cause.id)) by.set(r.cause.id, []);
    by.get(r.cause.id).push(r);
  }
  const out = [...by].map(([id, list]) => {
    const { kind, known, label } = list[0].cause, days = Object.entries(counts[id]?.days ?? {}).sort();
    const total = days.reduce((n, [, x]) => n + x, 0);
    const at = list.map((r) => r.at).sort(), states = {};
    for (const r of list) states[r.state] = (states[r.state] ?? 0) + 1;
    const { reopened } = decisionOf(records[id]);
    const back = Boolean(reopened) || list.some((r) => r.back);
    return { id, kind, known, label, n: Math.max(total, list.length), listed: list.length, people: new Set(list.map((r) => root(r.id))).size,
      sent: list.filter((r) => r.sent).length, first: days[0]?.[0] < at[0].slice(0, 10) ? days[0][0] : at[0], last: at.at(-1),
      engines: [...new Set(list.map((r) => r.engine).filter(Boolean))].slice(0, 6),
      state: back ? 'open' : Object.keys(states).length === 1 ? Object.keys(states)[0] : null, states,
      ...(back ? { back: true } : {}), again: list.filter((r) => r.again).length, history: records[id]?.history ?? [] };
  });
  return out.sort((a, b) => Boolean(b.back) - Boolean(a.back) || Boolean(b.again) - Boolean(a.again) || b.people - a.people || b.n - a.n || (a.last < b.last ? 1 : -1));
}
