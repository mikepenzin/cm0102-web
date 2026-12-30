// What is typed in a form of Squad Hub is in the saved file, whatever is pressed next (web/README.md, "What tabs with a list
// and a form share"): for the forms of a club, of the staff and of a player (of a saved game and of a data set), in each of their
// tabs, a value typed into each kind of box, and at once, without leaving the box, each kind of other control pressed: a tick, a
// choice, another number, amount, date or name, another tab of the form, another row, Undo changes, another tab of Squad Hub,
// Save, Close. And Create club's details and squad size, with its own ways on (its steps, Apply the details). By click (a laptop), by tap (a phone), and with the focus staying in the box (as a screen reader presses). What is
// compared is the file: each of its tables is what savedit.js or dataset.js makes of the same two changes, and nothing else.
// Needs Playwright and web/app/dist-check: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/typed-check.mjs [part of a form's name]
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SaveGame, clubInfo, managerAttributes, managerName, writeClub, writeManagerAttributes, writeManagerName } from '../savedit.js';
import { DATA_SET_FILES, DataSet } from '../dataset.js';
import { seen, toGame } from './app-site.mjs';
import { startDemoSite } from './demo-site.mjs';
import { fakeDataSet, fakeSaveGame, withPlayerManager } from './fakes.mjs';
import { clubData, clubExe } from './ownclub-fake.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const site = await startDemoSite({ appDir: join(dirname(fileURLToPath(import.meta.url)), '../app/dist-check') });
const browser = await chromium.launch(), only = process.argv[2] ?? '';
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const ME = { auth: true, early: { hidden: [], legend: false, features: {} }, user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'squad', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } };

const P = (first, second, ca) => ({ first, second, ca, pa: 190, gk: 1, born: [1978, 1, 28], club: 0, fill: 10 });
const HIM = 0, LENT = 1, COACH = 2, BOSS = 4;                 // rows: a player, one on loan, a player/manager, a human manager
const SAVE = await withPlayerManager(await fakeSaveGame([P('Gianluigi', 'Buffon', 150), P('Alessandro', 'Del Piero', 160), P('Pavel', 'Nedved', 140)],
  { prefs: true, contracts: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }], finance: { balance: 59516431, wageBill: 889495, topWage: 65497 } }), COACH);
const SET = Object.fromEntries(Object.entries(fakeDataSet()).filter(([f]) => DATA_SET_FILES.includes(f)));

// ---- The fields of each form, one or two of each kind in each tab ----

// A field: its kind, its box, the two values it goes between ([what is typed or chosen, what the file then holds]), and how the
// value stands in what the library reads of a player, a member of staff or a club (get, set).
const at = (path) => { const keys = path.split('.'); return { get: (m) => keys.reduce((o, k) => o[k], m), set: (m, v) => { const last = keys.at(-1); keys.slice(0, -1).reduce((o, k) => o[k], m)[last] = v; } }; };
const cf = (key) => `#editor-form [data-cf="${key}"]`, day = (y, m, d) => [`${m}${d}${y}`, { year: Number(y), month: Number(m), day: Number(d) }];
const number = (key, path, a, b) => ({ kind: 'number', name: key, sel: cf(key), values: [[String(a), a], [String(b), b]], ...at(path) });
const money = (key, path) => ({ kind: 'money', name: key, sel: cf(key), values: [['1234567', 1234567], ['7654321', 7654321]], ...at(path) });
const text = (key, path, a, b) => ({ kind: 'text', name: key, sel: cf(key), values: [[a, a], [b, b]], ...at(path) });
const date = (key, path) => ({ kind: 'date', name: key, sel: cf(key), values: [day('2005', '06', '30'), day('2006', '05', '31')], ...at(path) });
const born = { ...date('born', 'born'), values: [day('1981', '06', '30'), day('1982', '05', '31')] };
const names = (key, path, a, b) => ({ kind: 'names', name: key, sel: `#editor-form [data-pick="${key}"]`, values: [a, b], ...at(path) });
const tick = (key, path) => ({ kind: 'tick', name: key, sel: cf(key), values: [[true, true], [false, false]], ...at(path) });
const choice = (key, path, a, b, sel = cf(key)) => ({ kind: 'choice', name: key, sel, values: [[String(a), a], [String(b), b]], ...at(path) });
const NOBODY = ['', -1], ITALY = ['Italy (Italy)', 1], JUVENTUS = ['Juventus (Italy)', 0], NEDVED = ['Pavel Nedved (Juventus)', 2];

const contract = (m) => [money('wage', `${m}contract.wage`), money('goalBonus', `${m}contract.goalBonus`), number('number', `${m}contract.number`, 9, 10), date('end', `${m}contract.end`), date('start', `${m}contract.start`),
  tick('listed', `${m}contract.listed`), tick('relegation', `${m}contract.relegation`), choice('status', `${m}contract.status`, 3, 5)];
const details = (m) => [number('caps', `${m}caps`, 44, 55), number('goals', `${m}goals`, 12, 13), choice('nation', `${m}nation`, 1, 0), choice('nation2', `${m}nation2`, 1, -1)];
const character = (m, preferences = true) => [number('Ambition', `${m}personality.Ambition`, 18, 19), number('Loyalty', `${m}personality.Loyalty`, 7, 8),
  ...(preferences ? [names('favClubs:1', `${m}prefs.favClubs.1`, ITALY, NOBODY), names('dislikedStaff:0', `${m}prefs.dislikedStaff.0`, NEDVED, NOBODY)] : [])];

const more = { read: (m, row) => m.readMore(row), write: (m, row, x) => { m.writeMore(row, x); } };
const player = { read: (m, row) => m.read(row), write: (m, row, x) => { m.write(row, x); } };
const staff = {
  read: (m, row) => { const a = managerAttributes(m, row); return { ...a, values: Object.fromEntries(a.attrs.map((x) => [x.name, x.value])), kept: Object.fromEntries(a.hidden.map((x) => [x.name, x.value])), name: managerName(m, row) }; },
  write: (m, row, x) => {
    const was = staff.read(m, row), { ca, pa, values, homeRep, currentRep, worldRep, formation } = x;
    if (x.name && (x.name.first !== was.name.first || x.name.second !== was.name.second)) { writeManagerName(m, row, x.name); return; }
    writeManagerAttributes(m, row, { ca, pa, values, homeRep, currentRep, worldRep, formation, hidden: Object.fromEntries(Object.entries(x.kept).filter(([k, v]) => v !== was.kept[k])) });
  },
};
const club = {
  read: (m, id) => clubInfo(m, id),
  write: (m, id, x) => { const was = clubInfo(m, id); writeClub(m, id, Object.fromEntries(Object.entries({ ...x, ...(x.stadium ? { capacity: x.stadium.capacity, roof: x.stadium.roof } : {}) }).filter(([k, v]) => k !== 'stadium' && JSON.stringify(v) !== JSON.stringify(was[k] ?? was.stadium?.[k])))); },
};

// open: what is pressed for the form from the tab; other: another row of its list.
const row = (list, attr, n) => `${list} [data-${attr}="${n}"]`;
const FORMS = [
  { name: 'a player', pane: 'players', row: HIM, open: row('#editor-results', 'row', HIM), other: row('#editor-results', 'row', COACH), undo: true, tabs: [
    ['details', player, [born, number('ca', 'ca', 151, 152), number('pa', 'pa', 180, 181), money('value', 'more.value'), ...details('more.'), number('k:percent', 'more.condition.percent', 70, 80), tick('clubReserve', 'more.clubReserve')]],
    ['attributes', player, [number('pos3', 'positions.3', 11, 12), number('homeRep', 'more.homeRep', 5001, 5002), number('morale', 'more.morale', 12, 13), number('Pace', 'attrs.Pace', 12, 13)]],
    ['personality', player, character('more.')],
    ['contract', player, contract('more.')]] },
  { name: 'a player on loan', pane: 'players', row: LENT, open: row('#editor-results', 'row', LENT), other: row('#editor-results', 'row', HIM), undo: true, tabs: [
    ['loan', player, [money('l:wage', 'more.loan.wage'), date('l:start', 'more.loan.start'), date('l:end', 'more.loan.end'), tick('l:cup', 'more.loan.cup'), choice('l:status', 'more.loan.status', 3, 5)]]] },
  { name: 'a player/manager', pane: 'managers', job: '12', row: COACH, open: row('#managers-results', 'mgr', COACH), tabs: [
    ['attributes', staff, [number('ca', 'ca', 151, 152), number('homeRep', 'homeRep', 5001, 5002), number('Motivating', 'values.Motivating', 12, 13), number('Patience', 'kept.Patience', 12, 13), choice('formation', 'formation', 3, 5)]],
    ['details', more, [...details(''), money('value', 'value'), tick('clubReserve', 'clubReserve')]],
    ['personality', more, character('')],
    ['contract', more, contract('')]] },
  { name: 'a human manager', pane: 'managers', row: BOSS, open: row('#managers-results', 'mgr', BOSS), tabs: [
    ['attributes', staff, [text('first', 'name.first', 'Nico', 'Klaus'), text('second', 'name.second', 'Demo', 'Tester'), number('pa', 'pa', 151, 152), number('Determination', 'values.Determination', 12, 13), choice('formation', 'formation', 3, 5)]],
    ['details', more, details('')],
    ['personality', more, character('', false)]] },
  { name: 'a club', pane: 'clubs', search: ['#clubs-search', 't'], row: 0, open: row('#clubs-results', 'club', 0), other: row('#clubs-results', 'club', 1), tabs: [
    [null, club, [money('balance', 'balance'), number('reputation', 'reputation', 5001, 5002), number('capacity', 'stadium.capacity', 50001, 50002), number('attendance', 'attendance', 30001, 30002),
      names('rivals:0', 'rivals.0', ITALY, NOBODY), names('disliked:0', 'disliked.0', NEDVED, NOBODY), tick('plc', 'plc'), tick('roof', 'stadium.roof'), choice('matchDay', 'matchDay', 3, 5), choice('awayBack', 'kit.awayBack', 0, 1, '#editor-form [data-kit="awayBack"]')]]] },
  { name: 'a player of a data set', set: true, pane: 'players', row: 1, open: row('#editor-results', 'row', 1), other: row('#editor-results', 'row', 0), undo: true, tabs: [
    [null, player, [text('first', 'first', 'Nico', 'Marco'), text('common', 'common', 'Gigi', ''), text('club', 'club', '', ''), date('contractEnd', 'contractEnd'), born, number('ca', 'ca', 151, 152), number('pos3', 'positions.3', 11, 12),
      number('Pace', 'attrs.Pace', 12, 13), choice('nation', 'nation', 1, 0), choice('nation2', 'nation2', 1, 0)]]] },
];
FORMS.at(-1).tabs[0][2].find((f) => f.name === 'club').values = [['', -1], JUVENTUS];

// ---- The page ----

const b64 = (b) => Buffer.from(b).toString('base64');
const put = (p, files) => p.evaluate((all) => { const { FS } = window.Module; for (const [f, s] of all) { const d = f.slice(0, f.lastIndexOf('/')); for (const x of ['/user/Databases', d]) try { FS.mkdir(x); } catch { /* it is there */ } FS.writeFile(f, Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); } },
  files.map(([f, b]) => [f, b64(b)]));
const take = async (p, f) => new Uint8Array(Buffer.from(await p.evaluate((name) => { const b = window.Module.FS.readFile(name); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, f), 'base64'));

const WAYS = { click: { device: { viewport: { width: 1280, height: 900 } }, press: (l) => l.click() }, tap: { device: devices['iPhone 13'], press: (l) => l.tap() }, 'the focus staying': { device: { viewport: { width: 1280, height: 900 } }, press: (l) => l.evaluate((el) => el.click()) } };

async function run(form, way) {
  const { device: { defaultBrowserType, ...device }, press } = WAYS[way], phone = way === 'tap', stays = way === 'the focus staying', wrong = [];
  const ctx = await browser.newContext({ ...device, reducedMotion: 'reduce' }), p = await ctx.newPage();
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) }));
  await ctx.route('**/api/saves**', (r) => r.fulfill({ contentType: 'application/json', body: '{"saves":[],"used":0}' }));
  await ctx.addInitScript(seen);
  p.on('pageerror', (e) => wrong.push(`an error on the page: ${e.message}`));
  let leave = true;
  p.on('dialog', (d) => (leave ? d.accept() : d.dismiss()));
  await p.goto(site.BASE);
  await toGame(p);
  const go = (sel) => press(p.locator(sel).first()), settled = () => p.waitForTimeout(120);
  // What the file must hold: the library's own model, changed as the player changes the page's. Once a save is written, the
  // file's tables are compared with it (a data set is read again from its files, as the page does).
  const dir = '/user/Databases/Mine', path = '/user/Turin.sav', files = { ...SET };
  // A DataSet changes the bytes it is given.
  const copies = () => Object.fromEntries(Object.entries(files).map(([f, b]) => [f, b.slice()]));
  let want = form.set ? new DataSet(copies()) : new SaveGame(SAVE.slice());
  await put(p, form.set ? Object.entries(SET).map(([f, b]) => [`${dir}/${f}`, b]) : [[path, SAVE]]);

  const openForm = async (tab) => {
    if (form.search) await p.fill(...form.search);
    if (form.job !== undefined) await p.selectOption('#managers-job', form.job);
    await p.locator(form.open).first().click();
    await p.waitForSelector('#editor-form [data-cf]');
    if (tab) { await p.locator(`#editor-form [data-form-tab="${tab}"]`).click(); await p.waitForSelector(`#editor-form [data-form-tab="${tab}"][aria-selected="true"]`); }
    await settled();
  };
  const openFile = async () => {
    if (!await p.isVisible('#editor[open]')) await p.evaluate(() => document.getElementById('editor-open').click());
    await p.locator(form.set ? '#editor-home [data-open-set="Mine"]' : '#editor-home [data-open-save="Turin.sav"]').click();
    await p.waitForSelector('#editor-results .ed-row');
    if (form.pane !== 'players') await p.click(`#editor-tabs [data-pane="${form.pane}"]`);
  };
  const back = async () => { if (phone && await p.isVisible('#editor-form .ed-back')) await p.tap('#editor-form .ed-back'); };

  // The value a field goes to: the one of its two it does not have.
  const next = (kind, f) => { const has = JSON.stringify(f.get(kind.read(want, form.row))); return f.values.find(([, v]) => JSON.stringify(v) !== has); };
  const apply = (kind, f, [, v]) => { const x = structuredClone(kind.read(want, form.row)); f.set(x, v); kind.write(want, form.row, x); };
  // Gives a control its value: how a player presses it, or types in it, the box before it never left on its own.
  const typed = async (f, [t], byHand = false) => {
    const box = p.locator(f.sel), hand = (o) => (phone ? box.tap(o) : box.click(o)), reach = () => (stays && !byHand ? box.focus() : hand());
    if (f.kind === 'tick') { await (byHand ? hand() : press(box)); return; }
    if (f.kind === 'choice') { if (byHand || !stays) await hand(); await box.selectOption(t); return; }
    if (f.kind === 'date') {
      // Its first part, whichever side it is on: from there the digits lead through the date.
      if (stays && !byHand) await box.focus(); else await hand({ position: { x: 14, y: 12 } });
      for (const part of [t.slice(0, 2), t.slice(2, 4), t.slice(4)]) await p.keyboard.type(part);
      return;
    }
    await reach();
    if (f.kind === 'names' && t) {                           // some letters, then the whole name chosen from those offered
      await box.fill('');
      await p.keyboard.type(t.slice(0, 4));
      await p.waitForFunction((x) => [...document.querySelectorAll('#club-picks option')].some((o) => o.value === x), t);
      await box.fill(t);
      return;
    }
    await p.keyboard.press('ControlOrMeta+a');
    if (t) await p.keyboard.type(t); else await p.keyboard.press('Delete');
  };
  const compare = async (what) => {
    let not;
    if (form.set) {
      Object.assign(files, want.output());
      const has = Object.fromEntries(await Promise.all(Object.keys(files).map(async (f) => [f, await take(p, `${dir}/${f}`)])));
      not = Object.keys(files).filter((f) => !Buffer.from(has[f]).equals(Buffer.from(files[f])));
      if (not.length) { wrong.push(`${what}: ${difference(new DataSet(has), new DataSet(copies()))} (${not.join(', ')})`); Object.assign(files, has); }
      want = new DataSet(copies());
    } else {
      const has = new SaveGame(await take(p, path));
      not = want.file.members.map((m) => m.name).filter((n) => !Buffer.from(has.file.read(n)).equals(Buffer.from(want.file.read(n))));
      if (not.length) { wrong.push(`${what}: ${difference(has, want)} (${not.join(', ')})`); want = has; }
    }
    return not.length === 0;
  };
  // Which fields are not as they should be, of whom.
  const difference = (has, should) => {
    const out = [], walk = (a, b, k) => { if (a && b && typeof a === 'object') for (const x of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[x], b[x], `${k}.${x}`); else if (a !== b) out.push(`${k} ${a}, not ${b}`); };
    const all = form.set ? [player] : [player, staff, club];
    for (const kind of all) for (let r = 0; r < 6; r++) { let a, b; try { a = kind.read(has, r); b = kind.read(should, r); } catch { continue; } walk(a, b, String(r)); }
    return out.slice(0, 4).join('; ') || 'another table';
  };
  const save = async () => {
    await p.evaluate(() => { document.getElementById('editor-note').textContent = ''; });
    await (phone ? p.tap('#editor-save') : p.click('#editor-save'));
    await p.waitForFunction(() => /^Saved/.test(document.getElementById('editor-note').textContent) && document.getElementById('editor-save').hidden);
  };
  // The form, opened from the list again: Undo changes leads back to here.
  const anew = async (tab) => {
    await back();
    const here = `#editor-tabs [data-pane="${form.pane}"]`;
    if (await p.getAttribute(here, 'aria-selected') !== 'true') await p.click(here);
    if (form.other && !phone && await p.locator(form.other).isVisible()) { await p.click(form.other); await settled(); }
    await openForm(tab);
  };
  const check1 = (cond, what) => { if (!cond) wrong.push(what); };
  const shows = async (f) => { const box = p.locator(f.sel); if (f.kind === 'tick') return box.isChecked(); const v = await box.inputValue(); return f.kind === 'money' ? v.replace(/\D/g, '') : v; };

  let done = 0, step = 'the file opened';
  try {
  await openFile();
  for (const [tab, kind, fields] of form.tabs) {
    step = `${tab ?? 'the form'}, every field in one go`;
    await anew(tab);
    const boxes = fields.filter((f) => !['tick', 'choice'].includes(f.kind));
    // One after another in one go, none of them left on its own: then Save.
    for (const f of fields) { const v = next(kind, f); await typed(f, v); apply(kind, f, v); }
    await save();
    await compare(step);
    done += fields.length;
    for (const f of boxes) {
      for (const g of fields) {
        if (g === f) continue;
        step = `${f.name} typed, then ${g.name}`;
        await anew(tab);
        const v = next(kind, f), w = next(kind, g);
        await typed(f, v, true);
        await typed(g, w);
        apply(kind, f, v); apply(kind, g, w);
        await save();
        await compare(step);
        done++;
      }
      // What is on the page around the form. A change before it, in another field, so that Save and Undo changes are there to press.
      // KEPT: the file has both changes. UNDONE: neither, as when the form was opened. LEFT: the file is as it was.
      const around = [
        ['Save', KEPT, save],
        ...(form.tabs.length > 1 ? [['another tab of the form', KEPT, () => go(`#editor-form [data-form-tab]:not([data-form-tab="${tab}"])`)]] : []),
        ...(phone ? [['the way back', KEPT, () => go('#editor-form .ed-back')]] : form.other ? [['another row', KEPT, () => go(form.other)]] : []),
        ...(phone ? [] : [['another tab of Squad Hub', KEPT, () => go(`#editor-tabs [role="tab"]:not([data-pane="${form.pane}"]):visible`)]]),
        ['Enter', KEPT, () => p.keyboard.press('Enter')],
        ['Close, and not left', KEPT, async () => { leave = false; await go('#editor-close'); await settled(); leave = true; }],
        ...(form.undo ? [['Undo changes', UNDONE, () => go('#editor-reset')]] : []),
        ['Close', LEFT, () => go('#editor-close')],
      ];
      const other = fields.find((x) => x !== f && ['tick', 'choice'].includes(x.kind)) ?? fields.find((x) => x !== f);
      for (const [what, then, act] of around) {
        step = `${f.name} typed, then ${what}`;
        await anew(tab);
        const o = next(kind, other), v = next(kind, f), was = structuredClone(kind.read(want, form.row));
        await typed(other, o, true);
        if (!['tick', 'choice'].includes(other.kind)) await p.keyboard.press('Tab');
        await settled();
        await typed(f, v, true);
        await act();
        await settled();
        if (then === LEFT) { check1(!await p.isVisible('#editor[open]'), `${step}: Squad Hub is still open`); await openFile(); await compare(step); done++; continue; }
        apply(kind, other, o); apply(kind, f, v);
        if (then === UNDONE) {
          kind.write(want, form.row, was);
          check1(!await p.isVisible('#editor-reset'), `${step}: the button is still there`);
          for (const [x, y] of [[other, o], [f, v]]) if (await shows(x) === y[0] && y[0] !== '') wrong.push(`${step}: ${x.name} still shows ${y[0]}`);
          if (await p.isVisible('#editor-save')) wrong.push(`${step}: there is a change to save`);
          // Another change, saved: the undone ones are not in the file with it.
          const x = next(kind, other); await typed(other, x, true); if (!['tick', 'choice'].includes(other.kind)) await p.keyboard.press('Tab'); await settled(); apply(kind, other, x);
        }
        if (what !== 'Save') await save();
        await compare(step);
        done++;
      }
    }
  }
  } catch (e) { wrong.push(`${step}: ${e.message.split('\n').slice(0, 3).join(' ')}`); }
  await ctx.close();
  check(`${form.name}, by ${way}: what is typed is in the file, and nothing else (${done} pairs)`, wrong.length === 0, wrong.slice(0, 6).join(' | '));
}

// A new player of a data set: a value typed into each box, then at once Add this player: he has it, and Clear keeps nothing.
async function added(way) {
  const { device: { defaultBrowserType, ...device }, press } = WAYS[way], phone = way === 'tap', wrong = [];
  const ctx = await browser.newContext({ ...device, reducedMotion: 'reduce' }), p = await ctx.newPage();
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) }));
  await ctx.addInitScript(seen);
  p.on('dialog', (d) => d.accept());
  await p.goto(site.BASE);
  await toGame(p);
  await put(p, Object.entries(SET).map(([f, b]) => [`/user/Databases/Mine/${f}`, b]));
  await p.evaluate(() => document.getElementById('editor-open').click());
  await p.click('#editor-home [data-open-set="Mine"]');
  const last = [['first', 'Nico', (x) => x.first], ['second', 'Demo', (x) => x.second], ['club', 'Juventus (Italy)', (x) => (x.club === 0 ? 'Juventus (Italy)' : x.club)], ['ca', '151', (x) => String(x.ca)], ['Pace', '12', (x) => String(x.attrs.Pace)]];
  for (const [n, [key, value]] of last.entries()) {
    if (phone && await p.isVisible('#editor-form .ed-back')) await p.tap('#editor-form .ed-back');
    await p.click('#editor-add');
    await p.waitForSelector('#editor-apply');
    await p.click(cf(key));
    await p.keyboard.press('ControlOrMeta+a');
    await p.keyboard.type('77');
    await press(p.locator('#editor-reset'));
    await p.waitForTimeout(150);
    if (await p.inputValue(cf(key)) === '77') wrong.push(`${key}: Clear left it`);
    for (const [k, v] of [...last.filter(([k]) => k !== key), [key, value]]) { await p.click(cf(k)); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type(k === 'second' ? `${v}${n}` : v); }
    await press(p.locator('#editor-apply'));
    await p.waitForTimeout(200);
    if (!/^Added/.test(await p.textContent('#editor-note'))) wrong.push(`${key}: ${await p.textContent('#editor-note')}`);
  }
  await p.click('#editor-save');
  await p.waitForFunction(() => /^Saved/.test(document.getElementById('editor-note').textContent));
  const has = new DataSet(Object.fromEntries(await Promise.all(Object.keys(SET).map(async (f) => [f, await take(p, `/user/Databases/Mine/${f}`)])))), rows = has.players().map((x) => x.row).slice(-last.length);
  rows.forEach((r, n) => { const x = has.read(r); for (const [key, value, of] of last) if (of(x) !== (key === 'second' ? `${value}${n}` : value)) wrong.push(`the player whose ${last[n][0]} was typed last: ${key} ${of(x)}`); });
  await ctx.close();
  check(`a new player of a data set, by ${way}: each box typed in last, then Add this player: he has it; Clear keeps nothing`, wrong.length === 0, wrong.slice(0, 6).join(' | '));
}

// Create club: the size typed, then at once Next; then each detail typed and at once another one, a step of the line, the way back,
// Enter, another tab or Apply the details. Applied and saved, the club in the files has them all, and no other club changed.
async function ownClub(way) {
  const { device: { defaultBrowserType, ...device }, press } = WAYS[way], phone = way === 'tap', stays = way === 'the focus staying', wrong = [];
  const ctx = await browser.newContext({ ...device, reducedMotion: 'reduce' }), p = await ctx.newPage(), dir = '/user/Databases/Mine';
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) }));
  await ctx.addInitScript(seen);
  p.on('pageerror', (e) => wrong.push(`an error on the page: ${e.message}`));
  p.on('dialog', (d) => d.accept());
  const go = (sel) => press(p.locator(sel).first()), settled = () => p.waitForTimeout(100);
  const T = (key, a, b) => ({ key, kind: 'text', values: [[a, a], [b, b]] }), N = (key, a, b) => ({ key, kind: 'number', values: [[String(a), a], [String(b), b]] });
  const fields = [T('name', 'Harbour Rovers', 'Quay Town'), T('short', 'Harbour', 'Quay'), T('stadium', 'The Quay', 'The Pier'), N('capacity', 12345, 23456), N('reputation', 5001, 5002),
    { key: 'cash', kind: 'money', values: [['1234567', 1234567], ['7654321', 7654321]] }, { key: 'status', kind: 'choice', values: [['1', 1], ['3', 3]] }, { key: 'awayBack', kind: 'choice', kit: true, values: [['0', 0], ['1', 1]] }];
  const has = {}, next = (f) => f.values.find(([, v]) => v !== has[f.key]);
  const type = async (f, byHand) => {
    const v = next(f), box = p.locator(cf(f.key));
    if (f.kind === 'choice') { if (!stays) await (phone ? box.tap() : box.click()); await box.selectOption(v[0]); }
    else { if (stays && !byHand) await box.focus(); else await (phone ? box.tap() : box.click()); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type(v[0]); }
    has[f.key] = v[1];
  };
  const read = async () => Object.fromEntries(await Promise.all(DATA_SET_FILES.map(async (f) => [f, await take(p, `${dir}/${f}`)])));
  const save = async () => {
    await p.evaluate(() => { document.getElementById('editor-note').textContent = ''; });
    await go('#editor-save');
    await p.waitForFunction(() => /^Saved/.test(document.getElementById('editor-note').textContent) && document.getElementById('editor-save').hidden);
  };
  let done = 0, step = 'the club picked';
  try {
    await p.goto(site.BASE);
    await toGame(p);
    // The data set as it was first: its few names give out after some squads.
    const anew = async () => {
      if (await p.isVisible('#editor-home-button')) await p.click('#editor-home-button');
      await put(p, Object.entries(clubData('1')).filter(([f]) => DATA_SET_FILES.includes(f)).map(([f, b]) => [`${dir}/${f}`, b]));
      if (!await p.isVisible('#editor[open]')) await p.evaluate(() => document.getElementById('editor-open').click());
      await p.click('#editor-home [data-open-set="Mine"]');
      await p.waitForSelector('#editor-results .ed-row');
    };
    await put(p, [['/game/cm0102.exe', new Uint8Array(clubExe())]]);
    await anew();
    const id = new DataSet(await read()).clubs().find((c) => c.name === 'AC Milan').id;
    // The club picked, and its style; Save reads the data set again, and the tab begins anew.
    const toStyle = async () => {
      await p.click('#editor-tab-ownclub');
      await p.selectOption('#oc-nation', { label: 'Italy' });
      await p.selectOption('#oc-league', { label: 'Italian Serie B' });
      await p.click(`#editor-ownclub [data-oc-club="${id}"]`);
      await p.click('#oc-next');
      await p.waitForSelector(cf('size'));
    };
    const details = async () => { await p.waitForSelector(`${cf('name')}, [data-oc-step="details"]:visible`); if (!await p.isVisible(cf('name'))) await p.locator('[data-oc-step="details"]:visible').first().click(); await p.waitForSelector(cf('name')); };
    const make = async () => { await go('#oc-make'); await p.waitForSelector('.oc-squad-row', { state: 'attached' }); await settled(); };
    const size = async (n) => { await p.click(cf('size')); await p.keyboard.press('ControlOrMeta+a'); await p.keyboard.type(n); };
    // The club in the files has every detail as typed, and the other clubs are as they were.
    const of = (c) => ({ name: c.name, short: c.short, stadium: c.stadium?.name, capacity: c.stadium?.capacity, reputation: c.reputation, cash: c.cash, status: c.status, awayBack: c.kit.awayBack });
    const others = (ds) => JSON.stringify(ds.clubs().filter((c) => c.id !== id).map((c) => { const { stadium, ...x } = ds.club(c.id); return x; }));
    const was = others(new DataSet(await read()));
    const same = async (players) => {
      const ds = new DataSet(await read()), club = of(ds.club(id)), not = Object.keys(club).filter((k) => club[k] !== has[k]);
      if (not.length) wrong.push(`${step}: ${not.map((k) => `${k} ${club[k]}, not ${has[k]}`).join('; ')}`);
      if (others(ds) !== was) wrong.push(`${step}: another club changed`);
      if (ds.club(id).squad.length !== players) wrong.push(`${step}: ${ds.club(id).squad.length} players, not ${players}`);
    };
    const ways = [['Apply the details', () => {}], ['Enter', () => p.keyboard.press('Enter')], ...(phone ? [['the way back', async () => { await go('#editor-form [data-oc-back]'); await settled(); await details(); }]] : []),
      ['a step', async () => { await go('#editor-form [data-oc-step="club"]'); await settled(); await details(); }],
      ...(phone ? [] : [['another tab of Squad Hub', async () => { await go('#editor-tab-players'); await settled(); await p.click('#editor-tab-ownclub'); await details(); }]])];
    for (const f of fields.filter((x) => x.kind !== 'choice')) {
      await anew();
      for (const g of [...fields.filter((x) => x !== f), ...ways]) {
        step = 'the size typed, then a style';
        await toStyle();
        await size('17');
        await press(p.locator('[name="oc-style"][value="amateur"]'));
        await settled();
        if (await p.inputValue(cf('size')) !== '17' || !await p.isChecked('[name="oc-style"][value="amateur"]')) wrong.push(`${step}: ${await p.inputValue(cf('size'))}`);
        step = 'the size typed, then Next';
        await size('16');
        await go('#oc-next');
        await p.waitForSelector(cf('name'));
        for (const x of [...fields.filter((x) => x !== f), f]) await type(x, x === f);
        step = `${f.key} typed, then Make the squad`;
        await make();
        await details();
        for (const x of fields) if (await p.inputValue(cf(x.key)).then((v) => (x.kind === 'money' ? v.replace(/\D/g, '') : v)) !== String(has[x.key])) wrong.push(`${step}: ${x.key} shows ${await p.inputValue(cf(x.key))}`);
        step = `${f.key} typed, then ${g.key ?? g[0]}`;
        await type(f, true);
        if (g.key) await type(g); else await g[1]();
        await make();
        await save();
        await same(16);
        done++;
      }
    }
  } catch (e) { wrong.push(`${step}: ${e.message.split('\n').slice(0, 3).join(' ')}`); }
  await ctx.close();
  check(`Create club, by ${way}: what is typed is in the files, and nothing else (${done} pairs)`, wrong.length === 0, wrong.slice(0, 6).join(' | '));
}

const KEPT = 'kept', UNDONE = 'undone', LEFT = 'left';
const jobs = FORMS.filter((f) => f.name.includes(only)).flatMap((f) => Object.keys(WAYS).map((w) => () => run(f, w))).concat('a new player'.includes(only) ? Object.keys(WAYS).map((w) => () => added(w)) : [])
  .concat('Create club'.includes(only) ? Object.keys(WAYS).map((w) => () => ownClub(w)) : []);
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
await browser.close();
site.close?.();
console.log(`typed check: ${ok ? 'all ok' : 'FAILED'}`);
process.exit(ok ? 0 : 1);
