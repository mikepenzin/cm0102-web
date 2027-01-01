// The day a new version comes to the main site: nothing of a feature that waits for its release reaches a player (web/README.md, "Levels
// and early access"). The real server as the main site, over a store as the version before left it (early/features.json with the days of
// the features it had, no release), with real accounts: signed out, free, a Squad Player, a Club Legend, an admin, and a tester; in the
// Christmas week and after it. The features that wait are those of features.js not in RELEASED_BEFORE, so a new key is checked by itself.
//
// 1. Who had played before the new version opens the page: what What's new says by itself has nothing of a feature that waits.
// 2. Each window: no place of such a feature (feature-places.mjs), and no text, label or hint that names one (WORDS and its texts in
//    features.js), but for the ones in FINE. Then what the browser keeps: no diary, no note of a poll.
// 3. What the server says: its routes refuse, without a word of why; /api/me, the manifest.
//    And this version's page with the version before's server: in a deploy with two machines, and after a way back.
// 4. An admin and a tester have every one of them, marked "Not released"; to the tester the admin's routes are shut.
// 5. The features the site had keep their days.
// 6. The owner releases on the admin page's own route: to Club Legends now, on a day, to everyone, a wave, and takes back; each player's
//    next load has it, or not.
// Needs the checks' build and Playwright: node web/build-app.mjs --check, then
//   NODE_PATH=$(npm root -g) node web/test/mainsite-check.mjs [folder: the texts each player sees, as JSON, and pictures]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crashTab } from './crash-tab.mjs';
import { startDemoSite } from './demo-site.mjs';
import { KEYS, OPTIONS, PLACES, SURFACES, asksForNotes, giveFiles, lockOf, seen, shut, toGame, wait } from './feature-places.mjs';
import { FEATURES, RELEASED_BEFORE } from '../features.js';
import { POLLS } from '../polls.js';
import { appIn } from '../server.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const OUT = process.argv[2] ? resolve(process.argv[2]) : null;
if (OUT) mkdirSync(OUT, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };

const WAITS = FEATURES.filter((f) => !RELEASED_BEFORE.includes(f.key)), KEYS_W = WAITS.map((f) => f.key);
check('there are features that wait', WAITS.length > 0);
// How a text can name a feature, beside its name, title and line in features.js.
const WORDS = { 'career-diary': [/\bCareers\b/, /\bdiary\b/i], 'squad-planner': [/\bPlanner\b/], 'squad-progress': [/^Progress$/], 'install-app': [/\binstall(ed)?\b/i], 'my-reports': [/^Your reports$/],
  'add-leagues': [/\badd leagues\b/i, /^More leagues\b/], 'poll-online-worlds': [/\bpoll\b/i, /online worlds/i], 'stop-save': [/^The game stopped last time/], 'injuries-bans': [/injuries and bans/i], 'career-timeline': [/\btimeline\b/i],
  'value-for-money': [/value for money/i], 'scout-export': [/spreadsheet/i] };
// Texts that say something else with such words. Each is on the version before too.
const FINE = [/install it from the address bar/];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NAMES = WAITS.map((f) => [f.key, [...[f.title, f.name.replace(/^Option: /, '')].filter((x) => x && x.length > 8).map((x) => new RegExp(esc(x), 'i')), ...(f.line ? [new RegExp(esc(f.line), 'i')] : []), ...(WORDS[f.key] ?? [])]]);
const named = (texts) => texts.filter((x) => !FINE.some((r) => r.test(x))).flatMap((x) => NAMES.filter(([, rs]) => rs.some((r) => r.test(x))).map(([k]) => `${k}: "${x.slice(0, 140)}"`));
// Every text on the screen: of the elements that show, their own words, labels, hints and choices.
const texts = (p, root = 'body') => p.evaluate((root) => {
  const out = new Set(), clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  for (const e of document.querySelector(root).querySelectorAll('*')) {
    const s = getComputedStyle(e), shows = e.matches('option') ? !e.hidden && e.closest('select')?.getClientRects().length : e.getClientRects().length && s.visibility !== 'hidden';
    if (!shows || e.closest('#log, script, style')) continue;
    for (const n of e.childNodes) if (n.nodeType === 3 && clean(n.data)) out.add(clean(n.data));
    for (const a of ['title', 'aria-label', 'placeholder', 'alt', 'data-label']) if (clean(e.getAttribute(a))) out.add(clean(e.getAttribute(a)));
  }
  return [...out];
}, root);

// The clock of this process, so of the server: its Date runs from a moment.
const RealDate = Date;
let off = 0;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now() + off])); } static now() { return RealDate.now() + off; } };

const ADMIN = 'owner@example.com';
const PLAYERS = [['signed out', null], ['free', null], ['a Squad Player', 'squad'], ['a Club Legend', 'legend'], ['an admin', null], ['a tester', null]].map(([who, level], i) => ({ who, level, user: i ? { sub: `730000${i}`, email: i === 4 ? ADMIN : `p${i}@example.com`, email_verified: true, name: 'Player' } : null }));
const SHOWN = ['home', 'players', 'player', 'scout', 'planner', 'set', 'saves', 'review', 'menu', 'options', 'patches', 'account', 'help'];
const browser = await chromium.launch();

async function week(label, at) {
  off = Date.parse(at) - RealDate.now();
  // The days as the version before keeps them: some past, some ahead.
  const ahead = (n) => new Date(Date.parse(at) + n * 86400e3).toISOString().slice(0, 10), dated = FEATURES.filter((f) => RELEASED_BEFORE.includes(f.key) && !f.everyone && !f.legends);
  const days = Object.fromEntries(dated.map((f, i) => [f.key, ahead([-20, -1, 2, 4, 9][i % 5])]));
  const site = await startDemoSite({ appDir, polls: true, live: { days }, admins: [ADMIN] }), at0 = Date.now();
  const json = async (path, cookie, o = {}) => { const r = await fetch(site.BASE + path, { ...o, headers: { ...(cookie ? { cookie } : {}), 'x-cm': '1', 'content-type': 'application/json', ...o.headers } }); let body = null; try { body = await r.json(); } catch { /* none */ } return { status: r.status, body }; };
  try {
    for (const x of PLAYERS) if (x.level) await site.s3.put(`grants/${x.user.sub}.json`, Buffer.from(JSON.stringify({ level: x.level, by: ADMIN, at: '2026-12-01T00:00:00.000Z' })), { type: 'application/json' });
    // The tester's role, as the admin page writes it (cloud.mjs setTester; tester-check.mjs goes through its button).
    await site.s3.put(`roles/${PLAYERS[5].user.sub}.json`, Buffer.from(JSON.stringify({ sub: PLAYERS[5].user.sub, rights: [{ right: 'tester', since: '2026-12-27T00:00:00.000Z', by: ADMIN }] })), { type: 'application/json' });
    // The Squad Player's account saw the last What's new on the version before; the others are new on the site.
    await site.s3.put(`accounts/${PLAYERS[2].user.sub}.json`, Buffer.from(JSON.stringify({ email: PLAYERS[2].user.email, shown: { news: '2026-12-24', tour: true } })), { type: 'application/json' });
    const context = async (x, dev = { viewport: { width: 1280, height: 900 } }) => {
      const ctx = await browser.newContext({ reducedMotion: 'reduce', ...dev });
      ctx.setDefaultTimeout(15000);
      await ctx.addInitScript((d) => { const now = Date.now, R = Date; globalThis.Date = class extends R { constructor(...a) { super(...(a.length ? a : [now() + d])); } static now() { return now() + d; } }; }, off);
      // Played before, on the version before: the tour and its last release seen.
      await ctx.addInitScript(() => { if (!localStorage.getItem('cm0102-tour-seen')) for (const [k, v] of Object.entries({ 'cm0102-tour-seen': '1', 'cm0102-news-seen': '2026-12-24', 'cm0102-draw-seen': '1', 'cm0102-editor-used': '1' })) localStorage.setItem(k, v); });
      if (x.user) {
        const p = await ctx.newPage();
        await signIn(p, x.user);
        await p.close();
      }
      x.cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
      return ctx;
    };
    let turn = Promise.resolve();                      // one sign-in at a time: the stand-in of Google has one user
    const signIn = (p, user) => (turn = turn.then(async () => { site.google.user = user; await p.goto(`${site.BASE}/auth/google/start?mode=page`); await p.waitForLoadState(); }));
    // The first visit: the panel that opens by itself, or null, and the page with the game running.
    const start = async (ctx, path = '/') => {
      const p = await ctx.newPage(), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.on('dialog', (d) => d.accept());
      await p.goto(site.BASE + path);
      await p.waitForFunction(() => document.querySelector('#whatsnew[open]') || document.getElementById('go')?.offsetParent || window.__fake);
      const news = await p.locator('#whatsnew[open]').count() ? await texts(p, '#whatsnew') : null;
      if (news) await p.click('#whatsnew-ok');
      await toGame(p);
      return { p, news, errors };
    };
    const visit = async (x) => {
      const tag = `${label}, ${x.who}`, all = x.who === 'an admin' || x.who === 'a tester', ctx = await context(x);
      const seenTexts = {};
      try {
        const { p, news, errors } = await start(ctx);
        seenTexts["What's new"] = news;
        if (!x.user || x.level === 'squad') check(`${tag}: who saw the version before's What's new gets none by itself`, !news, news);
        check(`${tag}: What's new by itself names nothing that waits`, all || !named(news ?? []).length, named(news ?? []));
        await giveFiles(p);
        for (const surface of SHOWN) {
          const keys = KEYS_W.filter((k) => PLACES[k][0] === surface);
          await shut(p);
          await SURFACES[surface](p);
          await p.waitForTimeout(400);
          if (all) {
            const gone = [];
            for (const k of keys) if (!await wait(() => seen(p, PLACES[k][1]))) gone.push(k);
            check(`${tag}: ${surface}: has all that waits`, !gone.length, gone.join(', '));
            // Progress has its mark beside a result, which needs two saves of a career (progress-check.mjs).
            const marked = keys.filter((k) => k !== 'squad-progress'), tab = marked.map((k) => PLACES[k][1]).find((sel) => /tab-/.test(sel));
            if (tab) await p.click(tab);                 // a tab has its badge on its own page
            if (marked.length) check(`${tag}: ${surface}: marked "Not released"`, await wait(() => seen(p, '.early-badge.unreleased'), 8000));
          } else {
            const found = [];
            for (const k of keys) if (await seen(p, PLACES[k][1])) found.push(k);
            const said = seenTexts[surface] = await texts(p);
            check(`${tag}: ${surface}: nothing that waits shows, and no text names it`, !found.length && !named(said).length, [...found, ...named(said)].join(' | '));
          }
          if (OUT) await p.screenshot({ path: join(OUT, `${tag.replace(/\W+/g, '-')}-${surface}.png`) });
        }
        if (all && KEYS_W.includes('match-view')) check(`${tag}: 2D match on, at a match: the engine is asked for notes`, await asksForNotes(p));
        if (!all) {
          // What's new from Help, with what comes soon.
          await shut(p);
          await SURFACES.help(p);
          await p.click('#help-news');
          await p.waitForSelector('#whatsnew[open]');
          const said = seenTexts["What's new, from Help"] = await texts(p, '#whatsnew');
          check(`${tag}: What's new from Help, with what comes soon, names nothing that waits`, !named(said).length, named(said));
          await p.click('#whatsnew-ok');
          const free = [];
          for (const k of KEYS_W) if (OPTIONS[k] && await lockOf(p, OPTIONS[k]) !== 1) free.push(k);
          check(`${tag}: the engine keeps every option that waits at its default, and out of its own box`, !free.length, free.join(', '));
          if (KEYS_W.includes('match-view')) check(`${tag}: 2D match kept as on, at a match: no pitch, and the engine is not asked for notes`, !await asksForNotes(p));
          await p.waitForTimeout(1500);
          const kept = await p.evaluate(async () => ({ dbs: (await indexedDB.databases()).map((d) => d.name), keys: Object.keys(localStorage), had: localStorage.getItem('cm0102-features-had') }));
          check(`${tag}: the browser keeps no diary, no note of a poll and none of them as had`, !kept.dbs.some((d) => /diary/.test(d)) && !kept.keys.some((k) => /diary|poll/.test(k)) && !KEYS_W.some((k) => (kept.had ?? '').includes(k)), kept);
          await p.close();                             // the game runs in one tab
          // The icon's shortcuts are a part of Install: an address with one opens nothing.
          const q = (await start(ctx, '/?open=saves')).p;
          await q.waitForTimeout(3000);
          check(`${tag}: the address of a shortcut opens no window, and no poll or card comes`, !await q.locator('dialog[open], #poll-card:visible, #stop-save:visible').count());
          await q.close();
        }
        check(`${tag}: no error on the page`, !errors.length, errors.join(' | '));
      } catch (e) { check(`${tag}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
      if (OUT && !all) writeFileSync(join(OUT, `${tag.replace(/\W+/g, '-')}.json`), JSON.stringify(seenTexts, null, 1));
    };
    await Promise.all(PLAYERS.map(visit));

    // A phone after a stop on the screen, signed out and as a Club Legend: the tip, the saves' line about Safari, the card of the newest save.
    await Promise.all([PLAYERS[0], PLAYERS[3]].map(async (x) => {
      const tag = `${label}, ${x.who} on a phone`, ctx = await context(x, { ...devices['iPhone 15'], deviceScaleFactor: 1 });
      try {
        const { p } = await start(ctx);
        await giveFiles(p);
        const said = [...await texts(p)];
        await SURFACES.saves(p); await p.waitForTimeout(400); said.push(...await texts(p));
        await shut(p); await SURFACES.help(p); await p.waitForTimeout(300); said.push(...await texts(p));
        await shut(p);
        await p.waitForFunction(() => JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.game);
        await p.waitForTimeout(400);
        await crashTab(ctx, p);
        const q = (await start(ctx)).p;
        await q.waitForTimeout(3000);
        said.push(...await texts(q));
        check(`${tag}: nothing names what waits, also after the game stopped`, !named(said).length && !await q.locator('#stop-save:visible').count(), named(said).join(' | '));
      } catch (e) { check(`${tag}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
    }));

    // This version's page with the version before's server (review C385), signed out and as a Club Legend: in a deploy, while one of the site's two
    // machines is still old, the first answer of all; and after a way back, the browser's kept copy of the page, as the server is slow to give it.
    for (const x of [PLAYERS[0], PLAYERS[3]]) {
      const ctx = await context(x);
      const nothing = async (tag, p) => {
        const found = [], said = [];
        for (const surface of SHOWN) {
          await shut(p);
          await SURFACES[surface](p);
          await p.waitForTimeout(400);
          for (const k of KEYS_W) if (PLACES[k][0] === surface && await seen(p, PLACES[k][1])) found.push(k);
          said.push(...await texts(p));
        }
        for (const k of KEYS_W) if (OPTIONS[k] && await lockOf(p, OPTIONS[k]) !== 1) found.push(`${k} in the engine`);
        if (KEYS_W.includes('match-view') && await asksForNotes(p)) found.push('match-view at a match');
        const dbs = await p.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
        check(`${tag}: nothing that waits shows, is told or kept`, !found.length && !named(said).length && !dbs.some((d) => /diary/.test(d)), [...found, ...new Set(named(said))].join(' | '));
      };
      try {
        site.older.me = true;
        const { p, news } = await start(ctx);
        await giveFiles(p);
        await nothing(`${label}, ${x.who}, the server before answers first`, p);
        check(`${label}, ${x.who}, the server before answers first: What's new names nothing that waits`, !named(news ?? []).length, named(news ?? []));
        site.older.me = false;
        await p.reload();
        await toGame(p);
        await p.waitForFunction(() => /page: kept for a start without a connection: release/.test(document.getElementById('log').textContent), null, { timeout: 60000 })
          .catch(async () => console.log(await p.evaluate(() => document.getElementById('log').textContent.match(/page: .*(copy|kept).*/g))));
        await p.close();
        Object.assign(site.older, { me: true, slow: 7500 });
        const q = (await start(ctx)).p;
        const copy = await q.evaluate(() => document.getElementById('log').textContent.match(/page: this page came from the kept copy.*/)?.[0] ?? '');
        check(`${label}, ${x.who}, after a way back: the page is the browser's copy`, Boolean(copy), copy);
        await giveFiles(q);
        await nothing(`${label}, ${x.who}, the kept page after a way back`, q);
      } catch (e) { check(`${label}, ${x.who}, the version before's server: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { Object.assign(site.older, { me: false, slow: 0 }); await ctx.close(); }
    }

    // The server's own answers.
    const poll = POLLS.find((x) => KEYS_W.includes(x.key));
    for (const x of PLAYERS.slice(0, 4)) {
      const tag = `${label}, ${x.who}, the server`, { early } = (await json('/api/me', x.cookie)).body, { hidden, knows, ...rest } = early;
      check(`${tag}: /api/me has each as hidden, and a day, a level or a moment of none`, KEYS_W.every((k) => hidden.includes(k)) && hidden.length === KEYS_W.length && !KEYS_W.some((k) => JSON.stringify(rest).includes(`"${k}"`)), early);
      const mine = await json('/api/report/mine?anon=11111111-2222-4333-8444-555555555555', x.cookie);
      check(`${tag}: Your reports are refused, with no word of whose they are`, mine.status === 403 && JSON.stringify(mine.body) === '{"error":"not found"}', mine);
      const share = await json('/api/shares?kind=career&title=A&text=B', x.cookie, { method: 'POST', body: 'x' });
      check(`${tag}: a career is not shared, and nobody is told of the diary`, [401, 403].includes(share.status) && !/career|legend/i.test(share.body?.error), share);
      const diary = await json('/api/careers', x.cookie);
      check(`${tag}: the diary in the account is refused, and nobody is told of it`, [401, 403].includes(diary.status) && !/career|diary|legend/i.test(JSON.stringify(diary.body)), diary);
      if (poll) { const sent = await json('/api/poll', x.cookie, { method: 'POST', body: JSON.stringify({ poll: poll.id, lang: 'en', answers: { [poll.questions[0].id]: poll.questions[0].answers.at(-1).id } }) }); check(`${tag}: an answer to the poll is refused`, sent.status === 410, sent); }
    }
    {
      const tag = `${label}, a tester, the server`, x = PLAYERS[5], me = (await json('/api/me', x.cookie)).body;
      check(`${tag}: /api/me has each as not released, none hidden, and says they are a tester`, !me.early.hidden.length && KEYS_W.every((k) => me.early.unreleased.includes(k)) && Boolean(me.user.tester), me);
      const mine = await json('/api/report/mine?anon=11111111-2222-4333-8444-555555555555', x.cookie), diary = await json('/api/careers', x.cookie);
      check(`${tag}: Your reports and the diary in the account answer`, mine.status === 200 && diary.status === 200, [mine, diary]);
      const days = await json('/api/admin/early', x.cookie), put = await json('/api/admin/early', x.cookie, { method: 'PUT', body: '{"changes":[]}' });
      check(`${tag}: the release days are neither shown nor taken`, [days, put].every((r) => [401, 403].includes(r.status)), [days, put]);
    }
    const app = (await json('/manifest.webmanifest')).body;
    check(`${label}, the manifest: no shortcut, no file of a save, no picture of the diary`, app && !app.shortcuts && !app.file_handlers && !named(app.screenshots.map((s) => s.label)).length, app);
    const before = (await json('/api/me', PLAYERS[1].cookie)).body.early, read = JSON.parse((await site.s3.getBuffer('early/features.json')).toString());
    check(`${label}: the features the site had keep their days`, dated.every((f) => (days[f.key] > ahead(0) ? before.features[f.key] === days[f.key] : before.opened[f.key] === days[f.key] || !before.features[f.key])) && dated.every((f) => read[f.key] === days[f.key]), [before, days]);

    // The owner's releases, as the admin page sends them, and each player's next load.
    const early = async () => Object.fromEntries((await json('/api/admin/early', PLAYERS[4].cookie)).body.features.map((f) => [f.key, f]));
    const put = async (list) => { const now = await early(); return json('/api/admin/early', PLAYERS[4].cookie, { method: 'PUT', body: JSON.stringify({ changes: list.map(([key, legends, everyone]) => ({ key, legends, everyone, was: { legends: now[key].legends, everyone: now[key].everyone } })) }) }); };
    const has = async (x, key) => {
      const ctx = await context(x);
      try { const { p, news } = await start(ctx); await giveFiles(p); await SURFACES[PLACES[key][0]](p); await p.waitForTimeout(500);
        const it = await seen(p, PLACES[key][1]);
        if (it && /tab-/.test(PLACES[key][1])) { await p.click(PLACES[key][1]); await p.waitForTimeout(1500); }
        const own = await p.locator(PLACES[key][1]).first().getAttribute('aria-controls').catch(() => null);
        return { it, locked: it && await p.locator(`${own ? `#${own}` : PLACES[key][1]} .early-locked:visible`).count() > 0, news: Boolean(news?.some((t) => t === FEATURES.find((f) => f.key === key).title)) };
      } finally { await ctx.close(); }
    };
    const [legend, free] = [PLAYERS[3], PLAYERS[0]], T = new Date().toISOString().slice(0, 10), next = ahead(3);
    // Of each: 'nothing' of it, 'locked' (the line with who has it), 'has' it, or 'told' too, by What's new at this load (once for an account).
    const how = (x) => (!x.it ? 'nothing' : x.locked ? 'locked' : x.news ? 'told' : 'has');
    const says = async (what, key, wantLegend, wantFree) => {
      const [l, o] = await Promise.all([has(legend, key), has(free, key)]);
      check(`${label}, ${what}: a Club Legend: ${wantLegend}; a player signed out: ${wantFree}`, how(l) === wantLegend && how(o) === wantFree, [l, o]);
    };
    const [A, B] = ['career-diary', 'my-reports'];
    if ([A, B].every((k) => KEYS_W.includes(k)) && !FEATURES.every((f) => RELEASED_BEFORE.includes(f.key))) {
      const no = await json('/api/admin/early', PLAYERS[3].cookie, { method: 'PUT', body: '{"changes":[]}' });
      check(`${label}: a Club Legend can release nothing`, [401, 403].includes(no.status), no);
      check(`${label}: a release to Club Legends now is taken`, (await put([[A, T, null]])).status === 200);
      await says('released to Club Legends now', A, 'told', 'locked');
      check(`${label}: with a day ahead`, (await put([[B, next, ahead(17)]])).status === 200);
      await says('released on a day ahead', B, 'nothing', 'nothing');
      off += 3 * 86400e3;
      await new Promise((r) => setTimeout(r, 50));
      await says('that day has come', B, 'told', 'locked');
      check(`${label}: a wave, to everyone`, (await put([[A, T, ahead(3)], [B, next, ahead(3)]])).status === 200);
      await says('the wave is everyone\'s (1)', A, 'has', 'told');
      await says('the wave is everyone\'s (2)', B, 'has', 'told');
      check(`${label}: both taken back`, (await put([[A, null, null], [B, null, null]])).status === 200);
      const gone = (await Promise.all([legend, free].flatMap((x) => [has(x, A), has(x, B)]))).filter((x) => how(x) !== 'nothing' || x.news);
      check(`${label}, taken back: nobody has them, and What's new does not name them`, !gone.length, gone);
      off -= 3 * 86400e3;
    }
    check(`${label}: the check stayed in its week`, Date.now() - at0 < 15 * 60e3);
  } finally { await site.close(); }
}
try {
  await week('in the Christmas week', '2026-12-28T12:00:00Z');
  await week('after it', '2027-01-08T12:00:00Z');
} finally { await browser.close(); }
console.log(ok ? 'main site check: all ok' : 'main site check: FAILED');
process.exit(ok ? 0 : 1);
