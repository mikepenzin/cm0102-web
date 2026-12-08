// A one-off task (review of 8 December 2026): automatic error reports stored before the page and the server took the
// names of saves and data sets out (redact.js) may still hold them. This rewrites the message and the log of each
// automatic report under reports/ (not one a player sent: sent true) and the message of its entry in the stats object,
// with withoutNames: the patterns, and for an account's report also the names of its saves and data sets in the
// cloud. Everything else stays as it was; nothing is deleted.
//
// On a machine of the site (the store's settings are there):
//   fly ssh console -C "node /app/web/scrub-reports.mjs"            a dry run: counts only
//   fly ssh console -C "node /app/web/scrub-reports.mjs --write"    the run
// It prints counts only, never a name or an id. Each object is written with If-Match on the version it read, so a
// report or a stats object that changed meanwhile is left as the other writer made it (counted; a second run takes it).
// It stops at the first read or write that fails. A second run changes nothing.
import { withoutNames } from './redact.js';
import { s3FromEnv } from './s3.mjs';

const REPORT_KEY = /^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/;
const STATS = 'stats/stats.json';
const unb64u = (s) => Buffer.from(s, 'base64url').toString('utf8');

// The names of an account's saves and data sets in the cloud (saves/<sub>/<name>.gz, sets/<sub>/<name>.zip).
async function cloudNames(store, sub) {
  const names = [];
  for (const [prefix, ext] of [[`saves/${sub}/`, '.gz'], [`sets/${sub}/`, '.zip']])
    for (const o of await store.list(prefix)) if (o.key.endsWith(ext)) names.push(unb64u(o.key.slice(prefix.length, -ext.length)));
  return names;
}

// store: s3.mjs's createS3 (list, getWithEtag, put with ifMatch). write false: a dry run.
export async function scrubReports(store, { write = false, log = (t) => console.log(t) } = {}) {
  const r = { ok: false, read: 0, manual: 0, changed: 0, lines: 0, written: 0, meanwhile: 0, listed: 0 };
  const known = new Map();
  const namesOf = async (id) => {
    const sub = /^g:(.+)$/.exec(String(id ?? ''))?.[1];
    if (!sub) return [];
    if (!known.has(sub)) known.set(sub, await cloudNames(store, sub));
    return known.get(sub);
  };
  const scrub = (lines, names) => {
    const out = withoutNames(lines, names);
    return { out, n: out.filter((l, i) => l !== lines[i]).length };
  };
  try {
    const keys = (await store.list('reports/')).map((o) => o.key).filter((k) => REPORT_KEY.test(k)).sort();
    for (const key of keys) {
      const got = await store.getWithEtag(key);
      if (!got) continue;                                  // gone meanwhile (the 90 days)
      r.read++;
      const rep = JSON.parse(got.body.toString());
      if (rep.sent) { r.manual++; continue; }
      const names = await namesOf(rep.id);
      const msg = scrub([String(rep.message ?? '')], names);
      const lines = Array.isArray(rep.log) ? rep.log.map(String) : [];
      const logged = scrub(lines, names);
      if (!msg.n && !logged.n) continue;
      r.changed++;
      r.lines += msg.n + logged.n;
      if (!write) continue;
      const next = { ...rep, message: msg.out[0], ...(Array.isArray(rep.log) ? { log: logged.out } : {}) };
      if (await store.put(key, Buffer.from(JSON.stringify(next, null, 1)), { ifMatch: got.etag })) r.written++;
      else r.meanwhile++;
    }
    const st = await store.getWithEtag(STATS);
    if (st) {
      const data = JSON.parse(st.body.toString());
      for (const e of data.reports ?? []) {
        if (e.sent) continue;
        const m = scrub([String(e.message ?? '')], await namesOf(e.id));
        if (!m.n) continue;
        e.message = m.out[0];
        r.listed++;
      }
      if (r.listed && write) {
        if (await store.put(STATS, Buffer.from(JSON.stringify(data)), { ifMatch: st.etag })) r.written++;
        else r.meanwhile++;
      }
    }
    r.ok = true;
  } catch (e) {
    // The store's status and code only (its message may name a key), never a report's words.
    log(`scrub: stopped: ${e?.status ? `the store answered ${e.status} ${e.code}` : 'an object could not be read'}`);
  }
  log(`scrub${write ? '' : ' (dry run)'}: ${r.read} reports read (${r.manual} sent by players, left as they are), `
    + `${r.changed} with names, ${r.lines} lines changed; ${r.listed} entries of the statistics with names; `
    + `${r.written} objects written, ${r.meanwhile} changed meanwhile (run again)${r.ok ? '' : '; STOPPED'}`);
  return r;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const store = s3FromEnv();
  if (!store) { console.log('scrub: no store (AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, BUCKET_NAME)'); process.exit(2); }
  const r = await scrubReports(store, { write: process.argv.includes('--write') });
  process.exit(r.ok ? 0 : 1);
}
