// realround.mjs <repo> <builds> <game> <profile> <port> <step> <save>: a real save through the real page and engine. Steps: up | after | hurt | lost
import { createRequire } from 'node:module'; import { createHash } from 'node:crypto'; import { join } from 'node:path'; import { readFileSync, readdirSync, statSync, rmSync, openSync, readSync, closeSync } from 'node:fs';
const [REPO, builds, game, profile, port, step, save] = process.argv.slice(2), src = readFileSync(save), P = 4 << 20;
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright'), sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
if (step === 'hurt') {                                             // the middle part of Career.sav goes from the disk
  const want = src.subarray(4 * P, 5 * P); let n = 0; const at = join(profile, 'Default');
  for (const f of readdirSync(at, { recursive: true }).map((x) => join(at, x))) { const s = statSync(f); if (s.isFile() && s.size === P && readFileSync(f).equals(want)) { rmSync(f); n++; } }
  console.log('part files taken away:', n); process.exit(0);
}
const { createApp } = await import(`${REPO}/web/server.mjs`), { createStats } = await import(`${REPO}/web/stats.mjs`);
const server = createApp({ gameDir: game, buildDir: join(builds, 'build-web'), asyncifyDir: join(builds, 'build-web-asyncify'), asyncifyReads: 'webkit', manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout', yearInvite: false });
await new Promise((ok) => server.listen(Number(port), '127.0.0.1', ok));
const ctx = await chromium.launchPersistentContext(profile, { acceptDownloads: true, viewport: { width: 1280, height: 950 } }), p = await ctx.newPage(), lines = [];
p.on('console', (m) => lines.push(m.text())); p.on('crash', () => console.log('TAB ENDED')); p.on('pageerror', (e) => console.log('page error:', e.message.slice(0, 200))); p.on('dialog', (d) => d.accept());
await ctx.route('**/api/report', (r) => r.fulfill({ status: 204, body: '' }));
const start = async () => { await p.waitForFunction(() => document.querySelector('#go')?.offsetParent || window.Module?.calledRun || !document.querySelector('#saves-open')?.hidden, null, { timeout: 120000 }); if (await p.isVisible('#go')) await p.click('#go').catch(() => {}); await p.waitForSelector('#saves-open:not([hidden])', { state: 'attached', timeout: 180000 }); await p.waitForTimeout(6000); if (await p.isVisible('#consent-no').catch(() => false)) await p.click('#consent-no'); };
const list = async () => { await p.evaluate(() => { if (!document.querySelector('#saves-list')?.offsetParent) document.querySelector('#saves-open').click(); }); await p.waitForTimeout(1500); return (await p.locator('#saves-list').innerText()).replace(/\s+/g, ' ').slice(0, 500); };
const down = async (sel) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate((s) => { const [row, q] = s; const r = row ? [...document.querySelectorAll('#saves-list tr')].find((x) => x.innerText.includes(row)) : document; r.querySelector(q).click(); }, sel)]); return readFileSync(await d.path()); };
try {
  await p.goto(`http://127.0.0.1:${port}/?engine=jspi`); await start();
  if (step === 'up') {
    await list(); await p.setInputFiles('#saves-file', save); await p.waitForTimeout(8000); console.log('list:', await list());
    const name = save.split('/').pop(), back = await down([name, 'button[data-i]']); console.log('uploaded, then downloaded:', sha(back) === sha(src) ? 'the same bytes' : `DIFFERENT ${back.length} ${src.length}`);
  }
  if (step === 'after') {
    console.log('list:', await list()); const mine = await down(['samesave.sav', 'button[data-i]']); console.log('the game\'s own save, downloaded:', mine.length, sha(mine));
    await p.setInputFiles('#saves-file', { name: 'Again.sav', mimeType: 'application/octet-stream', buffer: mine }).catch((e) => console.log(e.message.slice(0, 80))); await p.waitForTimeout(8000);
    for (const what of ['now', 'after a reload']) { if (what !== 'now') { await p.reload(); await start(); } await list(); console.log('Again.sav', what, sha(await down(['Again.sav', 'button[data-i]'])) === sha(mine) ? 'the same bytes' : 'DIFFERENT', '| Career.sav', sha(await down(['Career.sav', 'button[data-i]'])) === sha(src) ? 'the same bytes' : 'DIFFERENT'); }
    const z = await down([null, '#saves-all']); console.log('Download all:', z.length, 'bytes', z.includes(src.subarray(5 * P, 5 * P + 4096)) ? 'holds Career.sav' : 'WITHOUT it');
  }
  if (step === 'lost') { console.log('list:', await list()); for (const l of lines.filter((x) => /can no longer read|vault:/.test(x))) console.log('log:', l.slice(0, 220)); }
} catch (e) { console.log('STOPPED', e.message.split('\n')[0]); console.log(lines.slice(-8).join('\n').slice(0, 1500)); }
await Promise.race([ctx.close(), new Promise((ok) => setTimeout(ok, 5000))]); process.exit(0);
