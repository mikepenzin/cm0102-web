// playlog.mjs: how a Play of the page ended, read from the page's log (the lines play.js writes). The how-to films
// (make-videos.mjs) wait on it before they click or type in the game: a click and an Enter that came while the game
// was still typing the save's name once ended the typing at "Juventus-2" and ran the dialog's Ok on that, so the game
// said "File Doesn't Exist" (19 December 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playEnd } from './playlog.mjs';

const NAME = 'Juventus-2001-07-29.sav';
const going = `page: play ${NAME}: the game opens it from its start screen`;

test('a play on its way has not ended', () => {
  assert.equal(playEnd('', NAME), null);
  assert.equal(playEnd(`page: started\n${going}\nrecomp: play: ${NAME}: Restore Saved Game\n`, NAME), null);
  assert.equal(playEnd(`page: play ${NAME}: the game in play closes first\n`, NAME), null);
});

test('Ok pressed is the end of a play that opens', () => {
  assert.equal(playEnd(`${going}\npage: play ${NAME}: Ok pressed, the game loads it\n`, NAME), 'ok');
});

test('a play that did not open says why', () => {
  assert.equal(playEnd(`${going}\npage: play ${NAME}: Restore Saved Game was closed\n`, NAME), 'Restore Saved Game was closed');
  assert.equal(playEnd(`page: play ${NAME}: the game did not start, so it was not opened\n`, NAME), 'the game did not start, so it was not opened');
  assert.match(playEnd(`${going}\npage: play ${NAME}: the game's File entry did not take its name (too long for the box?). Download it\n`, NAME), /File entry/);
});

test('the lines of another save do not count', () => {
  assert.equal(playEnd(`${going}\npage: play Juventus.sav: Ok pressed, the game loads it\n`, NAME), null);
  assert.equal(playEnd(`page: play ${NAME}x: Ok pressed, the game loads it\n`, NAME), null);
});

test('the last line of the save is the one that counts', () => {
  // A second Play of the same save: the first one's Ok is not this one's (the caller passes the log since its click,
  // and a page that reloaded for the play starts its log again).
  assert.equal(playEnd(`page: play ${NAME}: Ok pressed, the game loads it\n${going}\n`, NAME), null);
});
