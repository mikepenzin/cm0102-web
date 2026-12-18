// The game's other files in Saved games (web/userfiles.js): which files are training schedules and searches, as the
// game checks them (training_schedule_read_file_header 0x8b5820, player_search_read_file_header 0x7bcee0), the names
// they get, a zip's, and Upload a save's training/ (upload.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, readySearch, readyTraining, userFileName, userFilesOfUpload } from '../userfiles.js';
import { sortUpload } from '../upload.js';
import { writeZip } from '../zip.js';

// A training schedule as save_to_file 0x8b53d0 writes it: a 0x6a-byte header (0x200CB, then 1), then 37 bytes.
const schedule = ({ magic = 0x200cb, flag = 1, size = 143 } = {}) => {
  const b = new Uint8Array(size), dv = new DataView(b.buffer);
  dv.setUint32(0, magic, true);
  b[4] = flag;
  b.set(new TextEncoder().encode('Pre-season'), 8);
  return b;
};
// A search: a 0x16b-byte header (0x24A9E, 1, its kind), the manager's password at +0x134, then its tables.
const search = ({ kind = 1, password = '', size = 0x16b + 0x51a8 } = {}) => {
  const b = new Uint8Array(size), dv = new DataView(b.buffer);
  dv.setUint32(0, 0x24a9e, true);
  b[4] = 1;
  b[5] = kind;
  b.set(new TextEncoder().encode(password), 0x134);
  return b;
};
const training = KINDS.find((k) => k.tab === 'training'), searches = KINDS.find((k) => k.tab === 'searches');

test('a training schedule the game saved is taken; others are refused with a reason', () => {
  assert.equal(readyTraining(schedule()).why, undefined);
  assert.match(readyTraining(new Uint8Array(100)).why, /too short/);
  assert.match(readyTraining(schedule({ size: 5000 })).why, /too large/);
  assert.match(readyTraining(schedule({ magic: 0x98ec5e })).why, /not a training schedule/);
  assert.match(readyTraining(schedule({ flag: 2 })).why, /not a training schedule/);
});

test('a search or short list is taken with its kind; a manager\'s password is noticed; others refused', () => {
  const r = readySearch(search());
  assert.equal(r.why, undefined);
  assert.equal(r.kind, 1);
  assert.equal(r.password, false);
  assert.equal(readySearch(search({ kind: 3, password: 'secret' })).password, true);
  // Review C197: the search screens save and load kind 4 (player_search_filter_scout_search_file 0x7bd250, push 4 at
  // 0x7bd25f; PLAYER_SEARCH::PLAYER_SEARCH writes 4 at 0x7ae432), the commonest search; 2 is a quick search (0x7bd0df).
  for (const kind of [2, 4]) assert.equal(readySearch(search({ kind })).kind, kind);
  assert.match(readySearch(new Uint8Array(200)).why, /too short/);
  assert.match(readySearch(search({ kind: 7 })).why, /not a search/);
  assert.match(readySearch(schedule({ size: 0x200 })).why, /not a search/);
});

test('names: the kind\'s extension, a browser\'s .txt dropped, taken names numbered', () => {
  const none = new Set();
  assert.equal(userFileName('Pre-season.tsh', '.tsh', none), 'Pre-season.tsh');
  assert.equal(userFileName('Pre-season.tsh.txt', '.tsh', none), 'Pre-season.tsh');
  assert.equal(userFileName('C:\\CM\\training\\Light', '.tsh', none), 'Light.tsh');
  assert.equal(userFileName('Kids.PLS', '.pls', none), 'Kids.pls');
  assert.equal(userFileName('Light.tsh', '.tsh', new Set(['light.tsh'])), 'Light (2).tsh');
  assert.equal(userFileName('report.txt', '.txt', none), 'report.txt');
});

test('an upload by what it holds: a file under any name, a zip\'s files of the kind, others refused', async () => {
  const file = (name, data) => new File([data], name);
  let r = await userFilesOfUpload(file('Light.dat', schedule()), training);
  assert.deepEqual(r.map((x) => [x.name, x.why]), [['Light.dat', undefined]]);
  r = await userFilesOfUpload(file('My 4-4-2.tct', new Uint8Array(1476)), training);
  assert.match(r[0].why, /not a training schedule/);
  const zip = await writeZip([{ name: 'training/Light.tsh', data: schedule() }, { name: 'search/Kids.pls', data: search() },
    { name: 'readme.txt', data: new TextEncoder().encode('hi') }]);
  r = await userFilesOfUpload(file('pack.zip', zip), training);
  assert.deepEqual(r.map((x) => x.name), ['Light.tsh']);
  r = await userFilesOfUpload(file('pack.zip', zip), searches);
  assert.deepEqual(r.map((x) => [x.name, x.kind]), [['Kids.pls', 1]]);
  r = await userFilesOfUpload(file('empty.zip', await writeZip([{ name: 'a.txt', data: new Uint8Array(3) }])), training);
  assert.match(r[0].why, /holds no training schedule/);
});

test('Upload a save: a zip\'s training schedules and searches come back (Download all\'s training/ and search/)', async () => {
  const zip = await writeZip([{ name: 'training/Light.tsh', data: schedule() }, { name: 'training/junk.tsh', data: new Uint8Array(150) },
    { name: 'search/Kids.pls', data: search({ kind: 4 }) }, { name: 'search/junk.pls', data: new Uint8Array(600) }]);
  const r = await sortUpload(new File([zip], 'all.zip'));
  assert.equal(r.why, null);
  assert.deepEqual(r.training.map((x) => x.name), ['Light.tsh']);
  assert.deepEqual(r.searches.map((x) => x.name), ['Kids.pls']);
});
