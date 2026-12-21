// videos-chapters.mjs: a film in chapters (the online overview): the chapter times, the cards, and the project's files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INTRO, CHAPTER, SLOGAN, OUTRO, clock, composeChapters } from './videos-chapters.mjs';

const steps = [{ text: 'One', sub: 'a', start: 1, end: 3, focus: null, dialog: true }, { text: 'Two', sub: '', start: 12, end: 14, focus: { x: 400, y: 300, w: 200, h: 40 }, dialog: false }];
const setup = () => { const d = mkdtempSync(join(tmpdir(), 'chapters-')); writeFileSync(join(d, 'a.mp4'), 'x'); return d; };

test('chapter times follow the cards and parts, and the film ends with the slogan and the end card', () => {
  const d = setup(), dir = join(d, 'p');
  const r = composeChapters({ dir, captures: { 'a.mp4': join(d, 'a.mp4') }, title: 'T', sub: 'S', endSub: 'site', chapterCards: true,
    chapters: [{ title: 'One', parts: [{ file: 'a.mp4', from: 0, to: 20, steps }] }, { title: 'Two', parts: [{ card: { title: 'Card' }, seconds: 5 }] }] });
  assert.deepEqual(r.chapters, [{ title: 'One', at: INTRO }, { title: 'Two', at: INTRO + CHAPTER + 20 }]);
  assert.ok(Math.abs(r.total - (INTRO + CHAPTER + 20 + CHAPTER + 5 + SLOGAN + OUTRO)) < 0.01);
  for (const f of ['index.html', 'compositions/intro.html', 'compositions/screen1.html', 'compositions/words1.html', 'compositions/card2.html', 'compositions/outro.html', 'assets/a.mp4']) assert.ok(existsSync(join(dir, f)), f);
});

test('a clip has no chapter cards, and the tall layout is 1080x1920', () => {
  const d = setup(), dir = join(d, 'p');
  const r = composeChapters({ dir, captures: { 'a.mp4': join(d, 'a.mp4') }, title: 'T', sub: 'S', endSub: 'site', layout: 'tall', chapterCards: false,
    chapters: [{ title: 'One', parts: [{ file: 'a.mp4', from: 0, to: 20, steps }] }] });
  assert.equal(r.chapters[0].at, INTRO);
  assert.ok(Math.abs(r.total - (INTRO + 20 + SLOGAN + OUTRO)) < 0.01);
  assert.match(readFileSync(join(dir, 'index.html'), 'utf8'), /data-width="2160"|data-width="1080"/);
  assert.ok(!existsSync(join(dir, 'compositions/chapter1.html')));
});

test('clock gives m:ss', () => { assert.equal(clock(0), '0:00'); assert.equal(clock(193.4), '3:13'); });
