// The states of the causes of error reports, and the version a fix is in (web/README.md, "Causes of error reports"). Pure.
//
// versions: { list: [{ release, game, engines: { jspi, asyncify }, live, preview }] }: every version the servers ran, with
// the time each was first seen, live and on the preview apart: a version of the preview may hold what a later live one
// lacks, so the two have an order each. release is the site's (server.mjs releaseOf); an engine's version is the time of
// its build in base 36.
//
// A cause's record: { history: [{ state, at, by, fix?, auto? }] }, the newest last. fix: { release, game, engines, live,
// preview } (in this version), or { next: true, at, engines } (in the first live version after that time). auto: the cause
// opened again by itself.
export const MAX_HISTORY = 10;
const MAX_VERSIONS = 600;
const RELEASE = /^[0-9a-f]{12}$/;

// Adds the version that runs; false when the list has it. channel: 'live' or 'preview'.
export function addVersion(all, version, channel, t) {
  if (!RELEASE.test(version?.release ?? '')) return false;
  const list = (all.list ??= []);
  let v = list.find((x) => x.release === version.release);
  if (v?.[channel] != null) return false;
  if (!v) list.push(v = { release: version.release, game: version.game ?? null, engines: { ...version.engines }, live: null, preview: null });
  v[channel] = t;
  const seen = (x) => Math.max(x.live ?? 0, x.preview ?? 0);
  if (list.length > MAX_VERSIONS) all.list = list.sort((a, b) => seen(a) - seen(b)).slice(-MAX_VERSIONS);
  return true;
}

// What "fixed in" names: 'live' (the version of this server now), 'next', a release or an engine version of the list, or
// nothing. { fix } or { error }.
export function fixOf(fixedIn, versions, running, t) {
  if (fixedIn === null || fixedIn === undefined || fixedIn === '') return { fix: null };
  const list = versions?.list ?? [];
  if (fixedIn === 'next' && running?.release) return { fix: { next: true, at: t, engines: { ...running.engines } } };
  const first = (x) => Math.min(x.live ?? Infinity, x.preview ?? Infinity);
  const want = fixedIn === 'live' ? running?.release : fixedIn;
  const v = typeof want !== 'string' ? null : list.find((x) => x.release === want)
    ?? list.filter((x) => Object.values(x.engines ?? {}).includes(want)).sort((a, b) => first(a) - first(b))[0];
  return v ? { fix: structuredClone(v) } : { error: 'fixedIn: live, next, or a version this site has run (a release or an engine version)' };
}

// Whether the version a report came from holds the fix: 'has', 'lacks' or 'unknown'.
export function hasFix(fix, report, versions) {
  if (!fix) return 'unknown';
  const list = versions?.list ?? [], onPreview = report.channel === 'preview';
  const on = onPreview && !fix.next ? 'preview' : 'live';
  if (!fix.next && fix[on] == null) return onPreview ? 'unknown' : 'lacks';       // a fix that never was live
  const good = (v) => (fix.next ? v.live > fix.at : v[on] >= fix[on]);
  const ran = list.filter((v) => v[on] != null);
  const exact = report.release && ran.find((v) => v.release === report.release);
  if (exact) return good(exact) ? 'has' : 'lacks';
  const [suspend, build] = String(report.engine ?? '').split(' ');
  if (!build) return 'unknown';
  const same = ran.filter((v) => v.engines?.[suspend] === build);
  if (same.length) return same.every(good) ? 'has' : same.some(good) ? 'unknown' : 'lacks';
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

// A report's state: the newest decision, its own or its cause's. { state, back?, again?, soon? }: soon: fixed, and the
// version with the fix is not live yet; back: it came from a version
// with the fix; again: it came after the fix, and whether its version has it cannot be told.
export function reportState(report, own, record, versions) {
  const { decision, reopened } = decisionOf(record);
  if (!decision || (own && own.at >= decision.at)) return { state: own?.state ?? 'open' };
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
