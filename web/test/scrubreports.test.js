// The one-off scrub of the automatic reports already in the store (scrub-reports.mjs): no name of a save or a data
// set left in their message and log, manual reports and everything else as they were.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createS3 } from '../s3.mjs';
import { mergeStats } from '../stats.mjs';
import { scrubReports } from '../scrub-reports.mjs';
import { fakeS3 } from './fakes.mjs';

let fake, s3;
before(async () => {
  fake = await fakeS3({ pageSize: 2 });
  s3 = createS3({ endpoint: fake.endpoint, bucket: fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
});
after(() => fake.close());

const b64u = (s) => Buffer.from(s, 'utf8').toString('base64url');
const AUTO = 'reports/2026-12-01/1764547200000-aaaaaa.json';
const AUTO2 = 'reports/2026-12-02/1764633600000-bbbbbb.json';
const SENT = 'reports/2026-12-02/1764633600001-cccccc.json';
const auto = {
  at: '2026-12-01T00:00:00.000Z', id: 'a:anon-1', message: 'load failed: /user/Example Club 2002.sav', engine: 'jspi', browser: 'Chrome 140 · Mac',
  where: 'game', log: ['page: the vault: Example Club 2002.sav (77 MB)', 'page: data set Sample Set came from the cloud',
    'page: the vault: Databases/Sample Set: 20 files (20 MB)', 'recomp: progress: Initialising Leagues took 3.4 s'],
};
// An account's report: its cloud save has a name with no .sav and no label in the line (only the store knows it).
const auto2 = {
  at: '2026-12-02T00:00:00.000Z', id: 'g:sub-2', message: 'play Quiet Name stopped', engine: 'jspi', browser: 'Firefox 140 · Windows',
  where: 'game', log: ['page: nothing to hide here'],
};
const sent = {
  at: '2026-12-02T00:00:00.001Z', id: 'a:anon-3', message: 'load failed: /user/Example Club 2002.sav', engine: 'jspi', browser: 'Safari 26 · Mac',
  where: 'game', log: ['page: the vault: Example Club 2002.sav (77 MB)'], sent: true, note: 'my save', token: 't',
};
const stats = () => ({ version: 1, people: { 'a:anon-1': { id: 'a:anon-1', reports: 1 } }, days: {}, today: { day: '2026-12-02', ids: [] },
  reports: [
    { at: sent.at, id: sent.id, message: sent.message, browser: sent.browser, engine: sent.engine, key: SENT, sent: true, note: 'my save' },
    { at: auto2.at, id: auto2.id, message: auto2.message, browser: auto2.browser, engine: auto2.engine, key: AUTO2 },
    { at: auto.at, id: auto.id, message: auto.message, browser: auto.browser, engine: auto.engine, key: AUTO },
  ] });
const json = (o, indent) => Buffer.from(JSON.stringify(o, null, indent));
async function seed() {
  fake.objects.clear();
  await s3.put(AUTO, json(auto, 1));
  await s3.put(AUTO2, json(auto2, 1));
  await s3.put(SENT, json(sent, 1));
  await s3.put('reports/states.json', json({ [AUTO]: { state: 'open' } }));
  await s3.put('stats/stats.json', json(stats()));
  await s3.put(`saves/sub-2/${b64u('Quiet Name.sav')}.gz`, Buffer.from('x'));
  await s3.put(`sets/sub-2/${b64u('Other Set')}.zip`, Buffer.from('x'));
}
const read = async (key) => JSON.parse((await s3.getBuffer(key)).toString());
const quiet = () => { const lines = []; return { lines, log: (t) => lines.push(t) }; };

test('a dry run counts and changes nothing; it prints counts only, no name', async () => {
  await seed();
  const before = new Map([...fake.objects].map(([k, o]) => [k, o.etag]));
  const out = quiet();
  const r = await scrubReports(s3, { write: false, log: out.log });
  assert.deepEqual([...fake.objects].map(([k, o]) => [k, o.etag]), [...before]);
  assert.equal(r.ok, true);
  assert.equal(r.read, 3);
  assert.equal(r.manual, 1);
  assert.equal(r.changed, 2);
  assert.equal(r.lines, 5);      // auto: message and 3 log lines; auto2: its message
  assert.equal(r.listed, 2);     // the two automatic entries of the stats object
  const said = out.lines.join('\n');
  assert.doesNotMatch(said, /Example|Sample|Quiet|Other Set|anon|sub-2/);
  assert.match(said, /dry run/);
});

test('the run scrubs the automatic reports and their entries, keeps everything else; a second run changes nothing', async () => {
  await seed();
  const r = await scrubReports(s3, { write: true, log: quiet().log });
  assert.equal(r.ok, true);
  assert.equal(r.changed, 2);
  assert.equal(r.written, 3);                                                // the two reports and the stats object
  const a = await read(AUTO);
  assert.deepEqual(a, { ...auto, message: 'load failed: /user/[a save]', log: ['page: the vault: [a save] (77 MB)',
    'page: data set [a data set] came from the cloud', 'page: the vault: Databases/[a data set]: 20 files (20 MB)',
    'recomp: progress: Initialising Leagues took 3.4 s'] });
  // The account's own cloud save name, known from the store, goes too.
  assert.equal((await read(AUTO2)).message, 'play [a save] stopped');
  assert.deepEqual(await read(SENT), sent);                                  // a manual report: untouched
  assert.deepEqual(await read('reports/states.json'), { [AUTO]: { state: 'open' } });
  const st = await read('stats/stats.json');
  assert.deepEqual(st.reports.map((e) => e.message), [sent.message, 'play [a save] stopped', 'load failed: /user/[a save]']);
  assert.deepEqual({ ...st, reports: null }, { ...stats(), reports: null });   // the rest of the object as it was
  assert.ok(fake.objects.has(`saves/sub-2/${b64u('Quiet Name.sav')}.gz`));    // nothing deleted

  const etags = new Map([...fake.objects].map(([k, o]) => [k, o.etag]));
  const again = await scrubReports(s3, { write: true, log: quiet().log });
  assert.equal(again.ok, true);
  assert.equal(again.changed, 0);
  assert.equal(again.lines, 0);
  assert.equal(again.written, 0);
  assert.deepEqual(new Map([...fake.objects].map(([k, o]) => [k, o.etag])), etags);
});

test('a failed write stops the run and leaves that report as it was', async () => {
  await seed();
  const was = fake.objects.get(AUTO).body;
  fake.faults.failPuts = 3;                                                   // the client tries 3 times
  fake.faults.failMatch = /aaaaaa/;
  const r = await scrubReports(s3, { write: true, log: quiet().log });
  fake.faults.failMatch = /./;
  assert.equal(r.ok, false);
  assert.deepEqual(fake.objects.get(AUTO).body, was);
  assert.deepEqual(await read('stats/stats.json'), stats());                 // it stopped before the stats object
  assert.deepEqual(await read(SENT), sent);
});

test('a failed read stops the run, and nothing is written', async () => {
  await seed();
  const etags = new Map([...fake.objects].map(([k, o]) => [k, o.etag]));
  fake.faults.failGets = 3;
  fake.faults.failGetMatch = /aaaaaa/;
  const r = await scrubReports(s3, { write: true, log: quiet().log });
  fake.faults.failGetMatch = /./;
  assert.equal(r.ok, false);
  assert.deepEqual(new Map([...fake.objects].map(([k, o]) => [k, o.etag])), etags);
});

test('a report that changed between the read and the write is left as the other writer made it', async () => {
  await seed();
  const changed = { ...auto, note: 'changed meanwhile' };
  const store = { ...s3, async put(key, body, opts) {
    if (key === AUTO) await s3.put(AUTO, json(changed, 1));                  // another writer, just before this write
    return s3.put(key, body, opts);
  } };
  const r = await scrubReports(store, { write: true, log: quiet().log });
  assert.equal(r.meanwhile, 1);
  assert.deepEqual(await read(AUTO), changed);
  // A second run takes it.
  const again = await scrubReports(s3, { write: true, log: quiet().log });
  assert.equal(again.ok, true);
  assert.equal((await read(AUTO)).message, 'load failed: /user/[a save]');
});

test('a machine that still holds an entry as it was does not bring the names back at its next write', () => {
  const entry = { at: auto.at, id: auto.id, message: auto.message, key: AUTO };
  const fresh = { at: '2026-12-03T00:00:00.000Z', id: 'a:anon-9', message: 'new one', key: 'reports/2026-12-03/1-dddddd.json' };
  const base = { people: {}, days: {}, today: { day: '2026-12-03', ids: [] }, reports: [entry] };
  const mine = { people: {}, days: {}, today: { day: '2026-12-03', ids: [] }, reports: [fresh, entry] };
  const theirs = { people: {}, days: {}, today: { day: '2026-12-03', ids: [] }, reports: [{ ...entry, message: 'load failed: /user/[a save]' }] };
  assert.deepEqual(mergeStats(base, mine, theirs).reports.map((e) => e.message), ['new one', 'load failed: /user/[a save]']);
});
