// What the store's own lists tell, for a job or a page that would else ask once or more for every account, each time it runs
// (the admin page, cloudend.mjs, christmas.mjs, cloud.mjs purgeBackups and sweepMembers). A list is one request for each 1000
// objects. What a job learns here says only whom it need not look at now: before an email or a deletion it reads the
// account's plan, records and files themselves.
import { careersPrefix } from './careerfiles.mjs';

// Every record under a prefix (the accounts, the memberships, the links, the gifts, the prizes). The store's list (one request for each 1000 objects) names the version of each (its ETag), and only a
// record that is new or changed since the last time is read; the others are the ones read then. So the lists are as
// fresh as a read of each record, for a handful of requests. (Before: a read of each record at each call, and the
// admin page's statistics some seven reads an account, each minute: 14,000 requests and 55 s for 2,000 accounts,
// docs/research/admin-memory.md.) Calls at the same moment share one pass. { at: when the list was asked, records:
// Map key -> the record (not to be changed: the next call gives the same object), failed: the keys not read }.
// fresh: never the answer of a pass already on its way, whose list may be older than this call (an approval of the
// Admin MCP checks the state again once it holds it: another machine may have changed it since that list).
export function recordLists(s3) {
  const snaps = new Map();                 // prefix -> { byKey: Map key -> { etag, value }, running }
  return function snapshot(prefix, fresh = false) {
    const snap = snaps.get(prefix) ?? { byKey: new Map(), running: null };
    snaps.set(prefix, snap);
    if (fresh && snap.running) return snap.running.catch(() => {}).then(() => snapshot(prefix));   // the one after it
    snap.running ??= (async () => {
      const at = Date.now();
      const listed = (await s3.list(prefix)).filter((o) => o.key.endsWith('.json'));
      const next = new Map(), changed = [], failed = new Set();
      for (const o of listed) {
        const had = snap.byKey.get(o.key);
        if (had && o.etag && had.etag === o.etag) next.set(o.key, had); else changed.push(o);
      }
      for (let i = 0; i < changed.length; i += 16) {               // 16 records at a time
        await Promise.all(changed.slice(i, i + 16).map(async (o) => {
          try { const b = await s3.getBuffer(o.key); if (b) next.set(o.key, { etag: o.etag, value: JSON.parse(b.toString()) }); }
          catch { failed.add(o.key); }                             // not read: left out, and read again the next time
        }));
      }
      snap.byKey = next;
      return { at, records: new Map([...next].map(([k, v]) => [k, v.value])), failed };
    })().finally(() => { snap.running = null; });
    return snap.running;
  }
}

// Where an account's cloud files are: every object under these, and the records of one object each (cloud.mjs dropCloudFiles
// deletes and backs up just these). A new kind of file goes here first.
export const filePrefixes = (sub) => [`saves/${sub}/`, `sets/${sub}/`, `backgrounds/users/${sub}/`, careersPrefix(sub)];
export const fileRecords = (sub) => [`tactics/${sub}.json`, `yearledger/${sub}.json`];
const PLACES = [...filePrefixes('*'), ...fileRecords('*')].map((p) => p.slice(0, p.indexOf('*')));
// The accounts that have anything in the cloud: every one of these places listed whole. A list that fails throws.
export async function ownersOfFiles(s3) {
  const subs = new Set();
  for (const p of PLACES) for (const { key } of await s3.list(p)) subs.add(key.slice(p.length).split(/[/.]/)[0]);
  return subs;
}
