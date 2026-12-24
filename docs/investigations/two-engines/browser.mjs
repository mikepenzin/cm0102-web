// One career in one browser profile: main's page and engine, then the live version's, then main's again (docs/investigations/two-engines-one-career.md).
// The save goes through each page's own storage: written by the game, kept by the page, found by the next page at the same address.
//
//   NODE_PATH=$(npm root -g) node docs/investigations/two-engines/browser.mjs <jspi|asyncify> <game folder> <out>
//        <main checkout> <main builds> <live checkout> <live builds> [days,days,days]
//
// A builds folder holds build-web and build-web-asyncify (web/deploy/cloud-engine.sh, or the live site's own files).
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright');
const [suspend, game, out, mainSrc, mainBuild, liveSrc, liveBuild, days = '60,30,30'] = process.argv.slice(2);
const PORT = 18600 + (suspend === 'jspi' ? 0 : 1), BASE = `http://127.0.0.1:${PORT}/?engine=${suspend}`;
const profile = join(resolve(out), 'profile');
rmSync(profile, { recursive: true, force: true }); mkdirSync(profile, { recursive: true });
const RULES = ['european_squad_30 = on', 'bigger_national_squads = on', 'substitutes = 9_5'];
const SETTINGS = ['display = widescreen', 'database = 3.9.68', 'changing_rules = on', 'faster_days = on', ...RULES].join('\n') + '\n';
const FIRST = 'wait screen:0x823950 600000; 8200 click 835 362; 8500 click 1059 698; wait setup; ';
const NEW = FIRST + '2500 click 443 236; wait leagues; 2500 click 1128 762; '
  + 'wait typing 3600000; 1000 type Test; 3000 click 896 413; 4000 type Smoke; 7000 click 1128 762; wait screen:0x821900; 1000 click 1128 762; '
  + 'wait screen:0x822260; 1000 click 248 217; wait screen:0x454900; 1000 click 1155 18; wait screen:0x822aa0; 1000 click 1128 762; '
  + 'wait screen:0x81ff10; 1000 click 1128 762; wait first-news 3600000; 2500 click 72 220; wait popup; 1000 click 199 474; '
  + 'wait screen:0x6b2d80; 1000 click 1128 762';
const LOAD = 'wait setup 600000; 2500 click 443 322; 6000 click 712 342; 8000 click 1128 762';   // no settings screen now; a save made on holiday goes on by itself
const me = { auth: true, user: { email: 'legend@example.com', cloud: false, level: 'legend' }, early: { legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
const sha = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);
let ok = true, before = null;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${suspend}: ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const legs = [['main', mainSrc, mainBuild], ['live', liveSrc, liveBuild], ['main', mainSrc, mainBuild]].map((l, i) => [...l, Number(days.split(',')[i])]);
for (const [i, [name, src, build, n]] of legs.entries()) {
  const mod = (f) => import(pathToFileURL(join(resolve(src), 'web', f)).href);
  const { createApp } = await mod('server.mjs'), { createStats } = await mod('stats.mjs');
  const server = createApp({ gameDir: resolve(game), buildDir: join(resolve(build), 'build-web'), asyncifyDir: join(resolve(build), 'build-web-asyncify'),
    manifestPath: join(resolve(src), 'tools/clean_files/manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout', yearInvite: false });
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const ctx = await chromium.launchPersistentContext(profile, { viewport: { width: 1280, height: 860 } });
  try {
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    await ctx.route('**/api/report', (r) => r.fulfill({ status: 204, body: '' }));
    let exit = null;
    await ctx.exposeFunction('__legExit', (json) => { exit = JSON.parse(json); });
    const play = (steps) => ctx.addInitScript(({ steps, n }) => {
      let m;
      Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
        m = v;
        if (!v || !Array.isArray(v.preRun)) return;
        v.preRun.push(() => {
          Object.assign(v.ENV, { RECOMP_SCRIPT: steps, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1', RECOMP_SAVE_AFTER_DAYS: String(n), RECOMP_SCREEN_LOG: '1', RECOMP_RULE_LOG: '1' });
          if (Array.isArray(v.arguments) && !v.arguments.includes('-seed')) v.arguments.push('-seed', '1');
        });
        const onExit = v.onExit;
        v.onExit = (code) => {
          const got = { code, log: document.getElementById('log')?.textContent ?? '' };
          try { const b = v.FS.readFile('/user/samesave.sav'); let t = ''; for (let k = 0; k < b.length; k += 32768) t += String.fromCharCode.apply(null, b.subarray(k, k + 32768)); got.save = btoa(t); } catch (e) { got.error = String(e); }
          try { window.__legExit(JSON.stringify(got)); } catch { /* gone */ }
          return onExit?.call(v, code);
        };
      } });
    }, { steps, n });
    const p = await ctx.newPage();
    const log = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '').catch(() => '');
    const start = async () => {
      await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open]', { timeout: 600000 });
      if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
      await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
      if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
      await p.waitForFunction(() => window.Module?.FS && /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 900000 });
    };
    if (i) await play(LOAD);
    await p.goto(BASE);
    await p.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off'); });
    if (!i) {
      await p.reload(); await start();
      await p.evaluate((s) => window.Module.FS.writeFile('/user/settings.txt', s), SETTINGS);
      await p.waitForTimeout(8000);
      await play(NEW); await p.reload();
    }
    await start();
    const engine = (await log()).split('\n').find((l) => /page: engine /.test(l)) ?? '';
    check(`leg ${i + 1}, ${name}: the page plays the ${suspend} engine`, engine.includes(`(${suspend} build`), engine.slice(0, 110));
    if (before) {
      const found = await p.evaluate(async () => {     // read from the page's storage, before the game opens it
        const { savesInStorage } = await import('/vault.js');
        const kept = (await savesInStorage()).find((x) => x.name === 'samesave.sav');
        if (!kept) return 'not there';
        const h = await crypto.subtle.digest('SHA-256', await (await kept.blob()).arrayBuffer());
        return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
      }).catch((e) => String(e));
      check(`leg ${i + 1}, ${name}: the save of the leg before is there, byte for byte`, found === before, `${found} ${before}`);
    }
    const t0 = Date.now();
    while (!exit && Date.now() - t0 < 45 * 60000) await new Promise((r) => setTimeout(r, 1000));
    const text = exit?.log ?? await log(), dates = [...text.matchAll(/date (\d+)\/(\d+)/g)].map((m) => m[0]);
    writeFileSync(join(out, `${i + 1}${name}.log`), text);
    if (!exit) await p.screenshot({ path: join(out, `${i + 1}${name}.png`) });
    const bytes = exit?.save ? Buffer.from(exit.save, 'base64') : null;
    check(`leg ${i + 1}, ${name}: ${n} days played, saved, ended`, exit?.code === 0 && bytes, exit ? `code ${exit.code} ${exit.error ?? ''}, ${bytes?.length} bytes, ${dates.at(-1)}, ${Math.round((Date.now() - t0) / 1000)} s` : `no end, ${dates.at(-1)}`);
    const bad = text.split('\n').filter((l) => /message box|RuntimeError|out of bounds|no function|gave no more memory/.test(l) && !/CD Not Required/.test(l));
    check(`leg ${i + 1}, ${name}: no error box and no fault in the log`, !bad.length, bad.slice(0, 2).join(' | ').slice(0, 300));
    if (!bytes) break;
    before = sha(bytes); writeFileSync(join(out, `HOLIDAY${i + 1}.sav`), bytes);
    await p.waitForTimeout(15000);                 // the page puts the user folder into its storage
  } finally { await ctx.close(); server.closeAllConnections?.(); await new Promise((r) => server.close(r)); }
}
console.log(ok ? `${suspend}: all ok` : `${suspend}: FAILED`);
process.exit(ok ? 0 : 1);
