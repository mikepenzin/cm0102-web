// The first-visit tour's own logic (web/tour.js): where a card goes, and its steps. The tour on the page: tour-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOUR_STEPS, placeCard } from '../tour.js';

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
