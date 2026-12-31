// managerstatus.js: a restored network game that waits at Manager Status; play.js: Play on a network career says what it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { managersToTakeBack, hostHasManager, friendScreen } from '../managerstatus.js';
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

test('the host has a manager of their own once they took one', () => {
  const g = game();
  assert.equal(hostHasManager(g.memory), false);
  g.v.setUint32(0xb74c26, 0xc80000, true); assert.equal(hostHasManager(g.memory), true);
  assert.equal(hostHasManager(undefined), false); assert.equal(hostHasManager({ buffer: new ArrayBuffer(8) }), false);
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

// A friend's engine: its own screen stays the game list, and the host's screen is in the widgets (as read in the real game, 31 December 2026).
function friend() {
  const memory = { buffer: new ArrayBuffer(0xe00000) }, v = new DataView(memory.buffer), node = 0xb80000, display = 0xb90000;
  v.setUint32(0xb74c32, node, true); v.setUint32(node, 0x81f8d0, true); v.setUint32(0xb74c4c, display, true);
  const at = (i) => display + i * 396;
  return { memory, node, v, count: (n) => v.setInt16(display + 0x12e9a0, n, true), command: (i, c) => v.setUint32(at(i) + 0xba966, c, true),
    text: (i, s) => [...s, '\0'].forEach((c, k) => v.setUint8(at(i) + 0xba9de + k, c.charCodeAt(0))) };
}

test('a friend: the host shows Manager Status with a manager to take, then the password box', () => {
  const f = friend(), is = (was) => friendScreen(f.memory, was);
  f.count(28); f.text(9, 'Server IP Address : 10.66.66.1'); f.command(13, 0x7d5);
  assert.equal(is(''), '', 'every row Playing: nothing to take');
  f.command(17, 0x18);
  assert.equal(is(''), 'managers');
  f.count(12); f.text(9, ''); f.command(9, 0x22); f.command(10, 0x23);          // the rows behind the count stay in the memory
  assert.equal(is('managers'), 'password');
  assert.equal(is('password'), 'password');
  assert.equal(is(''), '', 'the same commands on another screen, Manager Status not seen before');
  f.count(30); assert.equal(is('password'), '', 'a longer screen is not the box');
});

test('a friend: another screen with the same command, the host itself, and no memory say nothing', () => {
  const f = friend(); f.count(28); f.command(17, 0x18);
  assert.equal(friendScreen(f.memory, ''), '', 'no server address: not Manager Status');
  f.text(9, 'Server IP Address : 10.66.66.1'); f.v.setUint32(f.node, 0x81ff10, true);
  assert.equal(friendScreen(f.memory, ''), '', 'the host');
  assert.equal(friendScreen(undefined, ''), ''); assert.equal(friendScreen({ buffer: new ArrayBuffer(8) }, ''), '');
});
