// What the page stops doing while the game waits and nothing happens (web/ui.js; docs/research/idle-memory-growth.md):
// the busy sign's heartbeat (mountBusy) and the sound's events (restingSound). Both come back at the first thing that
// happens, and the sound loses no sample.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mountBusy, restingSound, BUSY_REST_MS } from '../ui.js';

function fakeTimers() {
  const c = { t: 0, made: 0, cleared: 0, fn: null, every: null,
    set(f, ms) { c.made++; c.fn = f; c.every = ms; return c.made; },
    clear() { c.cleared++; c.fn = null; },
    run(ms) { for (const end = c.t + ms; c.t < end;) { c.t += c.every ?? 1; c.fn?.(); } } };
  return c;
}
function fakeSign() {
  const anim = { currentTime: 5, state: 'running', resets: 0, pause() { anim.state = 'paused'; }, play() { anim.state = 'running'; } };
  let time = 5;
  Object.defineProperty(anim, 'currentTime', { get: () => time, set: (v) => { time = v; anim.resets++; } });
  const classes = new Set();
  return { anim, classes, el: { animate: () => anim, classList: { add: (k) => classes.add(k), remove: (k) => classes.delete(k) } } };
}

test('the busy sign: a heartbeat four times a second, for ever, where it may not rest', () => {
  const c = fakeTimers(), s = fakeSign();
  const busy = mountBusy(s.el, { now: () => c.t, set: c.set, clear: c.clear, listen() {} });
  assert.equal(c.every, 250);
  c.run(60000);
  assert.equal(busy.resting(), false);
  assert.ok(s.anim.resets >= 240, 'set back at each beat');
  assert.equal(s.anim.state, 'running');
});

test('the busy sign rests after ten seconds of nothing, and goes again at input or at the engine\'s work', () => {
  const c = fakeTimers(), s = fakeSign(), heard = {};
  const busy = mountBusy(s.el, { now: () => c.t, set: c.set, clear: c.clear, listen: (type, f) => { heard[type] = f; } });
  busy.mayRest();
  c.run(BUSY_REST_MS - 500);
  assert.equal(busy.resting(), false, 'not before its time');
  busy.note();                                        // the engine worked
  c.run(BUSY_REST_MS - 500);
  assert.equal(busy.resting(), false, 'the time counts from the last thing that happened');
  c.run(1000);
  assert.equal(busy.resting(), true);
  assert.equal(s.anim.state, 'paused');
  assert.equal(s.anim.currentTime, 0, 'paused at its start: not shown');
  assert.ok(s.classes.has('rest'), 'the spinner stops too');
  assert.equal(c.fn, null, 'no timer while it rests');
  const resets = s.anim.resets;
  c.t += 600000;
  assert.equal(s.anim.resets, resets, 'nothing is done while it rests');
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) assert.equal(typeof heard[type], 'function', type);
  heard.pointerdown();                                // the player clicks: the work that follows finds the sign going
  assert.equal(busy.resting(), false);
  assert.equal(s.anim.state, 'running');
  assert.equal(s.anim.currentTime, 0);
  assert.ok(!s.classes.has('rest'));
  assert.equal(c.every, 250);
  c.run(BUSY_REST_MS + 500);
  assert.equal(busy.resting(), true, 'and rests again');
  busy.note(c.t);
  assert.equal(busy.resting(), false, 'the engine\'s work sets it going as well');
});

// A ScriptProcessorNode as SDL uses it: the test sends its events by hand. SDL's handler writes the next block of the
// "game": zeros while nothing sounds, else samples that count up, so a lost or doubled block shows.
function fakeSound({ frames = 4, restAfter = 40 } = {}) {
  const c = fakeTimers();
  let onaudioprocess = null;
  const proto = { get onaudioprocess() { return onaudioprocess; }, set onaudioprocess(f) { onaudioprocess = f; } };
  const node = Object.assign(Object.create(proto), { connected: [], connects: 0,
    connect(to) { node.connected.push(to); node.connects++; return to; }, disconnect() { node.connected = []; } });
  const g = { c, node, sounding: false, next: 1, asked: 0, heard: [], state: 'running', hidden: false };
  g.rest = restingSound(node, { frames, channels: 2, rate: 1000, restAfter, state: () => g.state, hidden: () => g.hidden, now: () => c.t, set: c.set, clear: c.clear,
    watch: (f) => { g.changed = f; } });
  g.hide = (yes) => { g.hidden = yes; g.changed?.(); };   // the tab goes behind another, or comes back
  node.onaudioprocess = (e) => {                      // SDL's handler
    g.asked++;
    for (let ch = 0; ch < 2; ch++) { const d = e.outputBuffer.getChannelData(ch); for (let i = 0; i < frames; i++) d[i] = g.sounding ? g.next + i : 0; }
    if (g.sounding) g.next += frames;
  };
  node.connect('speakers');
  // One event of the browser, if the node is on its output: what it leaves in the event's buffer is what is heard.
  g.event = () => {
    if (!node.connected.length) return false;
    const data = [new Float32Array(frames), new Float32Array(frames)];
    onaudioprocess({ outputBuffer: { numberOfChannels: 2, getChannelData: (ch) => data[ch] } });
    for (const v of data[0]) if (v) g.heard.push(v);
    assert.deepEqual([...data[1]], [...data[0]], 'both channels');
    return true;
  };
  return g;
}

test('the sound: after its time of silence the node is off its output, and the page asks SDL itself at the same rate', () => {
  const g = fakeSound();                              // a block is 4 ms; rest after 40 ms: 10 silent blocks
  for (let k = 0; k < 9; k++) assert.equal(g.event(), true);
  assert.equal(g.rest.resting(), false);
  g.event();
  assert.equal(g.rest.resting(), true);
  assert.deepEqual(g.node.connected, [], 'no events from here on');
  assert.equal(g.node.onaudioprocess !== null, true, 'SDL still reads its handler back');
  const before = g.asked;
  g.c.run(400);                                       // 100 blocks' time
  assert.ok(Math.abs(g.asked - before - 100) <= 1, `SDL asked ${g.asked - before} times in 100 blocks' time`);
  assert.equal(g.rest.resting(), true);
});

test('the sound: a sound after the silence is heard whole and in order, through the node again', () => {
  const g = fakeSound();
  for (let k = 0; k < 10; k++) g.event();
  g.c.run(100);
  g.sounding = true;
  g.c.run(4);                                         // the page's next ask finds the sound
  assert.equal(g.rest.resting(), false);
  assert.deepEqual(g.node.connected, ['speakers'], 'the node is back on its output');
  const asked = g.asked;
  g.c.run(100);
  assert.equal(g.asked, asked, 'the page asks no more: the kept block waits for the node\'s event');
  for (let k = 0; k < 6; k++) g.event();              // the kept block, then five that SDL is asked for
  g.sounding = false;
  for (let k = 0; k < 3; k++) g.event();
  assert.deepEqual(g.heard, Array.from({ length: 24 }, (_, i) => i + 1), 'six blocks of the sound, none lost, none twice');
  for (let k = 0; k < 10; k++) g.event();
  assert.equal(g.rest.resting(), true, 'silent again: it rests again');
});

test('the sound: while it sounds nothing changes, and a short silence does not take the node off', () => {
  const g = fakeSound();
  g.sounding = true;
  for (let k = 0; k < 50; k++) g.event();
  g.sounding = false;
  for (let k = 0; k < 9; k++) g.event();
  g.sounding = true;
  for (let k = 0; k < 50; k++) g.event();
  assert.equal(g.rest.resting(), false);
  assert.equal(g.node.connects, 1);
  assert.equal(g.heard.length, 400);
  assert.equal(g.c.made, 0, 'no timer of the page');
});

test('the sound: a context that does not run is not asked, and a held thread loses blocks as events did', () => {
  const g = fakeSound();
  for (let k = 0; k < 10; k++) g.event();
  g.state = 'suspended';
  const asked = g.asked;
  g.c.run(200);
  assert.equal(g.asked, asked, 'suspended: SDL is not asked, as no event came before');
  g.state = 'running';
  g.c.run(8);
  g.c.t += 5000;                                      // the thread held for five seconds
  const before = g.asked;
  g.c.run(4);
  assert.ok(g.asked - before <= 5, `after a held thread ${g.asked - before} blocks, not 1250`);
});

// Review C108. A hidden tab lacks focus, so the mixer writes zeros while its voices play, and the game waits for a
// sound to end (a commentary line). Chrome runs a hidden page's timers once a second, and after five minutes once a
// minute; the node's events are not timers and keep the audio's rate. So a hidden tab does not rest.
test('the sound: hidden for five minutes with timers once a minute, SDL is still asked for the blocks of that time', () => {
  const g = fakeSound();                              // a block is 4 ms
  for (let k = 0; k < 10; k++) g.event();
  assert.equal(g.rest.resting(), true);
  g.hide(true);
  const before = g.asked, blocks = 300000 / 4;
  for (let minute = 0; minute < 5; minute++) {
    for (let k = 0; k < 60000 / 4; k++) g.event();    // the browser's events, if the node is on its output
    g.c.t += 60000;
    g.c.fn?.();                                       // the page's timer, once a minute
  }
  assert.ok(g.asked - before >= 0.95 * blocks, `SDL asked for ${g.asked - before} of ${blocks} blocks`);
  assert.equal(g.rest.resting(), false, 'no rest while hidden');
  assert.deepEqual(g.node.connected, ['speakers']);
});

test('the sound: silence in a hidden tab starts no rest; back in view it rests after its time', () => {
  const g = fakeSound();
  g.hide(true);
  for (let k = 0; k < 500; k++) g.event();
  assert.equal(g.rest.resting(), false);
  assert.equal(g.asked, 500);
  g.hide(false);
  for (let k = 0; k < 9; k++) g.event();
  assert.equal(g.rest.resting(), false, 'the silence counts from the return');
  g.event();
  assert.equal(g.rest.resting(), true);
});

test('the sound: a rest that finds the tab hidden at its next ask ends, whatever became of the event', () => {
  const g = fakeSound();
  for (let k = 0; k < 10; k++) g.event();
  g.hidden = true;                                    // no visibilitychange reached the page
  g.c.run(4);
  assert.equal(g.rest.resting(), false);
});

test('the sound: SDL closing its device while the node rests', () => {
  const g = fakeSound();
  for (let k = 0; k < 10; k++) g.event();
  g.node.disconnect();
  assert.equal(g.rest.resting(), false);
  assert.equal(g.c.fn, null, 'the page\'s asking stops');
  assert.deepEqual(g.node.connected, []);
});
