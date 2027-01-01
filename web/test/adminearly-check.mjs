// The admin page's Early access tab in a browser (admin-early.js, early.mjs; web/README.md, "Levels and early access"), against
// the real server and store of the stand-in site, on a laptop and on two phone sizes: what is not released, one feature
// released now, one on a day, days that are refused, a wave of several, half a feature, one taken back, two admins at once, and
// what a player's /api/me says after each. The preview's page
// shows the main site's days, in the same groups, and
// plans days for what the main site does not have yet.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/adminearly-check.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { addDays, dayText } from '../admin-early.js';
import { createEarly, todayUTC } from '../early.mjs';
import { FEATURES, RELEASED_BEFORE } from '../features.js';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const TOKEN = 'an-admin-token-of-16-chars-x', auth = { authorization: `Bearer ${TOKEN}` };
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const NEW = FEATURES.filter((f) => !RELEASED_BEFORE.includes(f.key)), T = todayUTC();
const need = (key) => { if (!NEW.some((f) => f.key === key)) throw new Error(`${key} is no new feature any more: choose another for this check`); return key; };
// Two of Squad Hub with nothing they need, and an option, which needs game-options.
const [ONE, TWO, THREE] = ['squad-progress', 'career-diary', 'squad-planner'].map(need);
const nameOf = (key) => FEATURES.find((f) => f.key === key).name;

const browser = await chromium.launch();
async function run(label, viewport, phone) {
  const site = await startDemoSite({ adminToken: TOKEN, features: FEATURES, hold: true });
  const ctx = await browser.newContext({ viewport, extraHTTPHeaders: auth, ...(phone ? { isMobile: true, hasTouch: true } : {}), deviceScaleFactor: SHOTS ? 2 : 1 });
  ctx.setDefaultTimeout(10000);
  const a = await ctx.newPage(), errors = [], say = (what, cond, detail) => check(`${label}: ${what}`, cond, detail);
  a.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name, fullPage = false) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await a.screenshot({ path: join(SHOTS, `adminearly-${label.replace(/\W+/g, '-')}-${name}.png`), fullPage }); } };
  const row = (key) => a.locator(`[data-early-row="f:${key}"]`), said = () => a.locator('#early-said').innerText();
  const press = (l) => (phone ? l.tap() : l.click());
  const state = (key, is) => a.waitForSelector(`[data-early-row="f:${key}"][data-state="${is}"]`, { state: 'attached' }).then(() => true, () => false);
  // 'release': each feature's day for Club Legends, in the record; 'features': the day for everyone, in the copy.
  const raw = async (name) => JSON.parse((await site.s3.getBuffer(`early/${name}.json`)).toString());
  const file = async (name) => (name === 'features' ? raw(name) : Object.fromEntries(Object.entries((await raw(name)).features).map(([k, v]) => [k, v.legends])));
  const player = async () => (await (await fetch(`${site.BASE}/api/me`)).json()).early;
  const fits = () => a.evaluate((w) => document.documentElement.scrollWidth <= w, viewport.width);
  const talk = a.locator('#early-ask[open]'), words = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
  try {
    await a.goto(`${site.BASE}/admin#early`);
    await a.waitForSelector('#view-early [data-early-row]');
    const first = await a.locator('[data-group="hidden"] [data-early-row]').count();
    say('every new feature is not released, and only those', first === NEW.length, `${first} of ${NEW.length}`);
    say('each has a line of what it does', await a.locator('#view-early [data-early-row^="f:"]').evaluateAll((l) => l.every((r) => r.querySelector('.what .muted'))));
    say('the plan: how many wait, how many are out', new RegExp(`${NEW.length} not released`).test(await words(a.locator('#early-plan'))), await words(a.locator('#early-plan')));
    say('it fits the width', await fits());
    await shot('first');

    await press(row(ONE).locator('[data-release]'));
    say('released now: with Club Legends', await state(ONE, 'legends'), await said());
    say('released now: today for Club Legends, 14 days later for everyone', (await file('release'))[ONE] === T && (await file('features'))[ONE] === addDays(T, 14));
    let e = await player();
    say('released now: a player is told of it, and of no other new one', e.features[ONE] === addDays(T, 14) && !e.hidden.includes(ONE) && e.hidden.length === NEW.length - 1, e);

    // A day of its own.
    await row(TWO).locator('[data-day="legends"]').fill(addDays(T, 3));
    await row(TWO).locator('[data-day="legends"]').blur();
    say('a day for Club Legends fills in everyone\'s, 14 days later', await row(TWO).locator('[data-day="everyone"]').inputValue() === addDays(T, 17));
    await row(TWO).locator('[data-day="everyone"]').fill(addDays(T, 1));
    await row(TWO).locator('[data-day="everyone"]').blur();
    await press(row(TWO).locator('[data-save]'));
    say('everyone before Club Legends: refused, in words', /Everyone cannot have it before Club Legends/.test(await said()) && (await file('release'))[TWO] === null, await said());
    await row(TWO).locator('[data-day="everyone"]').fill('');
    await row(TWO).locator('[data-day="everyone"]').blur();
    await press(row(TWO).locator('[data-save]'));
    await a.waitForFunction(() => /^Saved/.test(document.getElementById('early-said').textContent));
    say('on a day, with no day for everyone: it waits for its day', await state(TWO, 'hidden') && (await file('release'))[TWO] === addDays(T, 3) && (await player()).hidden.includes(TWO));
    const plan = await words(a.locator('#early-plan'));
    say('the plan says what comes when', plan.includes(dayText(addDays(T, 3))) && plan.includes(`Club Legends get: ${nameOf(TWO)}`) && plan.includes(dayText(addDays(T, 14))) && /No day for everyone yet/.test(plan), plan);

    // Another admin meanwhile: this page's days are old ones.
    await fetch(`${site.BASE}/api/admin/early`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify({ changes: [{ key: THREE, legends: addDays(T, 9), everyone: addDays(T, 30), was: { legends: null, everyone: null } }] }) });
    await press(row(THREE).locator('[data-release]'));
    await a.waitForFunction(() => /^Not saved/.test(document.getElementById('early-said').textContent));
    say('two admins at once: not written over, and the other\'s days show', (await file('release'))[THREE] === addDays(T, 9) && await row(THREE).locator('[data-day="legends"]').inputValue() === addDays(T, 9), await said());

    // A wave.
    const wave = NEW.filter((f) => f.where === 'patches').slice(0, 3).map((f) => f.key);
    for (const key of wave) await press(row(key).locator('label.pick'));
    const bar = a.locator('#early-wave');
    say('several selected: one bar for the wave, in view', /^3 selected/.test(await words(bar)) && await bar.evaluate((b) => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top >= 0; }), await words(bar));
    await shot('wave');
    await bar.locator('[data-wave="legends"]').fill(addDays(T, 5));
    await bar.locator('[data-wave="legends"]').blur();
    await press(a.locator('#early-wave [data-wave="save"]'));
    await a.waitForFunction(() => /^Saved/.test(document.getElementById('early-said').textContent));
    const rel = await file('release'), all = await file('features');
    say('the wave: the same two days for each', wave.every((k) => rel[k] === addDays(T, 5) && all[k] === addDays(T, 19)), wave.map((k) => [k, rel[k], all[k]]));
    say('the wave: the bar goes', await a.locator('#early-wave').isHidden());

    // Taken back: a question first.
    await press(row(ONE).locator('[data-back]'));
    await talk.waitFor();
    say('take back: it says that players lose it', /lose them/.test(await words(talk)) && (await words(talk)).includes(nameOf(ONE)), await words(talk));
    say('take back: the question fits the window', await talk.evaluate((d) => { const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }));
    await shot('take-back');
    await press(talk.locator('button', { hasText: 'Cancel' }));
    say('take back: Cancel leaves it', (await file('release'))[ONE] === T);
    await press(row(ONE).locator('[data-back]'));
    await press(talk.locator('button', { hasText: 'Take it back' }));
    say('take back: not released again, gone for players', await state(ONE, 'hidden') && (await player()).hidden.includes(ONE));

    // Half a feature: the game's options taken back leave the options of Patches with no place.
    await a.locator('[data-fold="open"]').evaluate((d) => { d.open = true; });
    await a.locator('[data-group="legends"] [data-early-row="f:game-options"] [data-back], [data-group="open"] [data-early-row="f:game-options"] [data-back]').first().click();
    await talk.waitFor();
    say('half a feature: it names what needs what, and offers them together', /Half a feature/.test(await words(talk)) && /Change them together/.test(await words(talk)), (await words(talk)).slice(0, 200));
    await press(talk.locator('button', { hasText: 'Cancel' }));
    say('half a feature: Cancel changes nothing', (await file('release'))['game-options'] !== null);

    // The site was put back to an older build for a while, whose admin page set a day for a feature that is not released.
    await site.s3.put('early/features.json', Buffer.from(JSON.stringify({ ...await raw('features'), [ONE]: addDays(T, 2) })), { type: 'application/json' });
    await press(a.locator('#refresh'));
    const older = await a.waitForFunction((k) => /older version of the site/.test(document.querySelector(`[data-early-row="f:${k}"]`)?.textContent ?? ''), ONE).then(() => true, () => false);
    say('after a way back: the day of the older version is said, and the feature stays hidden', older && await state(ONE, 'hidden') && (await player()).hidden.includes(ONE), await words(row(ONE)));

    if (phone) {
      const small = await a.locator('#view-early button:visible, #view-early label.pick:visible, #view-early input[type="date"]:visible').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => `${b.localName} ${b.textContent.trim().slice(0, 20)} ${b.getBoundingClientRect().height}`));
      say('every control is large enough for a finger', !small.length, small.slice(0, 5));
    }
    say('it still fits the width', await fits());
    await shot('end', true);

    // The main site's own page says nothing of a preview.
    say('the main site: no word of the preview or of another site', !/main site|on the preview|this preview/i.test(await words(a.locator('#view-early'))) && await a.locator('#early-readonly').count() === 0);

    // The preview: a server of its own on the same store. Its list is the main site's, group for group, and nothing changes a day there.
    const groups = () => a.evaluate(() => Object.fromEntries(['hidden', 'legends', 'open'].map((g) => [g, [...document.querySelectorAll(`[data-group="${g}"] [data-early-row^="f:"]`)].map((r) => r.dataset.earlyRow)])));
    const odd = () => a.locator('[data-early-row^="f:"]').evaluateAll((l) => l.filter((r) => !r.querySelector('input')).filter((r) => { const x = r.textContent, no = /Not released/.test(x.replace(/not on the main site yet/g, '')); return no !== (r.dataset.state === 'hidden' && !/from \w{3},? \d/.test(x)) || (no && /no day for everyone/.test(x)); }).map((r) => r.dataset.earlyRow));
    const asPreview = async (s3) => {
      const early = createEarly({ s3, features: FEATURES, starts: false });
      await a.unroute('**/api/admin/early');
      await a.route('**/api/admin/early', async (r) => {
        try { const features = r.request().method() === 'PUT' ? await early.change(r.request().postDataJSON().changes) : await early.plan();
          await r.fulfill({ json: { features, today: T, readOnly: true, main: 'https://cm0102.app/admin#early' } });
        } catch (err) { await r.fulfill({ status: err.status ?? 500, json: { error: err.message } }); }
      });
      await a.reload();
      await a.waitForSelector('#early-readonly');
      await a.locator('[data-fold="open"]').evaluate((d) => { d.open = true; });
    };
    const there = await groups(), top = a.locator('#early-readonly');
    await asPreview(site.s3);
    say('the preview: the same groups as the main site\'s page', JSON.stringify(await groups()) === JSON.stringify(there), await groups());
    say('the preview: a row says Not released in that group only, with no word of a day for everyone', !(await odd()).length, await odd());
    say('the preview: the box says whose days these are, that players here have every feature, and where to change them', /about the main site, not about this preview/.test(await words(top)) && /has every feature already/.test(await words(top))
      && !/does not have the new version/.test(await words(top)) && await top.locator('a[href="https://cm0102.app/admin#early"]').count() === 1, await words(top));
    say('the preview: a feature newer than the main site\'s version is not said to be there (C366)', /The newest may not be there yet/.test(await words(a.locator('[data-group="hidden"]'))) && !/only admins see these/.test(await words(a.locator('[data-group="hidden"]'))));
    say('the preview: nothing to change a day with', await a.locator('[data-early-row^="f:"] button, [data-early-row^="f:"] input').count() === 0);
    await shot('preview', true);
    // Before the main site has a version with releases: no record in the store, only the older file.
    const files = new Map([['early/features.json', { body: Buffer.from(JSON.stringify({ shortlist: addDays(T, 5), 'game-colours': addDays(T, -5) })), etag: '0' }]]), wrote = [];
    const mem = { getWithEtag: async (k) => files.get(k) ?? null, put: async (k, body, { ifMatch, ifAbsent } = {}) => { if (ifAbsent ? files.has(k) : ifMatch && files.get(k)?.etag !== ifMatch) return null; wrote.push(k); files.set(k, { body, etag: String(wrote.length) }); return String(wrote.length); } };
    await asPreview(mem);
    const before = await groups();
    say('the preview, before the main site has the new version: every new feature is not released, each marked as not there yet', before.hidden.length === NEW.length && await a.locator('[data-early-row^="f:"]', { hasText: 'not on the main site yet' }).count() === NEW.length, before.hidden.length);
    say('and what the site has is where it is there', before.legends.includes('f:shortlist') && before.open.includes('f:game-colours') && !(await odd()).length, await odd());
    say('and the box says so', new RegExp(`does not have the new version yet. The ${NEW.length} features`).test(await words(top)), await words(top));
    say('the preview: it fits the width', await fits());
    await shot('preview-before', true);
    // Days are planned there, for what the main site does not have; the rest has no controls, and nothing is "now".
    const plans = async () => JSON.parse(files.get('early/release.json')?.body.toString() ?? '{}').planned ?? {}, saved = () => a.waitForFunction(() => /^(Saved|Not)/.test(document.getElementById('early-said').textContent));
    say('plans: controls on every new feature, and on no other', await a.locator('[data-early-row^="f:"]:has([data-day="legends"])').count() === NEW.length && await a.locator('[data-group="legends"] input, [data-group="legends"] button, [data-group="open"] input, [data-group="open"] button').count() === 0);
    say('plans: the box says what a plan does, and where the others are changed', /a plan does nothing until the new version is on the main site/.test(await words(top)) && /comes out together with the new version/.test(await words(top)) && /has already are changed on the main site's admin page/.test(await words(top)), await words(top));
    await row(ONE).locator('[data-day="legends"]').fill(addDays(T, 2));
    await row(ONE).locator('[data-day="legends"]').blur();
    say('plans: everyone\'s day is filled in 14 days later', await row(ONE).locator('[data-day="everyone"]').inputValue() === addDays(T, 16));
    await press(row(ONE).locator('[data-save]'));
    await saved();
    say('plans: one saved, and said when it counts', (await plans())[ONE]?.legends === addDays(T, 2) && /once the new version is there/.test(await said()) && /planned for/.test(await words(row(ONE))), await said());
    for (const key of [TWO, THREE]) await press(row(key).locator('label.pick'));
    say('plans: a wave, with no day filled in and no "now" anywhere', await a.locator('#early-wave [data-wave="legends"]').inputValue() === '' && await a.locator('[data-release]:visible, [data-early-row^="f:"] [data-open]:visible, [data-wave="now"]:visible').count() === 0);
    await press(a.locator('#early-wave [data-wave="save"]'));
    say('plans: a wave with no day is not sent', /Choose the day for Club Legends\./.test(await said()) && !(await plans())[TWO], await said());
    await a.locator('#early-wave [data-wave="legends"]').fill(addDays(T, 9));
    await a.locator('#early-wave [data-wave="legends"]').blur();
    await shot('preview-wave');
    await press(a.locator('#early-wave [data-wave="save"]'));
    await a.waitForFunction(() => /^Saved/.test(document.getElementById('early-said').textContent));
    say('plans: the wave has its days', [TWO, THREE].every((k) => row(k)) && JSON.stringify([(await plans())[TWO], (await plans())[THREE]]) === JSON.stringify(Array(2).fill({ legends: addDays(T, 9), everyone: addDays(T, 23) })), await plans());
    say('plans: how many have a day is said above the list', /3 of them planned/.test(await words(a.locator('#early-plan'))), await words(a.locator('#early-plan')));
    say('plans: what comes when has them', (await words(a.locator('#early-plan'))).includes(`Club Legends get: ${nameOf(ONE)}`), await words(a.locator('#early-plan')));
    // An option that would be everyone's before Game options, which the main site has: a warning, and no way to move that one from here.
    const option = NEW.find((f) => f.where === 'patches').key;
    await row(option).locator('[data-day="legends"]').fill(T);
    await row(option).locator('[data-day="legends"]').blur();
    await row(option).locator('[data-day="everyone"]').fill(addDays(T, 1));
    await row(option).locator('[data-day="everyone"]').blur();
    await press(row(option).locator('[data-save]'));
    await talk.waitFor();
    say('plans: half a feature is said, and what the main site has is not changed from here', /Half a feature/.test(await words(talk)) && /are changed on the main site's admin page/.test(await words(talk)) && await talk.locator('button').count() === 2, await words(talk));
    await press(talk.locator('button', { hasText: 'Go on without' }));
    await a.waitForFunction((k) => /comes to Club Legends with the new version/.test(document.querySelector(`[data-early-row="f:${k}"]`).textContent), option);
    say('plans: a day that is here: it comes with the new version, and is said so above', (await words(a.locator('#early-plan'))).includes('With the new version, to Club Legends:') && /comes to Club Legends with the new version/.test(await words(row(option))), await words(row(option)));
    await row(option).locator('[data-day="everyone"]').fill(T);
    await row(option).locator('[data-day="everyone"]').blur();
    await press(row(option).locator('[data-save]'));
    await talk.waitFor();
    await press(talk.locator('button', { hasText: 'Go on without' }));
    say('plans: both days are here: to everyone at once, in the row and above (C367)', await a.waitForFunction((k) => /comes to everyone with the new version/.test(document.querySelector(`[data-early-row="f:${k}"]`).textContent), option).then(() => true, () => false)
      && (await words(a.locator('#early-plan'))).includes('Club Legends do not have this first.') && /opens to all players at once, and Club Legends do not have it first/.test(await words(top)), await words(row(option)));
    await press(row(TWO).locator('[data-back]'));
    await a.waitForFunction((k) => !/planned for/.test(document.querySelector(`[data-early-row="f:${k}"]`).textContent), TWO);
    say('plans: cleared, with no question, for nobody loses it', (await plans())[TWO].legends === null && !await talk.count());
    say('plans: the live site\'s file was never written', wrote.every((k) => k === 'early/release.json'), wrote);
    if (phone) { const small = await a.locator('#view-early button:visible, #view-early label.pick:visible, #view-early input[type="date"]:visible').evaluateAll((l) => l.filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.outerHTML.slice(0, 80))); say('plans: large enough for a finger', !small.length, small.slice(0, 3)); }
    say('plans: it fits the width', await fits());
    await shot('preview-plans', true);
    const main = createEarly({ s3: mem, features: FEATURES }), out = NEW.filter((f) => ![option].includes(f.key)).map((f) => f.key);
    say('the new version starts on the main site: the plan is its record', JSON.stringify((await main.hidden()).sort()) === JSON.stringify(out.sort()) && (await main.plan()).find((f) => f.key === ONE).legends === addDays(T, 2));
    await press(a.locator('#refresh'));
    say('and the preview\'s page has no controls any more', await a.waitForFunction(() => !document.querySelector('[data-early-row^="f:"] input')).then(() => true, () => false) && !/not on the main site yet/.test(await words(a.locator('#view-early'))));
    say('no error on the page', !errors.length, errors.join(' | '));
  } catch (e) { say('ran to its end', false, e.message.split('\n').slice(0, 5).join(' | ')); await shot('stopped'); } finally { await ctx.close(); await site.close(); }
}
try {
  await Promise.all([run('a laptop', { width: 1280, height: 800 }, false), run('a phone upright', { width: 375, height: 667 }, true), run('a phone on its side', { width: 844, height: 390 }, true)]);
} finally { await browser.close(); }
console.log(ok ? 'adminearly check: all ok' : 'adminearly check: FAILED');
process.exit(ok ? 0 : 1);
