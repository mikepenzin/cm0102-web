// The game's options a player chose (gameoptions.js): the settings file's lines, and where they are kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanOptions, createOptionStore, optionsOfText, withOptions } from '../gameoptions.js';

const memory = () => {
  const m = new Map();
  globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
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

test('signed in: kept in the account; its first choices start from the browser\'s; the account failing keeps them here', async () => {
  const m = memory();
  m.set('cm0102-game-options', JSON.stringify({ sound: 'off' }));
  const account = { user: { options: {} } }, sent = [];
  let up = true;
  const store = createOptionStore({ me: () => account, save: async (o) => { sent.push(o); if (up) account.user.options = o; return up; } });
  assert.deepEqual(store.current(), { sound: 'off' }, 'the account has none yet: the browser\'s');
  await store.keep({ school_wonderkids: 'on' });
  assert.deepEqual(sent.at(-1), { sound: 'off', school_wonderkids: 'on' });
  assert.deepEqual(store.current(), { sound: 'off', school_wonderkids: 'on' }, 'the account\'s now');
  await store.keep({ school_wonderkids: 'on' });
  assert.equal(sent.length, 1, 'nothing new: nothing sent');
  up = false;
  await store.keep({ faster_days: 'off' });
  assert.deepEqual(JSON.parse(m.get('cm0102-game-options')), { sound: 'off', faster_days: 'off' }, 'the server did not take it: kept here');
});
