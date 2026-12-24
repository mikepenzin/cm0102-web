// The game's options a player chose (gameoptions.js): the settings file's lines, and where they are kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOX_DEFAULTS, cleanOptions, createOptionStore, optionsOfText, storedOptions, withOptions } from '../gameoptions.js';

const memory = () => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
  const tab = new Map();
  globalThis.sessionStorage = { getItem: (k) => (tab.has(k) ? tab.get(k) : null), setItem: (k, v) => tab.set(k, String(v)), removeItem: (k) => tab.delete(k) };
  return m;
};

test('settings.txt: a kept option\'s line is set, a missing one added, the player\'s other lines and comments stay', () => {
  const file = '# my notes\ndisplay = classic\nschool_wonderkids = off\n# school comment\n';
  const out = withOptions(file, { school_wonderkids: 'on', uncapped_attributes: 'on', display: 'widescreen' });
  assert.equal(out, '# my notes\ndisplay = classic\nschool_wonderkids = on\n# school comment\nuncapped_attributes = on\n',
    'display stays with the device');
  assert.equal(withOptions('', { sound: 'off' }), 'sound = off\n');
  assert.equal(withOptions('a = 1', { sound: 'off' }), 'a = 1\nsound = off\n');
});

test('the file\'s own values of the kept options (what the game\'s box wrote)', () => {
  assert.deepEqual(optionsOfText('school_wonderkids = on\ndisplay = classic\n# sound = off\n  faster_days=off  # mine\n'),
    { school_wonderkids: 'on', faster_days: 'off' });
});

test('every option of Settings follows the player, but Display mode, Text size and Load every player (the device\'s)', async () => {
  const { readFileSync } = await import('node:fs');
  const { KEPT_OPTIONS } = await import('../gameoptions.js');
  const src = readFileSync(new URL('../settings.js', import.meta.url), 'utf8');
  const rows = [...src.matchAll(/^\s*\[\s*'([a-z0-9_]+)',\s*t\(/gm)].map((m) => m[1]);
  assert.ok(rows.includes('pause_minor_injury') && rows.includes('sound'), rows.join());
  assert.deepEqual(rows.filter((r) => !['display', 'text_size', 'load_all_players'].includes(r) && !KEPT_OPTIONS.includes(r)), []);
  assert.deepEqual(cleanOptions({ pause_minor_injury: 'every_knock' }), { pause_minor_injury: 'every_knock' });
});

test('only kept options with the engine\'s words', () => {
  assert.deepEqual(cleanOptions({ sound: 'on', display: 'classic', evil: 'x', faster_days: '<b>', squad_views: 7 }), { sound: 'on' });
  assert.deepEqual(cleanOptions(null), {});
});

test('signed out: kept in this browser', async () => {
  const m = memory();
  const store = createOptionStore({ me: () => ({ user: null }), save: async () => assert.fail('no account') });
  await store.keep({ school_wonderkids: 'on' });
  assert.deepEqual(store.current(), { school_wonderkids: 'on' });
  assert.deepEqual(JSON.parse(m.get('cm0102-game-options')), { school_wonderkids: 'on' });
});

// An account on the server as cloud.mjs keeps it: each write merges its changes. up(): whether the server answers.
const server = (start = {}) => {
  const acc = { user: { email: 'M@Example.com', options: { ...start } } }, sent = [];
  const box = { acc, sent, up: true };
  box.save = async (changes) => {
    sent.push(changes);
    await new Promise((r) => setTimeout(r, 5));
    if (!box.up) return false;
    acc.user.options = { ...acc.user.options, ...changes };
    return true;
  };
  return box;
};

test('signed in: only the changed options are sent; two quick changes both stay', async () => {
  memory();
  const srv = server({ sound: 'off' });
  const store = createOptionStore({ me: () => srv.acc, save: srv.save });
  await Promise.all([store.keep({ school_wonderkids: 'on' }), store.keep({ uncapped_attributes: 'on' })]);
  assert.ok(srv.sent.every((o) => !('sound' in o)), `only changes are sent, never the whole set: ${JSON.stringify(srv.sent)}`);
  assert.deepEqual(Object.assign({}, ...srv.sent), { school_wonderkids: 'on', uncapped_attributes: 'on' }, 'both changes went (together when the second came while the first waited)');
  assert.deepEqual(srv.acc.user.options, { sound: 'off', school_wonderkids: 'on', uncapped_attributes: 'on' });
  const before = srv.sent.length;
  await store.keep({ sound: 'off' });
  assert.equal(srv.sent.length, before, 'a value it has already: nothing sent');
});

test('signed in: a change the account did not take waits in this account\'s queue; a reload starts with it and sends it again', async () => {
  const m = memory();
  const srv = server({ sound: 'off' });
  srv.up = false;
  await createOptionStore({ me: () => srv.acc, save: srv.save }).keep({ school_wonderkids: 'on' });
  assert.deepEqual(srv.acc.user.options, { sound: 'off' }, 'not taken');
  // The reload: the account has options of its own, and the queue's change still counts.
  srv.up = true;
  const again = createOptionStore({ me: () => srv.acc, save: srv.save });
  assert.deepEqual(again.current(), { sound: 'off', school_wonderkids: 'on' }, 'the game starts with it');
  await again.flush();
  assert.deepEqual(srv.acc.user.options, { sound: 'off', school_wonderkids: 'on' }, 'sent again and taken');
  assert.equal([...m.keys()].filter((k) => k.startsWith('cm0102-game-options-pending') && m.get(k) !== '{}').length, 0, 'the queue is empty');
  // Another account in the same browser does not get it.
  srv.up = false;
  await again.keep({ faster_days: 'off' });
  const other = { user: { email: 'other@example.com', options: { sound: 'on' } } };
  assert.deepEqual(createOptionStore({ me: () => other, save: async () => true }).current(), { sound: 'on' }, 'the queue is this account\'s');
});

test('signed in, the account with none yet: the browser\'s choices go up with the first change', async () => {
  const m = memory();
  m.set('cm0102-game-options', JSON.stringify({ sound: 'off' }));
  const srv = server();
  const store = createOptionStore({ me: () => srv.acc, save: srv.save });
  assert.deepEqual(store.current(), { sound: 'off' });
  await store.keep({ school_wonderkids: 'on' });
  assert.deepEqual(srv.acc.user.options, { sound: 'off', school_wonderkids: 'on' });
});

test('every option of the game\'s own box is in Settings, but the ones a browser has no use for', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
  // The rows of the browser's build: what stands under #ifndef __EMSCRIPTEN__, or after the #else of an #ifdef, is the PC's.
  let on = [true];
  const c = read('../../src/recomp_rt/win/options_screen.c'), table = c.slice(c.indexOf('static const Row rows[] = {'));
  const rows = [];
  for (const line of table.slice(0, table.indexOf('\n};')).split('\n')) {
    if (/^#ifdef __EMSCRIPTEN__/.test(line)) on.push(true);
    else if (/^#ifndef __EMSCRIPTEN__/.test(line)) on.push(false);
    else if (/^#else/.test(line)) on.push(!on.pop());
    else if (/^#endif/.test(line)) on.pop();
    else if (on.every(Boolean)) { const m = /^\s*\{\w+, OPT_([A-Z0-9_]+),/.exec(line); if (m) rows.push(m[1].toLowerCase()); }
  }
  assert.ok(rows.length > 50 && rows.includes('goal_difference'), String(rows.length));
  const settings = read('../settings.js');
  assert.deepEqual(rows.filter((r) => !settings.includes(`['${r}',`)), ['remember_window', 'save_folder', 'online_play']);
});

test('the defaults of the options that were in the box alone are the engine\'s in the browser', async () => {
  const { readFileSync } = await import('node:fs');
  const c = readFileSync(new URL('../../src/recomp_rt/win/options.c', import.meta.url), 'utf8');
  for (const [name, value] of Object.entries(BOX_DEFAULTS)) {
    assert.equal(new RegExp(`"${name}", KIND_\\w+, "(\\w+)"`).exec(c)?.[1], value, name);      // the browser's line stands first
  }
});

const file = (o) => Object.entries({ ...BOX_DEFAULTS, ...o }).map(([k, v]) => `${k} = ${v}\n`).join('');
// A start as loader.js does it: the file after it.
const starts = async (store, text) => { await store.start(text); return optionsOfText(withOptions(text, store.current())); };

test('Goal difference, on in this browser before it was kept: it stays, and the account gets it (and no defaults)', async () => {
  memory();
  const srv = server({ sound: 'off' });
  const store = createOptionStore({ me: () => srv.acc, save: srv.save });
  assert.equal((await starts(store, file({ goal_difference: 'on' }))).goal_difference, 'on');
  assert.deepEqual(srv.acc.user.options, { sound: 'off', goal_difference: 'on' });
  // Signed out: the same, in the browser.
  const m = memory();
  const alone = createOptionStore({ me: () => ({ user: null }), save: async () => assert.fail('no account') });
  assert.equal((await starts(alone, file({ goal_difference: 'on' }))).goal_difference, 'on');
  assert.deepEqual(JSON.parse(m.get('cm0102-game-options')), { goal_difference: 'on' });
});

test('two devices: the one that starts first with only defaults turns nothing off for the other, and gets it', async () => {
  const srv = server({ sound: 'off' });
  memory();
  const phone = createOptionStore({ me: () => srv.acc, save: srv.save });
  await starts(phone, file({}));
  await phone.changed(file({}) + 'faster_days = on\n', file({}) + 'faster_days = off\n');   // another option changes: the whole file is looked at
  assert.deepEqual(srv.acc.user.options, { sound: 'off', faster_days: 'off' }, 'no default went up');
  memory();
  const laptop = createOptionStore({ me: () => srv.acc, save: srv.save });
  assert.equal((await starts(laptop, file({ goal_difference: 'on' }))).goal_difference, 'on');
  memory();
  const again = createOptionStore({ me: () => srv.acc, save: srv.save });
  assert.equal((await starts(again, file({}))).goal_difference, 'on', 'the phone has it at its next start');
  // Turned off on the phone: that is a choice, and the laptop follows.
  await again.changed(file({ goal_difference: 'on' }), file({}));
  assert.equal(srv.acc.user.options.goal_difference, 'off');
  assert.equal((await starts(laptop, file({ goal_difference: 'on' }))).goal_difference, 'off');
});

test('turned on while signed out, then signed in: an older value of the account does not turn it off', async () => {
  memory();
  const srv = server({ goal_difference: 'off', sound: 'off' });
  let me = { user: null };
  const store = createOptionStore({ me: () => me, save: srv.save });
  await store.changed(file({}) + 'sound = on\n', file({ goal_difference: 'on' }) + 'sound = on\n');
  me = srv.acc;
  assert.equal((await starts(store, file({ goal_difference: 'on' }))).goal_difference, 'on');
  assert.deepEqual(srv.acc.user.options, { goal_difference: 'on', sound: 'off' }, 'only what was changed, not the rest of the file');
  // Once: what the account gets later is not turned round by the same change.
  srv.acc.user.options.goal_difference = 'off';
  assert.equal((await starts(store, file({ goal_difference: 'on' }))).goal_difference, 'off');
});

test('the account record keeps an option this server does not know (the main site and the preview share the accounts)', () => {
  assert.deepEqual(storedOptions({ sound: 'on', an_option_of_tomorrow: 'three', 'Bad key': 'on', x: '<b>', y: 7 }), { sound: 'on', an_option_of_tomorrow: 'three' });
  assert.deepEqual(storedOptions(null), {});
});

test('an option that the main site\'s older server dropped from the account comes back from this browser\'s file', async () => {
  memory();
  const srv = server({ sound: 'off' });                          // goal_difference was here until a write of the main site
  const store = createOptionStore({ me: () => srv.acc, save: srv.save });
  await starts(store, file({ goal_difference: 'on' }));
  assert.equal(srv.acc.user.options.goal_difference, 'on');
});
