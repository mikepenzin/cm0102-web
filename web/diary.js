// The record of the Career diary (docs/superpowers/specs/2026-12-22-career-diary-design.md): one JSON object a career,
// kept also when its save is gone. This file is the record alone: how a career is recognised, checked, merged and
// counted. The page (diarybook.js), the server (careers.mjs) and the tests share it, so it reads no save, keeps nothing
// and imports only the self-contained SHA-256. Texts are the screen's: here are facts and keys, never a sentence.
//
// A career: { v, id, place, life, gone, name, seen, s, n, tips }, or removed: { v, id, place, life, gone, keys }.
//   id     24 hex of SHA-256 of the human place and the mark of its first season; place 0-15, from the last staff row
//   life   0, or when it was last brought back; gone: 0, or when it was removed (removed while gone > life)
//   name   the manager's name as last seen; seen: that save's file time
//   s      { '<season>.<8 hex of its mark>': season } the finished seasons:
//     { y, up,                   the season's year; the key of the season before it (null: the first)
//       club: [id, name], comp: [id, name], pos, fin: [year, day], d,   d: the real day it was first seen finished
//       lg: [p, w, d, l, gf, ga, pts],      the club's row of the final table (it is in the mark, so it never changes)
//       champ: 1,                champions: the league itself is among the club's trophies (it needs no fixtures)
//       now: RES,                read before the season was over; goes once res has one
//       res: { '<8 hex of its matches>': RES }, after it was over: more than one when the days after the league were
//                                played again
//       h: 1 or 2                a half of a league with two tables a season (Argentina)
//       u: 1,                    not known yet whether it is a first half of one (seasonrules.js open): only its name asks
//       pr,                      which entry of up's res this season follows
//       none: 1,                 over, and its matches had already left the save
//       ppl: { g, done, all: the club's goals in all its matches of that league, play-offs too (known only with every match
//              there), p: [[stats index, name, apps, goals, rating points, man of the match]], in: [name, fee, from],
//              out: [name, fee, to] } }
//     RES = { g, rec: [w, d, l, gf, ga], won: [[comp, name]], lost: [[comp, name]], big, bad: [us, them, opponent, comp
//             name, 1 at home] }  g: the game's date at the read, year * 1000 + day
//   n      { season key: { t, at, p: ['<at>.<8 hex of its text>'], alt: [{ t, at }] } } the player's notes, apart from
//          the facts; p: the notes this one replaced, each known by its time and its text (two clocks can agree by chance)
//   tips   { season key: { at, r } } where a save ended: its file time, and its entry of that season's res
import { oneYear, seasonName } from './seasonrules.js';
import { createSha256 } from './sha256.js';

export const VERSION = 1;
export const MAX_CAREER = 512 << 10, MAX_CAREERS = 200, MAX_REMOVED = 1000, MAX_ACCOUNT = 20 << 20;
export const MAX_NOTE = 500, MAX_PLAYERS = 60;
const NAME = 60, OTHERS = 5, REPLACED = 50, HALL = 5;
export const FEW_GOALS = 3;              // up to this many goals without a scorer (own goals), a squad counts as whole
export const HALL_GAMES = 30;            // league games for a place among the best ratings
const MIN_GAMES = 10;                    // a player of the season played this many league games (career.js MIN_GAMES)
const ID = /^[0-9a-f]{24}$/, HEX8 = /^[0-9a-f]{8}$/, KEY = /^\d{4}\.[0-9a-f]{8}$/, DAY = /^\d{4}-\d{2}-\d{2}$/;

export const validId = (id) => typeof id === 'string' && ID.test(id);
export const isRemoved = (rec) => rec.gone > rec.life;
// A record of a newer page: it can be shown (cleanCareer, careerView) and is never changed here. Cut to the fields this
// page knows and still called new, it would be taken for a whole one. What changes a record gives this one back as it is.
export const isNewer = (rec) => rec.v > VERSION;

// ---- Recognising a career ----

const sha = (text) => createSha256().update(new TextEncoder().encode(text)).hex();
// The mark of a finished season: the finish and the league's whole final table, ids and numbers only, never a name (a
// manager, a club and a save can be renamed). table: [{ pos, club, p, w, d, l, gf, ga, pts }] in any order.
export function seasonMark({ fin, club, comp, pos, table }) {
  const rows = [...table].sort((a, b) => a.pos - b.pos || a.club - b.club)
    .map((r) => [r.club, r.p, r.w, r.d, r.l, r.gf, r.ga, r.pts].join(','));
  return sha([fin[0], fin[1], club, comp, pos, ...rows].join('|')).slice(0, 32);
}
// Whether a season's mark is its last one: its final table is in the save (whole, or once it is over the club's row). The game writes the finish with the
// league's last round, but the table only when every later stage is over (0x6849aa to 0x6849fa: Argentina's December in
// May, others after the play-offs): between them the mark would be another, and the career there twice (C276). A table
// that has not come by 1 October of the next year never comes (Poland's second division): the league has begun its new
// season (by 1 August, 0x5d5bc8), and it holds nobody's career up. g: the save's date.
export const settled = (s, g) => s.whole || (s.over && (Boolean(s.lg) || g >= (s.y + 1) * 1000 + 273));
export const careerId = (place, firstMark) => sha(`${place}|${firstMark}`).slice(0, 24);
export const keyOf = (y, mark) => `${y}.${mark.slice(0, 8)}`;
// What tells two endings of a season apart: the club's played matches in it, [[year, day, comp, home, away, home goals,
// away goals]] by date. Never the trophies worked out from them.
export const resultKey = (matches) => sha(matches.map((m) => m.join(',')).join('|')).slice(0, 8);

// The career of a save's place among the known ones (removed ones too): the one that has any of its seasons; of several
// the one with the most, then the smaller id. looked: a place of savepieces.js readSave. null: a new career.
export function findCareer(records, looked) {
  const keys = looked.seasons.map((s) => keyOf(s.y, s.mark));
  if (!keys.length) return null;
  const id = careerId(looked.place, looked.seasons[0].mark);
  let best = null, most = 0;
  for (const rec of records) {
    if (rec.place !== looked.place) continue;
    const has = isRemoved(rec) ? new Set(rec.keys) : rec.s;
    const n = keys.filter((k) => (has instanceof Set ? has.has(k) : has[k])).length + (rec.id === id ? 0.5 : 0);
    if (n > most || (n && n === most && rec.id < best.id)) { best = rec; most = n; }
  }
  return best;
}

// ---- Checking a record ----

const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = (x) => (Array.isArray(x) ? x : []);
const int = (x, lo = -1e10, hi = 1e10) => (Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x))) : 0);
const time = (x) => int(x, 0, 1e14);
const name = (x) => (typeof x === 'string' ? x.slice(0, NAME) : '');
const pair = (x) => (Array.isArray(x) && Number.isInteger(x[0]) ? [x[0], name(x[1])] : null);
const given = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
const json = JSON.stringify;

// A note's text: line breaks kept, other control characters out, at most MAX_NOTE letters.
export function cleanNote(t) {
  const s = (typeof t === 'string' ? t : '').replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, '').trim();
  return s.slice(0, MAX_NOTE).replace(/[\ud800-\udbff]$/, '').trim();
}

const cleanMatch = (m) => (Array.isArray(m) ? [int(m[0], 0, 99), int(m[1], 0, 99), name(m[2]), name(m[3]), m[4] === 1 ? 1 : 0] : null);
function cleanResult(r) {
  if (!obj(r) || !Array.isArray(r.rec)) return null;
  const comps = (l) => list(l).slice(0, 20).map(pair).filter(Boolean);
  return given({ g: int(r.g, 0), rec: [0, 1, 2, 3, 4].map((i) => int(r.rec[i], 0, 9999)), won: comps(r.won), lost: comps(r.lost),
    big: cleanMatch(r.big), bad: cleanMatch(r.bad) });
}
const cleanMove = (m) => (Array.isArray(m) ? [name(m[0]), int(m[1], 0), name(m[2])] : null);
function cleanPeople(p) {
  if (!obj(p) || !Array.isArray(p.p)) return null;
  // Over the limit the scorers stay: a goal without its scorer makes a season's players uncertain.
  const players = p.p.filter((x) => Array.isArray(x) && Number.isInteger(x[0]))
    .map((x) => [x[0], name(x[1]), int(x[2], 0, 999), int(x[3], 0, 999), int(x[4], 0, 99999), int(x[5], 0, 999)])
    .sort((a, b) => b[3] - a[3] || b[2] - a[2] || a[0] - b[0]).slice(0, MAX_PLAYERS).sort((a, b) => a[0] - b[0]);
  return given({ g: int(p.g, 0), done: p.done === 1 ? 1 : undefined, all: Number.isInteger(p.all) ? int(p.all, 0, 999) : undefined, p: players, in: cleanMove(p.in), out: cleanMove(p.out) });
}
// Whether season a (key ka) finished before season b: a chain of seasons never runs in a circle.
const earlier = (a, ka, b, kb) => a.fin[0] - b.fin[0] || a.fin[1] - b.fin[1] || (ka < kb ? -1 : ka > kb ? 1 : 0);
function cleanSeason(key, s) {
  if (!KEY.test(key) || !obj(s)) return null;
  const club = pair(s.club), comp = pair(s.comp);
  if (!club || !comp || !Array.isArray(s.fin) || !DAY.test(s.d)) return null;
  const res = Object.fromEntries(Object.entries(obj(s.res) ? s.res : {}).filter(([k]) => HEX8.test(k)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, r]) => [k, cleanResult(r)]).filter(([, r]) => r));
  const known = Object.keys(res).length > 0;
  return given({ y: Number(key.slice(0, 4)), up: KEY.test(s.up) ? s.up : undefined, club, comp, pos: int(s.pos, 1, 999),
    fin: [int(s.fin[0], 0, 9999), int(s.fin[1], 0, 366)], h: s.h === 1 || s.h === 2 ? s.h : undefined, u: s.u === 1 && !s.h ? 1 : undefined, d: s.d, lg: Array.isArray(s.lg) ? [0, 1, 2, 3, 4, 5, 6].map((i) => int(s.lg[i], -999, 9999)) : undefined,
    champ: s.champ === 1 ? 1 : undefined, now: known ? undefined : cleanResult(s.now), res: known ? res : undefined, pr: HEX8.test(s.pr) ? s.pr : undefined,
    none: !known && s.none === 1 ? 1 : undefined, ppl: cleanPeople(s.ppl) });
}
const REPLACED_NOTE = /^\d{1,15}\.[0-9a-f]{8}$/;
const noteId = (n) => `${n.at}.${sha(n.t).slice(0, 8)}`, timeOf = (nid) => Number(nid.split('.')[0]);
function cleanNoteRecord(n) {
  if (!obj(n) || typeof n.t !== 'string') return null;
  const p = [...new Set(list(n.p).filter((x) => REPLACED_NOTE.test(x)))].sort((a, b) => timeOf(b) - timeOf(a) || (a < b ? -1 : 1)).slice(0, REPLACED);
  const alt = list(n.alt).filter(obj).map((x) => ({ t: cleanNote(x.t), at: time(x.at) })).filter((x) => x.t && !p.includes(noteId(x)));
  return given({ t: cleanNote(n.t), at: time(n.at), p, alt: alt.length ? alt.slice(0, OTHERS) : undefined });
}

// A career rebuilt from the fields known here (page and server), a removed one cut to its keys. Throws for what is no
// career at all. A record of a newer version keeps its v, so that a page can show what it knows and never write it.
export function cleanCareer(x) {
  if (!obj(x) || !validId(x.id) || !Number.isInteger(x.v) || x.v < 1 || !Number.isInteger(x.place) || x.place < 0 || x.place > 15) throw new Error('not a career');
  const base = { v: x.v, id: x.id, place: x.place, life: time(x.life), gone: time(x.gone) };
  const has = Object.keys(obj(x.s) ? x.s : {});
  if (isRemoved(base)) return { ...base, keys: [...new Set([...list(x.keys), ...has])].filter((k) => KEY.test(k)).sort() };
  const s = Object.fromEntries(has.sort().map((k) => [k, cleanSeason(k, x.s[k])]).filter(([, v]) => v));
  for (const [k, v] of Object.entries(s)) if (v.up && s[v.up] && earlier(s[v.up], v.up, v, k) >= 0) delete v.up;
  const of = (o, fn) => Object.fromEntries(Object.keys(obj(o) ? o : {}).filter((k) => KEY.test(k)).sort().map((k) => [k, fn(o[k])]).filter(([, v]) => v));
  return { ...base, name: name(x.name), seen: time(x.seen), s, n: of(x.n, cleanNoteRecord),
    tips: of(x.tips, (t) => (obj(t) ? given({ at: time(t.at), r: HEX8.test(t.r) ? t.r : undefined }) : null)) };
}
const sorted = (x) => (obj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : Array.isArray(x) ? x.map(sorted) : x);
export const sameCareer = (a, b) => json(sorted(a)) === json(sorted(b));
// The same but for file times: a save written again and nothing new in it is no reason to send the career anywhere.
export function sameFacts(a, b) {
  const bare = (r) => (isRemoved(r) ? r : { ...r, seen: 0, tips: Object.fromEntries(Object.entries(r.tips).map(([k, t]) => [k, { r: t.r }])) });
  return sameCareer(bare(a), bare(b));
}
export const bytesOf = (rec) => new TextEncoder().encode(json(rec)).length;

// ---- Merging two devices ----

// The one of a and b that is there; of two, the one whose rank comes first (rank: an array, compared part by part).
const pick = (a, b, rank) => {
  if (a === undefined || b === undefined) return a ?? b;
  const x = rank(a), y = rank(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? a : b;
  return a;
};
const plain = (x) => [typeof x === 'string' ? x : json(sorted(x))];
const goalsOf = (ppl) => ppl.p.reduce((n, x) => n + x[3], 0);
const betterPeople = (a, b) => pick(a, b, (p) => [-goalsOf(p), p.done ? 0 : 1, -p.g, ...plain(p)]);
const laterResult = (a, b) => pick(a, b, (r) => [-r.g, ...plain(r)]);
function mergeResults(a, b) {
  const res = { ...a };
  for (const [k, r] of Object.entries(b ?? {})) res[k] = pick(res[k], r, (x) => [x.g, ...plain(x)]);
  return Object.keys(res).length ? res : undefined;
}
function mergeSeasons(a, b) {
  const res = mergeResults(a.res, b.res), first = pick(a, b, (x) => [x.d, ...plain([x.club, x.comp])]);
  const none = !res && (a.none || b.none) ? 1 : undefined;
  return given({ y: a.y, up: pick(a.up, b.up, plain), club: first.club, comp: first.comp, pos: a.pos, fin: a.fin, h: a.h ?? b.h, u: a.u && b.u && !a.h && !b.h ? 1 : undefined, d: first.d, lg: pick(a.lg, b.lg, plain),
    champ: a.champ || b.champ ? 1 : undefined, now: res ? undefined : laterResult(a.now, b.now), res, pr: pick(a.pr, b.pr, plain), none, ppl: betterPeople(a.ppl, b.ppl) });
}
// Two notes of a season: one that the other replaced goes; else the later one, and the other's text is offered beside it.
function mergeNotes(a, b) {
  if (!a || !b) return a ?? b;
  const p = new Set([...a.p, ...b.p]), texts = new Map();
  const all = [a, b, ...(a.alt ?? []), ...(b.alt ?? [])].filter((x) => !p.has(noteId(x))).sort((x, y) => y.at - x.at || (x.t > y.t ? -1 : 1));
  if (!all.length) return cleanNoteRecord({ ...pick(a, b, (x) => [-x.at, x.t]), p: [...p], alt: [] });
  for (const x of all) {
    if (x === all[0]) texts.set(x.t, x);
    else if (!x.t || texts.has(x.t)) { if (noteId(x) !== noteId(texts.get(x.t) ?? all[0])) p.add(noteId(x)); }   // empty, or the same words: nothing to offer
    else texts.set(x.t, x);
  }
  const [main, ...alt] = texts.values();
  return cleanNoteRecord({ t: main.t, at: main.at, p: [...p], alt });
}
const mergeMaps = (a, b, fn) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((k) => [k, a[k] && b[k] ? fn(a[k], b[k]) : a[k] ?? b[k]]));

// Two copies of one career (two devices, or this browser and the account) as one, the same in either order. Both cleaned.
// A record of a newer page is refused ({ newer: true }): keep it as it came.
export function mergeCareers(a, b) {
  if (a.id !== b.id) throw new Error('two careers');
  if (isNewer(a) || isNewer(b)) throw Object.assign(new Error('a career of a newer page'), { newer: true });
  const life = Math.max(a.life, b.life), gone = Math.max(a.gone, b.gone), v = Math.max(a.v, b.v), base = { v, id: a.id, place: a.place, life, gone };
  if (gone > life) return cleanCareer({ ...base, keys: [a, b].flatMap((x) => x.keys ?? Object.keys(x.s)) });
  // A copy whose life is older than the removal was removed with it: its seasons and notes don't come back. Two that
  // were both brought back since are joined like any others.
  if (a.life < gone) return cleanCareer({ ...b, ...base });
  if (b.life < gone) return cleanCareer({ ...a, ...base });
  const newer = pick(a, b, (x) => [-x.seen, x.name]);
  return cleanCareer({ ...base, name: newer.name, seen: newer.seen, s: mergeMaps(a.s, b.s, mergeSeasons),
    n: mergeMaps(a.n, b.n, mergeNotes), tips: mergeMaps(a.tips, b.tips, (x, y) => pick(x, y, (t) => [-t.at, t.r ? 0 : 1, t.r ?? ''])) });
}

// ---- What a look at a save adds ----

// The career with what a look at a save found in it. rec: findCareer's, or null for a new one; looked: { place, name, g,
// seasons } (savepieces.js readSave, by the date of the finish); at: the save's file time; day: the real day. Returns {
// rec, added (seasons), full }: full when the career would pass its limit, and rec is then as it was. A removed career
// stays as it is.
export function addLook(rec, looked, { at, day }) {
  if (rec && (isRemoved(rec) || isNewer(rec))) return { rec, added: 0 };
  const stop = looked.seasons.findIndex((s) => !settled(s, looked.g)), seasons = stop < 0 ? looked.seasons : looked.seasons.slice(0, stop);
  if (!seasons.length) return { rec, added: 0 };
  const out = structuredClone(rec) ?? { v: VERSION, id: careerId(looked.place, seasons[0].mark), place: looked.place, life: 0, gone: 0, name: '', seen: 0, s: {}, n: {}, tips: {} };
  const keys = seasons.map((s) => keyOf(s.y, s.mark)), rs = seasons.map((s) => (s.over && s.res ? s.rk : undefined));
  let added = 0;
  seasons.forEach((s, i) => {
    const k = keys[i], up = keys[i - 1];
    if (!out.s[k]) { added++; out.s[k] = { y: s.y, up, club: s.club, comp: s.comp, pos: s.pos, fin: s.fin, d: day, lg: s.lg ?? undefined, u: s.open ? 1 : undefined }; }
    const o = out.s[k];
    o.up ??= up;
    if (s.half) o.h ??= s.half;                                  // known only with the league's second table (savepieces.js)
    if (!s.open) delete o.u;
    if (s.champ) o.champ = 1;
    // A season's results are kept once it is over, and never change. Another entry only where this save may have played
    // the days after the league again: its last season, and one whose next season has not said which entry it follows.
    const after = keys[i + 1], open = !after || !out.s[after]?.pr;
    if (rs[i] && !o.res?.[rs[i]] && (!o.res || open)) o.res = { ...o.res, [rs[i]]: s.res };
    else if (s.over && s.none && !o.res) o.none = 1;
    else if (!s.over && s.res && !o.res) o.now = laterResult(o.now, s.res);
    if (up && !o.pr && rs[i - 1] && out.s[up].res?.[rs[i - 1]]) o.pr = rs[i - 1];
  });
  const last = keys.at(-1), was = out.tips[last];
  if (!was || at > was.at || (at === was.at && rs.at(-1))) out.tips[last] = { at, r: rs.at(-1) ?? (at === was?.at ? was.r : undefined) };
  if (at >= out.seen) { out.name = looked.name; out.seen = at; }
  const next = cleanCareer(out);
  if (bytesOf(next) > MAX_CAREER && (!rec || bytesOf(next) > bytesOf(rec))) return { rec, added: 0, full: true };
  return { rec: next, added };
}
// The career with the players of one of its seasons (savepieces.js), the better of two reads kept.
export function addPeople(rec, key, ppl) {
  const s = isRemoved(rec) || isNewer(rec) ? null : rec.s[key], p = cleanPeople(ppl);
  if (!s || !p) return { rec };
  const next = { ...rec, s: { ...rec.s, [key]: { ...s, ppl: betterPeople(s.ppl, p) } } };
  return bytesOf(next) > MAX_CAREER ? { rec, full: true } : { rec: next };
}

// ---- The player's own changes ----

// A time later than every one the note has seen (a clock that is behind must not make a new text older than the old).
const noteTime = (n, now) => Math.max(now, 1 + Math.max(0, ...(n ? [n.at, ...n.p.map(timeOf), ...(n.alt ?? []).map((x) => x.at)] : [])));
const withNote = (rec, key, n) => ({ ...rec, n: { ...rec.n, [key]: cleanNoteRecord(n) } });
// The career with a note on a season; an empty text deletes it (on every device: what is left holds no words).
export function setNote(rec, key, text, now) {
  if (isRemoved(rec) || isNewer(rec) || !rec.s[key]) return rec;
  const was = rec.n[key], t = cleanNote(text);
  if (t === (was?.t ?? '') && (t || !was?.alt)) return rec;
  const alt = was?.alt ?? [];                                  // a deletion is of every text of the season, also those offered
  return withNote(rec, key, { t, at: noteTime(was, now), p: was ? [noteId(was), ...(t ? [] : alt.map(noteId)), ...was.p] : [], alt: t ? alt : [] });
}
// Settles a note written on another device: id names it (careerView); use: take its text in place of the one shown, else
// drop it.
export function settleNote(rec, key, { id, use }, now) {
  const was = isRemoved(rec) || isNewer(rec) ? null : rec.n[key], other = was?.alt?.find((x) => noteId(x) === id);
  if (!other) return rec;
  return withNote(rec, key, { t: use ? other.t : was.t, at: noteTime(was, now), p: [noteId(was), id, ...was.p], alt: was.alt });
}
export const removeCareer = (rec, now) => (isNewer(rec) ? rec : cleanCareer({ ...rec, gone: Math.max(now, rec.life + 1) }));
// A removed career alive again, empty: a look at its save fills it.
export const bringBack = (rec, now) => (isRemoved(rec) && !isNewer(rec) ? { v: rec.v, id: rec.id, place: rec.place, life: Math.max(now, rec.gone + 1), gone: rec.gone, name: '', seen: 0, s: {}, n: {}, tips: {} } : rec);

// ---- What the screens show ----

const inOneYear = (s) => oneYear({ y: s.y, fin: s.fin, half: s.h, open: s.u });
export const nameOf = (s) => seasonName(s.y, inOneYear(s));
// The seasons up to this one, the first of them first.
export function pathTo(rec, tip) {
  const out = [];
  for (let k = tip; k && rec.s[k]; k = rec.s[k].up) out.push(k);
  return out.reverse();
}
// The versions of a career, the one shown first: [{ tip, at, path }]. A season that no other follows ends one. at: the
// newest file time among the seasons of that version alone. chosen: the tip the player chose on this device; played on, it
// is a season of the version still chosen.
export function versionsOf(rec, chosen = null) {
  if (isRemoved(rec)) return [];
  const followed = new Set(Object.values(rec.s).map((s) => s.up));
  const all = Object.keys(rec.s).filter((k) => !followed.has(k)).map((tip) => ({ tip, path: pathTo(rec, tip) }));
  const uses = new Map();
  for (const v of all) for (const k of v.path) uses.set(k, (uses.get(k) ?? 0) + 1);
  for (const v of all) v.at = Math.max(0, ...v.path.filter((k) => uses.get(k) === 1).map((k) => rec.tips[k]?.at ?? 0));
  return all.sort((a, b) => b.path.includes(chosen) - a.path.includes(chosen) || b.at - a.at || -earlier(rec.s[a.tip], a.tip, rec.s[b.tip], b.tip));
}
// The results of a season on a path (next: the season after it): { res, over, again }, { none } or { unread }. again: they
// may not be this version's last word and are to be read again: read before the season was over, or a save written since,
// or a season after it, has not said which ending it follows (an iPhone's look does not read the matches).
function resultsOn(rec, key, next) {
  const s = rec.s[key], all = Object.keys(s.res ?? {}), want = next ? rec.s[next].pr : rec.tips[key]?.r;
  if (all.length) {
    const k = want ?? (all.length === 1 ? all[0] : null);
    return s.res[k] ? { res: s.res[k], over: true, again: !want } : { unread: true };        // two endings, and it is not known which one
  }
  if (s.now) return { res: s.now, over: false, again: !s.none };
  return s.none ? { none: true } : { unread: true };
}

const comp = ([id, n]) => ({ id, name: n });
const match = (m) => (m ? { us: m[0], them: m[1], opponent: m[2], comp: m[3], home: m[4] === 1 } : null);
const rate = (points, games) => Math.round((points / games) * 100) / 100;
// The people of a season. Their goals count play-offs, which the table does not: they are held against ppl.all (more than
// that: nobody is missing), else against the table (more: other matches are among them, and nothing is certain). Each fact:
// { value }, { unsure: 'goals', found, of }, { unread: true } or null (there is none). A half's players are the whole
// season's, so ppl.all has the goals of both halves, and the half's own table says nothing of them.
function peopleOf(s, twice) {
  if (!s.ppl) { const u = { unread: true }; return { topScorer: u, playerOfSeason: u, signing: u, sale: u, missing: null }; }
  const found = goalsOf(s.ppl), all = twice ? undefined : s.ppl.all, of = all ?? (s.lg && !twice && !s.h ? s.lg[4] : null);
  const missing = of === null ? null : all === undefined ? of - found : Math.max(0, of - found);
  const unsure = { unsure: 'goals', found, of }, whole = missing !== null && missing >= 0 && missing <= FEW_GOALS;
  const squad = s.ppl.p.map(([, n, apps, goals, points, mom]) => ({ name: n, games: apps, goals, rating: apps ? rate(points, apps) : 0, mom })).filter((p) => p.games);
  const top = [...squad].sort((a, b) => b.goals - a.goals || a.games - b.games || b.rating - a.rating)[0];
  const best = squad.filter((p) => p.games >= MIN_GAMES).sort((a, b) => b.rating - a.rating || b.games - a.games)[0];
  const fact = (sure, v) => (sure && (!v || v.name) ? (v ? { value: v } : null) : unsure);
  return { missing,
    topScorer: fact(missing !== null && missing >= 0 && (top?.goals ? top.goals > missing : missing === 0), top?.goals ? top : null),
    playerOfSeason: fact(whole, best),
    signing: fact(whole, s.ppl.in && { name: s.ppl.in[0], fee: s.ppl.in[1], from: s.ppl.in[2] }),
    sale: fact(whole, s.ppl.out && { name: s.ppl.out[0], fee: s.ppl.out[1], to: s.ppl.out[2] }) };
}
// The clubs of a path: [{ id, name, from, to }], a club managed twice twice.
function clubsOf(rec, path) {
  const out = [];
  for (const k of path) {
    const s = rec.s[k], last = out.at(-1);
    if (last?.id === s.club[0]) { last.to = s.fin[0]; last.name = s.club[1]; } else out.push({ id: s.club[0], name: s.club[1], from: s.y, to: s.fin[0] });
  }
  return out;
}
const TROPHIES = [10, 25, 50], WINS = [100, 250, 500, 1000], YEARS = [5, 10, 20], GAP = 60;
const crossed = (steps, from, to) => steps.filter((n) => from < n && to >= n);

// Everything a version of a career shows. tip: versionsOf's (the first when absent). { id, name, seen, newer (a record of
// a newer page: show it, never change it), tip, clubs, strip, won ([{ id, name, league, n }]: each competition
// won, with how often), seasons (newest first, with { gap: true } for a year with
// none finished; half: 1 or 2 of a league with two tables a season; early: its players were read before the game had put
// them all away, in the summer: read them again then), totals (seasons: two halves are one), hall (early, incomplete,
// unread: the years of which players miss), best (the career's best scorer, or null while not certain), wants }.
export function careerView(rec, chosen = null) {
  const [shown] = versionsOf(rec, chosen), path = shown?.path ?? [];
  const totals = { seasons: path.length, known: 0, titles: 0, cups: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
  const seasons = [], strip = [], wants = [], players = new Map(), counted = new Set();
  const incomplete = [], unread = [], early = [], firsts = new Set();      // firsts: the first halves whose results are known
  // From when a save can have all of a season's players (a date as a save's g): the summer after it, or the new year where
  // the league is of the calendar year. The first autumn finish of all may be a half, not known yet.
  const putAway = (s) => (s.fin[0] > s.y || s.h || path.some((k) => rec.s[k].comp[0] === s.comp[0] && rec.s[k].h)
    || path.filter((k) => rec.s[k].comp[0] === s.comp[0] && rec.s[k].fin[0] === rec.s[k].y).length < 2 ? (s.y + 1) * 1000 + 170 : (s.y + 1) * 1000);
  // The other half of a half, at the same club, is in the path too.
  const half = (s, h) => s.h === 3 - h && path.some((k) => rec.s[k].h === h && rec.s[k].y === s.y && rec.s[k].club[0] === s.club[0] && rec.s[k].comp[0] === s.comp[0]);
  totals.seasons -= path.filter((k) => half(rec.s[k], 1)).length;
  let sure = true, inRow = 0, lost = 0, prev = null;
  path.forEach((key, i) => {
    const s = rec.s[key], r = resultsOn(rec, key, path[i + 1]);
    for (let y = prev ? prev.y + 1 : s.y; y < s.y && y <= prev.y + GAP; y++) {
      const between = seasonName(y, inOneYear(prev) && inOneYear(s));
      strip.push({ year: y, label: between, gap: true });
      seasons.push({ gap: true, year: y, label: between });
    }
    // The titles and cups, and the milestones they and the matches make.
    const won = r.res?.won ?? [], title = Boolean(s.champ), cupsWon = won.filter(([id]) => !(title && id === s.comp[0])), cups = cupsWon.length;
    const milestones = [], before = { trophies: totals.titles + totals.cups, wins: totals.wins };
    if (title && !totals.titles) milestones.push({ kind: 'title' });
    totals.titles += title;
    if (!r.res || (r.over && r.again)) sure = false;
    if (r.res) {
      const [w, d, l, gf, ga] = r.res.rec;
      if (sure && cups && !totals.cups) milestones.push({ kind: 'cup' });
      if (half(s, 2)) firsts.add(`${s.club[0]}|${s.y}`); else if (!half(s, 1) || firsts.has(`${s.club[0]}|${s.y}`)) totals.known++;      // two halves: once both are
      totals.cups += cups;
      totals.wins += w; totals.draws += d; totals.losses += l; totals.gf += gf; totals.ga += ga;
      if (sure) {
        for (const n of crossed(TROPHIES, before.trophies, totals.titles + totals.cups)) milestones.push({ kind: 'trophies', n });
        for (const n of crossed(WINS, before.wins, totals.wins)) milestones.push({ kind: 'wins', n });
      }
      if (!r.over) sure = false;                               // more may have come after it was read
    }
    const same = prev && prev.club[0] === s.club[0], years = !same || s.y > prev.y + 1 ? 1 : inRow + (s.y > prev.y);
    for (const n of crossed(YEARS, years > inRow ? inRow : years, years)) milestones.push({ kind: 'years', n, club: s.club[1] });
    inRow = years;
    // The players. Two leagues finished in one season at one club share the players' records: counted once, never certain.
    // So do two halves, but their goals are known together: the second half has the season's players, the first none
    // (nor has a manager who left after it: the records go on to May, C270).
    const first = s.h === 1, twice = !first && path.some((k) => k !== key && rec.s[k].y === s.y && rec.s[k].club[0] === s.club[0] && !(s.h === 2 && rec.s[k].h === 1 && rec.s[k].comp[0] === s.comp[0])), who = `${s.club[0]}|${s.y}`;
    const { missing, ...people } = first ? { topScorer: null, playerOfSeason: null, signing: null, sale: null } : peopleOf(s, twice);
    if (first) { if (!half(s, 2)) lost = Infinity; } else if (!s.ppl) unread.push(s.y);
    else {
      if (!s.ppl.done) early.push(s.y);
      else if (missing === null || missing < 0 || missing > FEW_GOALS) incomplete.push(s.y);
      lost += missing === null || missing < 0 ? Infinity : missing;
      if (!counted.has(who)) {
        counted.add(who);
        for (const [n, pname, apps, goals, points] of s.ppl.p) {
          if (!pname || !apps) continue;
          const p = players.get(`${n}|${pname}`) ?? { name: pname, games: 0, goals: 0, points: 0, at: new Map() };
          p.games += apps; p.goals += goals; p.points += points; p.at.set(s.club[1], (p.at.get(s.club[1]) ?? 0) + apps);
          players.set(`${n}|${pname}`, p);
        }
      }
    }
    const results = Boolean(r.unread || r.again);
    const more = !first && !s.ppl?.done;
    if (more || results) wants.push({ key, year: s.y, label: nameOf(s), people: more, results, read: s.ppl?.g ?? 0, from: putAway(s) });
    const note = rec.n[key], label = nameOf(s);
    strip.push({ year: s.y, label, half: s.h ?? null, comp: comp(s.comp), pos: s.pos, champions: title, moved: Boolean(prev) && !same });
    seasons.push({ key, year: s.y, label, half: s.h ?? null, fin: s.fin, early: Boolean(!first && s.ppl && !s.ppl.done), club: comp(s.club), comp: comp(s.comp), pos: s.pos,
      champions: title,
      league: s.lg ? { p: s.lg[0], w: s.lg[1], d: s.lg[2], l: s.lg[3], gf: s.lg[4], ga: s.lg[5], pts: s.lg[6] } : null,
      results: r.res ? { value: { w: r.res.rec[0], d: r.res.rec[1], l: r.res.rec[2], gf: r.res.rec[3], ga: r.res.rec[4], over: r.over,
        cups: cupsWon.map(comp), lost: r.res.lost.map(comp), biggestWin: match(r.res.big), worstDefeat: match(r.res.bad) }, ...(r.again ? { again: true } : {}) } : r,
      ...people, milestones, note: note && (note.t || note.alt) ? { text: note.t, at: note.at, others: (note.alt ?? []).map((x) => ({ id: noteId(x), text: x.t, at: x.at })) } : null });
    prev = s;
  });
  // Each competition won once, under its latest name; league: as its champion.
  const won = new Map();
  for (const s of [...seasons].reverse()) {
    for (const [x, league] of [...(s.champions ? [[s.comp, true]] : []), ...(s.results?.value?.cups ?? []).map((c) => [c, false])]) {
      const had = won.get(x.id);
      if (had) had.n++; else won.set(x.id, { ...x, league, n: 1 });
    }
  }
  totals.sure = sure;                                          // the results of every season are known, to its last day
  const all = [...players.values()].map((p) => ({ name: p.name, club: [...p.at].sort((a, b) => b[1] - a[1])[0][0], games: p.games, goals: p.goals,
    rating: rate(p.points, p.games), exact: p.points / p.games }));
  const ranked = (by, of = all) => [...of].sort((a, b) => b[by] - a[by] || b.games - a.games || (a.name < b.name ? -1 : 1)).slice(0, HALL).map(({ exact, ...p }) => p);
  const goals = ranked('goals', all.filter((p) => p.goals));
  return { id: rec.id, name: rec.name, seen: rec.seen, newer: rec.v > VERSION, tip: shown?.tip ?? null, clubs: clubsOf(rec, path), strip, won: [...won.values()],
    seasons: seasons.reverse(), totals,
    hall: { games: ranked('games'), goals, rating: ranked('exact', all.filter((p) => p.games >= HALL_GAMES)), early, incomplete, unread },
    // Certain only when nobody can have more: neither a player gone from the save, nor the second with goals of a season
    // that lost him.
    best: goals.length && !unread.length && goals[0].goals > (goals[1]?.goals ?? 0) + lost ? { name: goals[0].name, goals: goals[0].goals } : null, wants };
}
