// The way back, tried (docs/live-readiness.md, part 4). A tool of that day, not a check of CI.
// Beside it: old/web, fix/web and new/web, the folder web of ba81dd92, 2a32f9fb and main (git archive <commit> web | tar x -C old), each with
// web/node_modules, and new/web/app/dist (node web/build-app.mjs). Run it in a folder outside the repository. NODE_PATH=$(npm root -g).
// The two "full disk" cases are expected to fail for old, and the data set's for fix: that is the finding. A tree of 83c8f3e8 passes all.
// node back.mjs <back tree: old, fix, or another one> [<main's tree, new when left out>]: one browser profile, one address, one store: main, then the version before, then main again.
import { spawn } from 'node:child_process'; import { mkdtempSync, readFileSync } from 'node:fs'; import { join } from 'node:path'; import { createRequire } from 'node:module'; import net from 'node:net'; import { gunzipSync } from 'node:zlib';
const { chromium } = createRequire(import.meta.url)('playwright'), H = import.meta.dirname, BACK = process.argv[2] ?? 'old', MAIN = process.argv[3] ?? 'new';
const { fakeS3, fakeGoogle } = await import(`./${MAIN}/web/test/fakes.mjs`);
let bad = 0; const check = (w, c, d = '') => { if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${w}${d !== '' ? `: ${String(d).slice(0, 700)}` : ''}`); };
const store = await fakeS3(), google = await fakeGoogle(); google.user = { sub: '7000001', email: 'player@example.com', email_verified: true, name: 'Alex Player' };
const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); }), BASE = `http://127.0.0.1:${port}`;
let child = null, tree = null, slog = [];
async function serve(t) {
  if (child) { const gone = new Promise((r) => child.once('exit', r)); child.kill('SIGTERM'); await gone; }
  tree = t; slog = []; child = spawn('node', [join(H, 'serve.mjs'), t, port, store.endpoint, JSON.stringify({ clientId: google.clientId, clientSecret: google.clientSecret, google: google.google })], { stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((ok, no) => { child.stdout.on('data', (d) => { slog.push(String(d)); if (/READY/.test(d)) ok(); }); child.stderr.on('data', (d) => slog.push(String(d))); child.once('exit', (c) => no(new Error(`server ${t} ended ${c}: ${slog.join('')}`))); });
}
const dir = mkdtempSync(join(H, 'profile-')), ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 1200, height: 800 } });
const pages = await chromium.launchPersistentContext(mkdtempSync(join(H, 'profile-')), { viewport: { width: 1200, height: 800 } });      // the stand-in game keeps no folder and would empty the kit's storage
const FOLDER = readFileSync(join(H, 'folder.txt'), 'utf8');
// Layer 1: the version's own vault and syncs over a folder as Emscripten's.
async function kit(fn, arg) {
  const p = await ctx.newPage(); p.on('pageerror', (e) => check('no page error (kit)', false, e.message));
  await p.goto(`${BASE}/robots.txt`);
  await p.addScriptTag({ content: `const enoent = (p) => Object.assign(new Error('ENOENT ' + p), { errno: 44 });\n${FOLDER}\nwindow.folder = folder;` });
  await p.evaluate(() => {
    const STATES = ['/user/.cloud-sync.json', '/user/.cloud-sets.json', '/user/.tactics-sync.json'];
    window.visit = async () => {
      const [{ createVault }, S, A, D, X] = await Promise.all(['vault', 'saves', 'account', 'datasets', 'tacticsync'].map((n) => import(`/${n}.js`)));
      const FS = folder(), log = [], toasts = []; FS.mkdirTree('/user/tactics'); FS.mkdirTree('/user/Databases');
      const vault = createVault({ FS, stable: 0, log: (l) => log.push(l) }); await vault.open(); vault.active = true; await vault.mount(); S.useVault(vault);
      for (const s of [...STATES]) { const v = localStorage.getItem(`h:${s}`); if (v) FS.writeFile(s, v); }
      for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('h:tactics') ?? '{}'))) { FS.writeFile(`/user/tactics/${k}`, Uint8Array.from(v.b)); FS.utime(`/user/tactics/${k}`, v.m, v.m); }
      const keep = () => { for (const s of STATES) { try { localStorage.setItem(`h:${s}`, FS.readFile(s, { encoding: 'utf8' })); } catch { /* none */ } }
        const t = {}; for (const f of FS.readdir('/user/tactics').filter((x) => x.endsWith('.tct'))) t[f] = { b: [...FS.readFile(`/user/tactics/${f}`)], m: +FS.stat(`/user/tactics/${f}`).mtime }; localStorage.setItem('h:tactics', JSON.stringify(t)); };
      const o = { FS, sync: keep, log: (l) => log.push(l), toast: (l) => toasts.push(l), account: 'player@example.com' };
      return { FS, vault, log, toasts, D, saves: A.createCloudSync({ ...o, device: { id: 'device-one-0001', name: 'One' } }), sets: D.createSetSync({ ...o, root: '/user' }), tactics: X.createTacticSync(o),
        round: () => vault.persist({ force: true }).then(() => 'ok', (e) => e.name), keep,
        list: async () => { const out = {}; for (const p of [...FS.nodes.keys()].filter((x) => x.endsWith('.sav')).sort()) { const b = await vault.bytes(p); out[p.slice(6)] = `${b[b.length - 1]}/${b.length}`; } return out; },
        setsHere: async () => { const out = {}; for (const s of D.listDataSets(FS, '/user')) { const parts = []; for (const f of FS.readdir(`/user/Databases/${s.name}`).filter((x) => !x.startsWith('.')).sort()) { const x = new Uint8Array(await new Response(await vault.bytes(`/user/Databases/${s.name}/${f}`)).arrayBuffer()); parts.push(`${f}:${x.length}:${x.reduce((h, c) => (h * 31 + c) >>> 0, 7).toString(16)}`); } out[s.name] = parts.join(' '); } return out; } };
    };
  });
  try { return await p.evaluate(fn, arg); } catch (e) { return { error: e.message.split('\n').slice(0, 3).join(' ') }; } finally { await p.close(); }
}
const cloudSaves = () => Object.fromEntries([...store.objects].filter(([k]) => k.startsWith('saves/')).map(([k, o]) => { const b = gunzipSync(o.body); return [Buffer.from(k.split('/')[2].replace(/\.gz$/, ''), 'base64url').toString(), `${b.at(-1)}/${b.length}`]; }).sort());
const prefixes = () => { const n = {}; for (const k of store.objects.keys()) { const p = k.split('/').slice(0, k.startsWith('backup') || k.startsWith('reports') ? 1 : 1)[0]; n[p] = (n[p] ?? 0) + 1; } return n; };
const { fakeSaveBytes, fakeDataSet } = await import(`./${MAIN}/web/test/fakes.mjs`), sv = (n) => [...fakeSaveBytes(n)];
const SET = Object.fromEntries(Object.entries(fakeDataSet({ history: 100 })).map(([f, b]) => [f, [...Buffer.from(b)]]));
// Layer 2: the whole page.
async function page(name, steps) {
  const p = await pages.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('dialog', (d) => d.accept().catch(() => {}));
  try {
    await p.goto(BASE); await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake || document.querySelector('#whatsnew[open]'), null, { timeout: 30000 });
    if (await p.locator('#whatsnew[open]').count()) await p.click('#whatsnew-ok');
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fake, null, { timeout: 30000 }); await p.waitForTimeout(3000);
    const r = await steps(p); check(`${name}: starts, no page error`, !errors.length, errors.join(' | ')); return r;
  } catch (e) { check(`${name}: starts`, false, `${e.message.split('\n')[0]} ${errors.join(' | ')} LOG ${(await p.textContent('#log').catch(() => '')).slice(-500)}`); } finally { await p.close(); }
}
const tabs = async (p) => { await p.click('#saves-open'); const t = await p.$$eval('#saves .tabs button', (b) => b.filter((x) => x.offsetParent).map((x) => x.textContent)); return t; };

console.log(`== live (${BACK}) first: a player of today`);
await serve(BACK);
for (const c of [ctx, pages]) { const p = await c.newPage(); await p.goto(`${BASE}/auth/google/start?mode=page`); await p.waitForLoadState(); await p.close(); }
let r = await kit(async ({ s, set }) => { const v = await visit(); v.FS.writeFile('/user/Before.sav', new Uint8Array(s)); v.D.writeDataSet(v.FS, '/user', 'Set', Object.fromEntries(Object.entries(set).map(([f, b]) => [f, new Uint8Array(b)])), { time: Date.now() - 5000 }); v.FS.writeFile('/user/tactics/One.tct', new Uint8Array(1476).fill(1)); await v.round(); await v.saves.run(); await v.sets.run(); await v.tactics.run(); v.keep(); return { l: await v.list(), log: v.log.slice(-4) }; }, { s: sv(1), set: SET });
check('live: a save, a data set and a tactic, here and in the cloud', r.l?.['Before.sav'] && cloudSaves()['Before.sav'], JSON.stringify(r));
await page('live page', async (p) => p.evaluate(() => { localStorage.setItem('cm0102-colours', localStorage.getItem('cm0102-colours') ?? ''); }));

console.log('== main for a day');
await serve(MAIN);
r = await kit(async ({ a, b }) => {
  const v = await visit(), first = await v.list(); v.FS.writeFile('/user/Before.sav', new Uint8Array(a)); v.FS.writeFile('/user/Main.sav', new Uint8Array(b));
  const f = v.FS.readFile('/user/Databases/Set/staff_history.dat'); f[f.length - 1] = 77; v.FS.writeFile('/user/Databases/Set/staff_history.dat', f);
  v.FS.writeFile('/user/tactics/Two.tct', new Uint8Array(1476).fill(2)); await v.round(); await v.saves.run(); await v.sets.run(); await v.tactics.run(); v.keep(); return { first, now: await v.list(), sets: await v.setsHere(), log: v.log.slice(-6) };
}, { a: sv(2), b: sv(3) });
const mainCloud = cloudSaves(), mainHere = r.now, mainSets = r.sets;
check('main reads what live kept, and keeps new versions', r.first?.['Before.sav'] && r.now?.['Main.sav'] && mainCloud['Main.sav'] === r.now['Main.sav'], JSON.stringify(r));
// Another device's newer/older version: main keeps the one gone over (backup/…/replaced).
r = await page('main page', async (p) => {
  const t = await tabs(p); await p.click('#saves-close');
  const diary = await p.evaluate(async () => { const { createDiaryStore } = await import('/diarystore.js'); const s = createDiaryStore(); await s.change('guest', 'c1', () => ({ entry: { rec: { id: 'c1' }, etag: null } })); return (await indexedDB.databases()).map((d) => d.name).sort(); });
  return { t, diary, keys: await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cm0102')).sort()) };
});
check('main page: the tab Careers is there', r?.t?.includes('Careers'), JSON.stringify(r));
const mainDbs = r?.diary ?? [];
console.log('   store on main:', JSON.stringify(prefixes()));

console.log(`== back to ${BACK}`);
await serve(BACK);
r = await kit(async () => { const v = await visit(), first = await v.list(), sets = await v.setsHere(); await v.saves.run(); await v.sets.run(); await v.tactics.run(); v.keep(); return { first, sets, after: await v.list(), tactics: v.FS.readdir('/user/tactics').filter((x) => x.endsWith('.tct')), log: v.log, toasts: v.toasts }; });
check('every save of main opens in the older page, byte for byte', JSON.stringify(r.first) === JSON.stringify(mainHere), JSON.stringify([r.first, mainHere]));
check('the data set too', JSON.stringify(r.sets) === JSON.stringify(mainSets), JSON.stringify([r.sets, mainSets]));
check('the tactics too', r.tactics?.sort().join() === 'One.tct,Two.tct', r.tactics);
check('the older sync moves nothing it should not: here and cloud as on main', JSON.stringify(cloudSaves()) === JSON.stringify(mainCloud) && JSON.stringify(r.after) === JSON.stringify(mainHere), JSON.stringify(r.log));
r = await kit(async (b) => { localStorage.removeItem('h:/user/.cloud-sync.json'); for (const d of ['cm0102-vault'].filter(() => false)) indexedDB.deleteDatabase(d); const v = await visit(); for (const p of [...v.FS.nodes.keys()].filter((x) => x.endsWith('.sav'))) v.FS.unlink(p); await v.round(); await v.saves.run(); await v.round(); const l = await v.list(); v.FS.writeFile('/user/Back.sav', new Uint8Array(b)); await v.round(); await v.saves.run(); v.keep(); return { l, log: v.log.slice(-6) }; }, sv(9));
check('a new device on the older page gets main\'s saves from the cloud', JSON.stringify(r.l) === JSON.stringify(mainHere), JSON.stringify(r));
r = await page(`${BACK} page after main`, async (p) => ({ t: await tabs(p), log: (await p.textContent('#log')).split('\n').filter((l) => /not |error|fail|copy|cloud/i.test(l)).slice(0, 12), dbs: await p.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).sort()) }));
check('the older page: no Careers, the same databases still there', r && !r.t.includes('Careers') && mainDbs.every((d) => r.dbs.includes(d)), JSON.stringify(r));

console.log('== main again');
await serve(MAIN);
r = await kit(async () => { const v = await visit(); await v.saves.run(); await v.sets.run(); await v.tactics.run(); v.keep(); return { l: await v.list(), sets: await v.setsHere(), log: v.log.slice(-6) }; });
check('main again: all saves, also the one made meanwhile', r.l?.['Back.sav'] && r.l['Main.sav'] === mainHere['Main.sav'], JSON.stringify(r));
r = await page('main page again', async (p) => { const t = await tabs(p); return { t, diary: await p.evaluate(async () => { const { createDiaryStore } = await import('/diarystore.js'); return [...(await createDiaryStore().load('guest')).careers.keys()]; }) }; });
check('the diary of the browser is still there', r?.diary?.includes('c1'), JSON.stringify(r));

console.log('== a full disk on main, the tab closed, then back');
const full = async () => { const P = IDBObjectStore.prototype, put = P.put; P.put = function (v, k) { if (v?.blob) throw new DOMException('no room', 'QuotaExceededError'); return put.call(this, v, k); }; };
r = await kit(async ({ b, f }) => { const v = await visit(); v.FS.writeFile('/user/Main.sav', new Uint8Array(b)); await v.round(); await v.saves.run(); v.keep(); await new Function(`return (${f})()`)(); v.FS.writeFile('/user/Main.sav', new Uint8Array(b).fill(42, b.length - 1)); await v.round(); await v.saves.run(); await v.saves.run(); v.keep(); return { log: v.log.slice(-5), here: 1 }; }, { b: sv(20), f: String(full) });
const cloudNewest = cloudSaves()['Main.sav'];
check('main, full disk: the newest is in the cloud, the browser has the one before', cloudNewest.startsWith('42/'), JSON.stringify([cloudNewest, r]));
r = await kit(async (f) => { const v = await visit(), set = await v.setsHere(); await v.sets.run(); v.keep(); await new Function(`return (${f})()`)(); for (const n of ['staff_history.dat', 'nation.dat']) { const g = new Uint8Array(await new Response(await v.vault.bytes(`/user/Databases/Set/${n}`)).arrayBuffer()).slice(); g[g.length - 1] = 99; v.FS.writeFile(`/user/Databases/Set/${n}`, g); } await v.round(); await v.sets.run(); v.keep(); return { log: v.log.slice(-5) }; }, String(full));
const setBefore = [...store.objects].filter(([k]) => k.startsWith('sets/')).map(([k, o]) => o.etag).join(); const setOf = () => [...store.objects].filter(([k]) => k.startsWith('sets/')).map(([k, o]) => o.etag).join(); const setNewest = setOf();
check('main, full disk: the data set changed here went up', /in the cloud/.test(JSON.stringify(r)), JSON.stringify(r));
await serve(BACK);
r = await kit(async () => { const v = await visit(), first = await v.list(); await v.saves.run(); await v.sets.run(); v.keep(); return { first, after: await v.list(), log: v.log }; });
check('back after a full disk: the cloud keeps the newest save', cloudSaves()['Main.sav'] === cloudNewest, JSON.stringify([cloudSaves()['Main.sav'], r]));
check('back after a full disk: the cloud keeps the newest data set', setOf() === setNewest, JSON.stringify(r.log?.filter((l) => /data set/.test(l))));
console.log('== a version that another device replaced, kept by main');
await serve(MAIN);
r = await kit(async (b) => { const v = await visit(); await v.saves.run(); v.FS.writeFile('/user/Rep.sav', new Uint8Array(b)); await v.round(); await v.saves.run(); v.keep();
  const st = JSON.parse(localStorage.getItem('h:/user/.cloud-sync.json')); return Object.keys(st); }, sv(30));
{ const { createS3 } = await import(`./${MAIN}/web/s3.mjs`), { gzipSync } = await import('node:zlib'), s3 = createS3({ endpoint: store.endpoint, bucket: 'cm-test', accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const other = fakeSaveBytes(31); await s3.put(`saves/7000001/${Buffer.from('Rep.sav').toString('base64url')}.gz`, gzipSync(other), { type: 'application/gzip', metadata: { 'raw-size': other.length, saved: Date.now() - 600e3 } }); }
r = await kit(async (b) => { const v = await visit(); v.FS.writeFile('/user/Rep.sav', new Uint8Array(b)); await v.round(); await v.saves.run(); v.keep(); return v.log.slice(-4); }, sv(32));
const rep = () => [...store.objects.keys()].filter((k) => k.includes('/replaced/')); const had = rep().length;
check('main keeps the replaced version', had >= 1, JSON.stringify([rep(), r]));
const admin = { headers: { authorization: 'Bearer an-admin-token-of-16-chars-x', 'x-cm': '1', 'content-type': 'application/json' } };
const stat = async () => { const j = await (await fetch(`${BASE}/api/admin/stats`, admin)).json(); return { days: Object.keys(j.days ?? {}).length, people: j.people?.length }; }, sMain = await stat(), eMain = slog.join('').match(/EARLY (.*)/)[1];
const raw = (k) => JSON.parse(store.objects.get(k)?.body.toString() ?? 'null'); const earlyMain = raw('early/features.json');
await serve(BACK);
const sBack = await stat(), eBack = slog.join('').match(/EARLY (.*)/)[1];
check('the statistics load in the older server', sBack.people === sMain.people, JSON.stringify([sMain, sBack]));
check('the early access days stay as they were', JSON.stringify(raw('early/features.json')) === JSON.stringify(earlyMain), `${Object.keys(earlyMain).length} keys; the older server shows ${Object.keys(JSON.parse(eBack)).length}, main ${Object.keys(JSON.parse(eMain)).length}`);
await page('older page once more', async () => true);
check('the replaced version is still kept, and the older server leaves it', rep().length === had, rep().length);
await serve(MAIN);
check('main again: the days did not start anew', JSON.stringify(raw('early/features.json')) === JSON.stringify(earlyMain));
r = await kit(async () => { const v = await visit(); await v.saves.run(); return { log: v.log, l: await v.list() }; });
r = await page('main with the kept version', async (p) => p.evaluate(async () => (await (await fetch('/api/saves', { headers: { 'x-cm': '1' } })).json()).replaced));
check('main again: the kept version is offered', r?.some((x) => x.name === 'Rep.sav'), JSON.stringify(r));
console.log('== a save edited on main in Squad Hub: Clubs, Staff and Scout');
{
  const { fakeSaveGame, withPlayerManager } = await import(`./${MAIN}/web/test/fakes.mjs`), NAME = 'Hub.sav', cf = (k) => `#editor-form [data-cf="${k}"]`, MOT = `${cf('Motivating')}, #editor-form [data-attr="Motivating"]`, END = `${cf('end')}, #editor-form [data-f="c:end"]`;
  const made = await withPlayerManager(await fakeSaveGame(undefined, { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }], finance: { balance: 59516431, wageBill: 1, topWage: 1 } }), 1);
  // Everything a version's own savedit.js reads of a save: each club's record and money, each member of staff, the Short List.
  const reads = async (t, bytes) => { const S = await import(`./${t}/web/savedit.js`), L = await import(`./${t}/web/shortlist.js`), g = new S.SaveGame(new Uint8Array(bytes)), rows = [], clubs = []; if (g.loadMore) await g.loadMore();
    for (let i = 0; i < 40; i++) { try { rows.push(g.read(i)); } catch { rows.push(null); } } for (let i = 0; i < 4; i++) { try { clubs.push([S.clubInfo(g, i), S.clubFinances(g, i)]); } catch { clubs.push(null); } }
    return JSON.stringify({ rows, clubs, lists: (() => { const l = L.scoutManager(g); return l?.managers.map((m) => [m.name, [...l.ids(m.id)]]) ?? null; })(), players: g.players() }); };
  const open = async (p, bytes, pane) => { await p.evaluate(([n, b]) => window.Module.FS.writeFile(`/user/${n}`, new Uint8Array(b)), [NAME, Array.from(bytes)]); await p.click('#editor-open'); await p.click(`#editor-home [data-open-save="${NAME}"]`); await p.click(`#editor-tabs [data-pane="${pane}"]`); };
  const keep = async (p) => { await p.click('#editor-save'); await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 }); return p.evaluate((n) => Array.from(window.Module.FS.readFile(`/user/${n}`)), NAME); };
  const club = async (p) => { await p.fill('#clubs-search', 'juv'); await p.click('#clubs-results [data-club]'); await p.waitForSelector(cf('balance')); };
  const put = async (p, k, v) => { await p.fill(cf(k), v); await p.locator(cf(k)).dispatchEvent('change'); await p.waitForTimeout(200); };
  const staff = async (p) => { await p.click('#editor-tabs [data-pane="managers"]'); await p.selectOption('#managers-job', '12'); await p.click('#managers-results [data-mgr="1"]'); await p.locator('#editor-form [data-form-tab="attributes"]').click({ timeout: 2000 }).catch(() => {}); await p.waitForSelector(MOT, { state: 'attached' }); };
  const scout = async (p) => { await p.click('#editor-tabs [data-pane="scout"]'); await p.waitForSelector('#scout-results .ed-row'); return p.$$eval('#scout-results .ed-row', (r) => r.map((x) => `${x.querySelector('b').textContent}${x.closest('.scout-item').querySelector('.sl-star')?.getAttribute('aria-pressed') === 'true' ? '*' : ''}`)); };
  const contract = (p) => p.locator('#editor-form [data-form-tab="contract"]').click({ timeout: 2000 }).catch(() => {});
  const see = async (p, first) => { if (first) await club(p); else { await p.click('#editor-tabs [data-pane="clubs"]'); await club(p); } const c = [await p.inputValue(cf('balance')), await p.inputValue(cf('reputation'))]; await staff(p); const m = [await p.inputValue(MOT)]; await contract(p); m.push(await p.inputValue(END)); return { club: c, staff: m, scout: await scout(p) }; };
  await serve(MAIN);
  const main = await page('main, Squad Hub', async (p) => { await open(p, made, 'clubs'); await club(p); await put(p, 'balance', '7000000'); await put(p, 'reputation', '9100');
    await staff(p); await put(p, 'Motivating', '7'); await contract(p); await put(p, 'end', '2007-06-30'); await scout(p); await p.click('#scout-results .sl-star'); await p.waitForSelector('#scout-results .sl-star[aria-pressed="true"]');
    const bytes = await keep(p); return { bytes, seen: await see(p) }; });
  check('main: all three screens changed the save', main && main.seen.club.join() === `7,000,000,${main.seen.club[1]}` && /^9,?100$/.test(main.seen.club[1]) && main.seen.staff.join() === '7,2007-06-30' && main.seen.scout.filter((x) => x.endsWith('*')).length === 1 && Buffer.compare(Buffer.from(main.bytes), Buffer.from(made)), JSON.stringify(main?.seen));
  if (!main) { console.log('no save to go on with'); process.exit(1); }
  const rMain = await reads(MAIN, main.bytes), rBack = await reads(BACK, main.bytes);
  check(`${BACK}'s reader finds in that save what main's does`, rMain === rBack && rMain !== await reads(MAIN, made), `${rMain.length} ${rBack.length}`);
  await serve(BACK);
  const back = await page(`${BACK}, Squad Hub`, async (p) => { await open(p, main.bytes, 'clubs'); const seen = await see(p, true); await p.click('#editor-tabs [data-pane="clubs"]'); await club(p); await put(p, 'balance', '6000000'); return { seen, bytes: await keep(p) }; });
  check(`${BACK}: the same amounts, contract and star on its own screens`, JSON.stringify(back?.seen) === JSON.stringify(main.seen), JSON.stringify([back?.seen, main.seen]));
  await serve(MAIN);
  const again = await page('main again, Squad Hub', async (p) => { await open(p, back.bytes, 'clubs'); return see(p, true); });
  check('main again: the change made on the older version, and the others still there', again?.club[0] === '6,000,000' && JSON.stringify([again.club[1], again.staff, again.scout]) === JSON.stringify([main.seen.club[1], main.seen.staff, main.seen.scout]), JSON.stringify(again));
}
console.log(bad ? `${bad} FAILED` : 'ALL OK'); child.kill('SIGKILL'); await ctx.close(); await pages.close(); store.close(); google.close(); process.exit(bad ? 1 : 0);
