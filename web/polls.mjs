// The counts of the site's polls (polls.js; web/README.md, "Polls"): POST /api/poll adds one browser's answers, the admin page's
// Polls tab reads the result (GET /api/admin/polls).
//
// The store has counts only, one file a poll:
//   polls/<id>.json        the main site's: { total, days: { day: n }, by: { lang, level, device }, questions: { q: { answer:
//                          { n, lang: {}, level: {}, device: {} } } }, cross: { 'q*q': { 'answer*answer': n } } }
//   polls/<id>.test.json   the same, apart: the preview's (it shares the store), and an admin's before the release
// Every name in them comes from a fixed list: polls.js, LANGS, LEVEL_KEYS, DEVICES. No text, id, email or address of a player is
// stored, and no list of who answered: so an answer cannot be taken back, and one person can answer again in another browser, a private window, or
// after clearing the site's data (the page's mark is all that says it answered, poll.js).
// Against floods: ANSWERS_AN_HOUR for one address (a house, a school or a phone network can share one) and ALL_AN_HOUR for all, on
// each machine. The address is kept only scrambled (a hash with a salt of this process), in memory, until its hour ends.
import { createHash, randomBytes } from 'node:crypto';
import { todayUTC } from './early.mjs';
import { LEVELS } from './levels.mjs';
import { POLLS, askedOf, isOn } from './polls.js';
import { sharedFile } from './sharedfile.mjs';
import { deviceOf } from './stats.mjs';
import { addressKey } from './yearlink.mjs';

export const ANSWERS_AN_HOUR = 10, ALL_AN_HOUR = 2000;
const HOUR = 3600e3;
export const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
export const LEVEL_KEYS = ['out', ...LEVELS, 'unread'];          // out: signed out; unread: signed in, the level not read just now
export const DEVICES = ['computer', 'phone'];                    // phone: a tablet too
const DIMS = ['lang', 'level', 'device'];

const fail = (status, message) => Object.assign(new Error(message), { status });
const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const add = (map, key) => { map[key] = (map[key] ?? 0) + 1; };
const empty = () => ({ total: 0, days: {}, by: { lang: {}, level: {}, device: {} }, questions: {}, cross: {} });

// store: { get, put, getWithEtag } (stats.mjs statsStore) or null: in memory only. early: early.mjs's, or null: every poll is open.
// channel: 'preview' on the preview.
export function createPolls({ store = null, early = null, channel = null, polls = POLLS, allAnHour = ALL_AN_HOUR, now = () => Date.now(), log = (t) => console.log(t) } = {}) {
  const files = new Map(polls.map((p) => [p.id, Object.fromEntries([['main', ''], ['test', '.test']].map(([k, end]) =>
    [k, sharedFile({ store, key: `polls/${p.id}${end}.json`, name: `poll ${p.id}${end}`, log, now })]))]));

  // The hour's counts: the address scrambled -> how many. All go together when the hour ends, by the timer even with no visitor.
  const salt = randomBytes(16);
  let hour = { from: -Infinity, all: 0, by: new Map() }, timer = null;
  function allowed(address) {
    if (now() - hour.from >= HOUR) {
      const mine = hour = { from: now(), all: 0, by: new Map() };
      clearTimeout(timer);
      timer = setTimeout(() => { mine.by.clear(); if (hour === mine) hour = { from: -Infinity, all: 0, by: new Map() }; }, HOUR);
      timer.unref?.();
    }
    const key = createHash('sha256').update(salt).update(addressKey(address)).digest('base64url'), n = hour.by.get(key) ?? 0;
    if (n >= ANSWERS_AN_HOUR || hour.all >= allAnHour) return false;
    hour.by.set(key, n + 1);
    hour.all++;
    return true;
  }

  // The answers as { question: answer }, all of them on the poll's lists and asked, or an error.
  function read(poll, given) {
    if (!isMap(given)) throw fail(400, 'answers: { question: answer }');
    const answers = {};
    for (const [q, a] of Object.entries(given)) {
      if (!poll.questions.find((x) => x.id === q)?.answers.some((x) => x.id === a)) throw fail(400, 'an answer that is not on the list');
      answers[q] = a;
    }
    if (!Object.keys(answers).length) throw fail(400, 'no answer');
    const asked = askedOf(poll, answers).map((q) => q.id);
    if (Object.keys(answers).some((q) => !asked.includes(q))) throw fail(400, 'an answer to a question that was not asked');
    return answers;
  }

  // body: { poll, lang, answers }. level: levels.mjs's of a signed-in player (LEVEL_KEYS); ua: the browser's name, for the device only.
  async function answer(body, { level = 'out', admin = false, tester = false, ua = '', address = '' } = {}) {
    if (!isMap(body)) throw fail(400, 'not an answer');
    if (!allowed(address)) throw fail(429, 'too many answers from here: try again in an hour');
    const poll = polls.find((p) => p.id === body.poll);
    if (!poll) throw fail(404, 'no such poll');
    const released = early ? await early.allows(poll.key) : true;
    if (!isOn(poll, todayUTC(now())) || !(released || await early.allows(poll.key, { admin, tester }))) throw fail(410, 'this poll is closed');
    const answers = read(poll, body.answers);
    if (!LANGS.includes(body.lang)) throw fail(400, 'lang: a language of the page');
    const who = { lang: body.lang, level: LEVEL_KEYS.includes(level) ? level : 'unread', device: deviceOf(ua).cls === 'desktop' ? 'computer' : 'phone' };
    const written = await files.get(poll.id)[channel === 'preview' || !released ? 'test' : 'main'].change((all) => {
      if (!all.total) Object.assign(all, empty());
      all.total++;
      add(all.days, todayUTC(now()));
      for (const d of DIMS) add(all.by[d], who[d]);
      for (const [q, a] of Object.entries(answers)) {
        const at = (all.questions[q] ??= {})[a] ??= { n: 0, lang: {}, level: {}, device: {} };
        at.n++;
        for (const d of DIMS) add(at[d], who[d]);
      }
      for (const [a, b] of poll.cross) if (answers[a] && answers[b]) add(all.cross[`${a}*${b}`] ??= {}, `${answers[a]}*${answers[b]}`);
      return true;
    }).catch((err) => { log(`polls: ${poll.id} not written: ${err.message}`); return false; });
    if (!written) throw fail(503, 'not counted: the store did not answer');
  }

  // For the admin page: each poll with its questions, how it stands on the main site, and its two counts.
  async function results() {
    try {
      const plan = early ? await early.plan() : [];
      return await Promise.all(polls.map(async ({ id, key, title, until, questions, cross }) => {
        const f = plan.find((x) => x.key === key), { main, test } = files.get(id);
        const state = !isOn({ until }, todayUTC(now())) ? 'closed' : !early || (f?.state === 'open' && !f.away) ? 'open' : 'hidden';
        const [m, t] = await Promise.all([main.fresh(), test.fresh()]);
        return { id, key, title, until, questions, cross, state, from: f?.legends ?? null, main: { ...empty(), ...m }, test: { ...empty(), ...t } };
      }));
    } catch (err) {
      log(`polls: the result not read: ${err.message}`);
      throw fail(503, 'the store did not answer');
    }
  }
  return { answer, results, remembered: () => hour.by.size };
}
