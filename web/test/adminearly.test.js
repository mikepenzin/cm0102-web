// The admin page's releases (admin-early.js): what players lose with a change, half features, and what comes when.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, daysOf, halves, losing, reach, schedule, wrong } from '../admin-early.js';
import { FEATURES, needsOf } from '../features.js';

const TODAY = '2027-01-02';
const f = (key, legends = null, everyone = null, more = {}) => ({ key, name: key.toUpperCase(), legends, everyone, state: 'x', ...more });
const change = (o) => new Map(Object.entries(o));

test('the days as they are sent: a day gone by is today, no day for Club Legends is none for everyone, one day for a one-day feature', () => {
  assert.deepEqual(daysOf(f('a'), { legends: '2027-01-05', everyone: '2027-01-19' }, TODAY), { legends: '2027-01-05', everyone: '2027-01-19' });
  assert.deepEqual(daysOf(f('a'), { legends: '2026-12-01', everyone: '' }, TODAY), { legends: TODAY, everyone: null });
  assert.deepEqual(daysOf(f('a', '2026-12-01'), { legends: '2026-12-01', everyone: null }, TODAY), { legends: '2026-12-01', everyone: null });
  assert.deepEqual(daysOf(f('a'), { legends: '', everyone: '2027-01-19' }, TODAY), { legends: null, everyone: null });
  assert.deepEqual(daysOf(f('a', null, null, { only: 'everyone' }), { legends: TODAY }, TODAY), { legends: TODAY, everyone: TODAY });
  assert.deepEqual(daysOf(f('a', null, null, { only: 'legends' }), { legends: TODAY, everyone: '2027-01-19' }, TODAY), { legends: TODAY, everyone: null });
});
test('two days that cannot be: everyone before Club Legends, or without them', () => {
  assert.match(wrong(f('a'), { legends: '2027-01-05', everyone: '2027-01-04' }), /before Club Legends/);
  assert.match(wrong(f('a'), { legends: null, everyone: '2027-01-04' }), /Club Legends first/);
  assert.equal(wrong(f('a'), { legends: '2027-01-05', everyone: '2027-01-05' }), '');
  assert.equal(wrong(f('a'), { legends: '2027-01-05', everyone: null }), '');
});
test('what players lose: a feature taken back or put off, and one everyone had; a later day for one still early is no loss', () => {
  const list = [f('a', '2026-12-01', '2027-01-09'), f('b', '2026-12-01', '2026-12-20'), f('c')];
  const lost = (o) => { const l = losing(list, change(o), TODAY); return [l.legends.map((x) => x.key), l.everyone.map((x) => x.key)]; };
  assert.deepEqual(lost({ a: { legends: null, everyone: null }, b: { legends: '2027-01-08', everyone: '2027-01-22' } }), [['a', 'b'], []]);
  assert.deepEqual(lost({ b: { legends: '2026-12-01', everyone: null } }), [[], ['b']]);
  assert.deepEqual(lost({ a: { legends: '2026-12-01', everyone: null }, c: { legends: TODAY, everyone: null } }), [[], []]);
  assert.deepEqual(reach(f('x', null, null, { only: 'everyone' }), { legends: TODAY, everyone: TODAY }, TODAY), { legends: true, everyone: true });
});
test('half a feature: what it needs comes with it, in one step or several, and never before it is asked', () => {
  const list = [f('a'), f('b', null, null, { needs: ['a'] }), f('c', null, null, { needs: ['b'] }), f('d', '2026-12-01', '2027-01-20')];
  const days = { legends: '2027-01-05', everyone: '2027-01-19' };
  const h = halves(list, change({ c: days }));
  assert.deepEqual(h.list.map(({ f: x, need }) => `${x.key}>${need.key}`).sort(), ['b>a', 'c>b']);
  assert.deepEqual([...h.more], [['c', days], ['b', days], ['a', days]]);
  assert.equal(halves(list, change({ a: days, b: days, c: days })).list.length, 0);
  assert.equal(halves(list, change({ d: { legends: null, everyone: null } })).list.length, 0);
});
test('half a feature: open to everyone while what it needs is with Club Legends; taken back while another needs it', () => {
  const list = [f('a', '2026-12-01', '2027-01-20'), f('b', '2026-12-01', '2027-01-20', { needs: ['a'] })];
  const early = halves(list, change({ b: { legends: '2026-12-01', everyone: TODAY } }));
  assert.deepEqual(early.more.get('a'), { legends: '2026-12-01', everyone: TODAY });
  const back = halves(list, change({ a: { legends: null, everyone: null } }));
  assert.deepEqual(back.more.get('b'), { legends: null, everyone: null });
});
test('any one key of the site, released alone or taken back alone, comes out whole with "Change them together"', () => {
  const all = FEATURES.map((x) => f(x.key, null, null, { needs: needsOf(x), ...(x.everyone ? { only: 'everyone' } : x.legends ? { only: 'legends' } : {}) }));
  const out = all.map((x) => ({ ...x, legends: '2026-12-01', everyone: x.only === 'legends' ? null : '2026-12-20' }));
  for (const x of all) {
    const one = halves(all, change({ [x.key]: daysOf(x, { legends: TODAY, everyone: addDays(TODAY, 14) }, TODAY) }));
    assert.equal(halves(all, one.more).list.length, 0, `${x.key} released`);
    const back = halves(out, change({ [x.key]: { legends: null, everyone: null } }));
    assert.equal(halves(out, back.more).list.length, 0, `${x.key} taken back`);
  }
});
test('what comes when: day by day, and those with no day for everyone', () => {
  const s = schedule([f('a', '2027-01-05', '2027-01-19'), f('b', '2026-12-01', '2027-01-05'), f('c', '2026-12-01'), f('d'), f('e', '2027-01-05', null, { only: 'everyone' })], TODAY);
  assert.deepEqual(s.days.map((d) => [d.day, d.legends.map((x) => x.key).join(), d.everyone.map((x) => x.key).join()]), [['2027-01-05', 'a', 'b,e'], ['2027-01-19', '', 'a']]);
  assert.deepEqual(s.noDay.map((x) => x.key), ['c']);
});
test('a plan whose days have passed: with the new version, to Club Legends or to everyone at once (C367)', () => {
  const p = (key, legends, everyone, more) => f(key, legends, everyone, { away: true, ...more });
  const s = schedule([p('a', '2026-12-28', '2027-01-11'), p('b', '2026-12-20', TODAY), p('c', '2026-12-28'), p('d', '2027-01-05', '2027-01-19'), p('e', TODAY, TODAY, { only: 'everyone' }), p('g', TODAY, null, { only: 'legends' }), p('h'), f('i', '2026-12-01', '2026-12-20')], TODAY);
  assert.deepEqual([s.withLegends.map((x) => x.key), s.withEveryone.map((x) => x.key)], [['a', 'c', 'g'], ['b', 'e']]);
});
