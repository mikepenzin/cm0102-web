// The ⓘ (info.js) as text, and what the one of Saved games explains (saves.js savesInfo): each line only when it is true for this player.
// How it opens and where it stands: info-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { infoTag, placeOf } from '../info.js';
import { markInfo, savesInfo, savesRisk } from '../saves.js';

test('infoTag: a button with only the icon, named for a screen reader, and its lines; what they say is escaped', () => {
  const h = infoTag('a b"', 'About <it>', ['One & two', 'Three']);
  assert.match(h, /<button type="button" class="info-tag" data-info="a b&quot;" aria-label="About &lt;it&gt;"/);
  assert.match(h, /aria-expanded="false"/);
  assert.match(h, /<span aria-hidden="true" data-raw>ⓘ<\/span><\/button>/);
  const id = /aria-describedby="([^"]+)"/.exec(h)[1];
  assert.doesNotMatch(id, /\s/);                       // an id with a space is two ids
  assert.ok(h.includes(`id="${id}" hidden><span>One &amp; two</span> <span>Three</span></span>`), h);
});

test('placeOf: under the button, over it where there is no room, and never outside a small window', () => {
  const win = { w: 320, h: 500 };
  const inside = (p, w) => p.left >= 8 && p.left + w <= 312 && p.top >= 8 && p.top + p.height <= 492;
  const under = placeOf({ left: 100, right: 124, top: 40, bottom: 64 }, { w: 300, h: 200 }, win);
  assert.ok(under.top >= 64 && inside(under, 300));
  const over = placeOf({ left: 290, right: 314, top: 400, bottom: 424 }, { w: 300, h: 200 }, win);
  assert.ok(over.top + over.height <= 400 && inside(over, 300));
  const kept = placeOf({ left: 200, right: 224, top: 40, bottom: 64 }, { w: 300, h: 200 }, { w: 1200, h: 800 }, { box: { left: 180, right: 1000 } });
  assert.equal(kept.left, 188);                          // inside its window
  const long = placeOf({ left: 0, right: 24, top: 200, bottom: 224 }, { w: 300, h: 900 }, win);   // longer than any side: it scrolls
  assert.ok(long.top >= 224 && long.height < 900 && inside(long, 300));
});

const text = (o) => savesInfo(o).map((l) => l.key ?? l).join('\n');
const FREE = { cloud: false, kept: false, safari: false, tip: null, autos: 0, autosHere: true, older: 0 };
test('savesInfo: a player without Cloud Saves reads that the saves are here only, how the browser deletes them, and what helps', () => {
  const s = text({ ...FREE, tip: 'TIP' });
  assert.match(s, /only in this browser, on this device/);
  assert.match(s, /by itself, without asking: when the disk runs low, when browsing data is cleared and when a private window closes/);
  assert.match(s, /TIP/);
  assert.match(s, /Download all.*Cloud Saves/);
  assert.doesNotMatch(s, /Safari|\(auto\)|Older copies|In the cloud/);
});
test('savesInfo: the disk is no danger once the browser agreed; browsing data and a private window still are', () => {
  const s = text({ ...FREE, kept: true });
  assert.match(s, /agreed to keep these saves when the disk runs low.*still deletes them.*browsing data.*private window/);
  assert.doesNotMatch(s, /without asking: when the disk/);
});
test('savesInfo: with Cloud Saves, what goes to the cloud and what does not, and that those saves come back', () => {
  const s = text({ ...FREE, cloud: true });
  assert.match(s, /in this browser and in your account's cloud/);
  assert.match(s, /older copies, training schedules, searches and printouts stay only in this browser/);
  assert.match(s, /marked In the cloud come back at the next start/);
  assert.doesNotMatch(s, /only in this browser, on this device|use Cloud Saves/);
});
test('savesInfo: Safari\'s 7 days in Safari only, the Auto Save\'s files and the older copies only where there are some', () => {
  assert.match(text({ ...FREE, safari: true }), /Safari \(iPhone, iPad, Mac\) also deletes them after 7 days without a visit, unless the page is on the home screen/);
  assert.match(text({ ...FREE, autos: 1 }), /Auto Save.*\(auto\).*Those files stay only in this browser/);
  assert.doesNotMatch(text({ ...FREE, autos: 1, autosHere: false }), /Those files stay only/);   // one the cloud has
  assert.match(text({ ...FREE, older: 2 }), /Older copies/);
});
test('savesInfo: a browser that keeps nothing does not say that the saves are kept here', () => {
  assert.doesNotMatch(text({ ...FREE, refused: true }), /only in this browser, on this device/);
});
test('savesRisk: one short line above the list, shorter still with the browser\'s promise or Cloud Saves, none when all is in the cloud', () => {
  assert.match(savesRisk(FREE).key, /can delete these saves by itself.*[Dd]ownload/);
  assert.match(savesRisk({ ...FREE, kept: true }).key, /browsing data/);
  assert.match(savesRisk({ ...FREE, kept: true, safari: true }).key, /by itself/);                 // Safari's 7 days: no promise there
  assert.match(savesRisk({ ...FREE, cloud: true, notInCloud: 1 }).key, /not marked In the cloud/);
  assert.equal(savesRisk({ ...FREE, cloud: true, notInCloud: 0 }), null);
});
test('markInfo: a mark of the Cloud column that does not say it all has its meaning; the clear ones have none', () => {
  assert.match(markInfo('here', { auto: true }).key, /Auto Save/);
  assert.match(markInfo('here', { auto: false }).key, /was removed from the cloud/);
  assert.match(markInfo('goes').key, /later version.*next start/);
  assert.match(markInfo('waiting').key, /not in the cloud yet/);
  const noRoom = markInfo('waiting', { noRoom: 'A.sav' });      // it does not go by itself then (review C635)
  assert.match(noRoom.key, /did not fit in this browser.*do not delete it/);
  assert.deepEqual(noRoom.vars, { name: 'A.sav' });
  assert.match(markInfo('later').key, /10 minutes/);
  for (const clear of ['cloud', 'up', 'big']) assert.equal(markInfo(clear), null);
});
