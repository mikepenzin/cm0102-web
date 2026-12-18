// The first-visit tour's own logic (web/tour.js): where a card goes, and its steps. The tour on the page: tour-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOUR_STEPS, placeCard, tourAccount } from '../tour.js';

test('a card goes below a button of a row, beside a button of a column, and stays on the screen', () => {
  const card = { w: 300, h: 160 };
  const row = placeCard({ left: 900, right: 940, top: 6, bottom: 44, width: 40, height: 38 }, card, 1280, 800);
  assert.equal(row.side, 'below');
  assert.equal(row.top, 54);
  assert.equal(row.left, 640, 'its right edge under the button\'s');
  const atLeftEdge = placeCard({ left: 4, right: 44, top: 6, bottom: 44, width: 40, height: 38 }, card, 390, 844);
  assert.equal(atLeftEdge.left, 8, 'kept inside the window');
  const column = placeCard({ left: 900, right: 942, top: 100, bottom: 136, width: 42, height: 36 }, card, 956, 440, { column: true });
  assert.equal(column.side, 'left');
  assert.ok(column.left + card.w <= 900, 'beside the column, not over it');
  const low = placeCard({ left: 900, right: 942, top: 400, bottom: 436, width: 42, height: 36 }, card, 956, 440, { column: true });
  assert.ok(low.top + card.h <= 440 - 8, 'a button near the bottom: the card stays on the screen');
});

test('the steps: the page\'s buttons, Help last; no Membership step (the owner\'s decision, 7 December 2026)', () => {
  assert.deepEqual(TOUR_STEPS.map((s) => s.target), ['saves-open', 'editor-open', 'online-open', 'kbd-open', 'right-click', 'fullscreen', 'help-open']);
});

test('the Online card names Open games only when this player can open it (it is early access for Club Legends first)', () => {
  const online = TOUR_STEPS.find((s) => s.target === 'online-open');
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const textFor = (me) => { tourAccount(() => me); return online.words().text; };
  const locked = textFor({ early: { legend: false, features: { 'online-open-games': day(5) } } });
  assert.ok(!locked.includes('Open games'), locked);
  assert.ok(locked.includes('Hosting a game is part of Membership'));
  assert.ok(textFor({ early: { legend: true, features: { 'online-open-games': day(5) } } }).includes('Open games'), 'a Club Legend');
  assert.ok(textFor({ early: { legend: false, features: { 'online-open-games': day(-1) } } }).includes('Open games'), 'once it is open to all');
  assert.ok(textFor({ early: { legend: false, features: {} } }).includes('Open games'), 'not early at all');
  tourAccount(() => null);
});
