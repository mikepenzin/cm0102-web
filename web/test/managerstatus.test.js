// managerstatus.js: a restored network game that waits at Manager Status; play.js: Play on a network career says what it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { managersToTakeBack } from '../managerstatus.js';
import { mountPlay } from '../play.js';

function game() {
  const memory = { buffer: new ArrayBuffer(0xe00000) }, v = new DataView(memory.buffer), node = 0xb80000, humans = 0xb80100, records = 0xb90000, staff = 0xc80000, count = 20;
  const u = (a, n) => v.setUint32(a, n, true);
  u(0xb74c32, node); u(node, 0x81ff10); u(0xb63c98, humans); u(humans, records); u(humans + 4, 16); u(0xae23bc, staff); u(0xae2364, count);
  return { memory, v, off: (n) => u(humans + 8, n), screen: (a) => u(node, a),
    manager: (i, { holiday = 0, password = '' } = {}) => { v.setUint8(staff + (count - 16 + i) * 0x6e + 0x5f, 1); u(records + i * 0xa6ef + 0x9a01, holiday); v.setUint8(records + i * 0xa6ef + 0x9a6a, password.charCodeAt(0) || 0); } };
}
const engine = { _rt_web_in_game: () => 1 };

test('the managers that keep Finish grey: Not Playing, and On Holiday with a password', () => {
  const g = game(); g.manager(15); g.manager(14); g.manager(13);
  const n = () => managersToTakeBack(engine, g.memory);
  assert.equal(n(), 0, 'all playing');
  g.off(2); assert.equal(n(), 2);
  g.manager(13, { holiday: 1, password: 'bb' }); assert.equal(n(), 3);
  g.off(0); assert.equal(n(), 1, 'only the one on holiday');
  g.manager(13, { holiday: 1 }); assert.equal(n(), 0, 'on holiday with no password: Finish is live');
});

test('Manager Status in a running game: a friend with a password who dropped holds nothing (C632)', () => {
  const g = game(); g.manager(15); g.manager(14, { holiday: 1, password: 'bb' });
  assert.equal(managersToTakeBack(engine, g.memory), 1, 'before Finish');
  g.v.setUint32(0xdd7118, 1, true); assert.equal(managersToTakeBack(engine, g.memory), 0, 'Finish was clicked: the game runs');
});

test('nothing to say on another screen, with no game, or without the memory', () => {
  const g = game(); g.off(3);
  assert.equal(managersToTakeBack(engine, g.memory), 3);
  assert.equal(managersToTakeBack({ _rt_web_in_game: () => 0 }, g.memory), 0);
  g.screen(0x81bab0); assert.equal(managersToTakeBack(engine, g.memory), 0);
  g.screen(0x81ff10); g.off(0x7fffffff); assert.equal(managersToTakeBack(engine, g.memory), 0, 'no object to believe');
  assert.equal(managersToTakeBack(engine), 0); assert.equal(managersToTakeBack(null, g.memory), 0); assert.equal(managersToTakeBack(engine, { buffer: new ArrayBuffer(8) }), 0);
});

test('Play on a network career asks first and says where Host again is; No opens nothing, Yes plays as before', () => {
  const played = [], asked = []; let inGame = 0, yes = false, restarts = 0;
  const M = { _rt_web_play() {}, _rt_web_in_game: () => inGame, ccall: (f, r, a, args) => { played.push(args[0]); return -1; } };
  const store = {}; globalThis.sessionStorage = { setItem: (k, x) => { store[k] = x; }, getItem: (k) => store[k] ?? null, removeItem: (k) => { delete store[k]; } };
  const p = mountPlay({ module: () => M, log() {}, toast() {}, restart: () => { restarts++; }, ask: (q) => { asked.push(q); return yes; },
    networkNote: (name) => (name === 'Cup (online).sav' ? 'It is a network game.' : '') });
  assert.equal(p.play('Mine.sav'), true); assert.deepEqual([asked.length, played], [0, ['Mine.sav']], 'a save of one player: no question');
  assert.equal(p.play('Cup (online).sav'), false); assert.equal(played.length, 1); assert.match(asked[0], /^It is a network game\. .*for you alone\?$/);
  yes = true; assert.equal(p.play('Cup (online).sav'), true); assert.equal(played[1], 'Cup (online).sav');
  inGame = 1; assert.equal(p.play('Cup (online).sav'), true); assert.equal(restarts, 1);
  assert.equal(asked.length, 3, 'one question, not two'); assert.match(asked[2], /^It is a network game\. .*game in play closes/);
  delete globalThis.sessionStorage;
});
