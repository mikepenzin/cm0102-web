// The parts of a saved game for "add leagues to a career", and where the game keeps a national team as a plain number.
// Clubs that are added go in before the national teams, so all of their numbers rise. The same work as savio.py, savemap.py
// and national_ids.py in tools/research/merge_leagues, which explain it; docs/research/2026-12-23-add-leagues-numbers.md.
import { SaveFile } from './savedit.js';
import { isMerged, joinMerged, splitMerged } from './pcsave.js';
import { NEGATIVE, NEWS, NONE, NUMBERS, PARTS, POINTER } from './leaguessites.js';

export const CLUB = 581, STAFF = 110;

// Little-endian numbers of a byte array. No bounds check but the array's own: a read past the end throws.
export const bytesOf = (b) => {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return { b, length: b.length, i4: (o) => v.getInt32(o, true), i2: (o) => v.getInt16(o, true), u2: (o) => v.getUint16(o, true), put4: (o, x) => v.setInt32(o, x, true), u1: (o) => b[o] };
};
export const joined = (list) => {
  const out = new Uint8Array(list.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of list) { out.set(x, o); o += x.length; }
  return out;
};
export const latin1 = (b, from = 0, to = b.length) => { let s = ''; for (let o = from; o < to; o += 8192) s += String.fromCharCode(...b.subarray(o, Math.min(to, o + 8192))); return s; };
export const text = (b, o, n = 51) => { let e = o; while (e < o + n && b[e]) e++; return latin1(b, o, e); };
export const range = (from, to, step = 1) => Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, k) => from + k * step);

// A saved game whose parts change size. A file inside a merged part (0.6.2 and later) has its own name here too.
export class Parts {
  constructor(file) {
    this.file = file instanceof SaveFile ? file : new SaveFile(file);
    this.inside = new Map();
    for (const m of this.file.members) if (isMerged(m.name)) for (const f of splitMerged(m.name, this.file.read(m.name))) this.inside.set(f.name, { part: m.name, data: f.data });
  }

  get names() { return [...this.file.members.map((m) => m.name), ...this.inside.keys()]; }

  has(name) { return this.inside.has(name) || this.file.has(name); }

  // The bytes as they are now: read only. copy gives bytes to change, which put takes back.
  get(name) { return this.inside.get(name)?.data ?? this.file.read(name); }

  copy(name) { return new Uint8Array(this.get(name)); }

  put(name, data) {
    const own = this.inside.get(name);
    if (own) {
      own.data = data;
      this.put(own.part, joinMerged([...this.inside].filter(([, f]) => f.part === own.part).map(([n, f]) => ({ name: n, data: f.data }))));
      return;
    }
    this.file.read(name);
    this.file.member(name).data = data; this.file.changed(name);
  }

  toBytes() { return this.file.toBytes(); }
}

// One spelling of a file's name: the game's own files have it in Latin-1, a packed copy in UTF-8 (read as Latin-1 here).
function plain(name) {
  if (/[^\0-\xff]/.test(name)) return name;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(name, (c) => c.charCodeAt(0))); } catch { return name; }
}

// The map that the engine writes beside a save (RECOMP_SAVE_MAP): which call wrote which bytes. { parts: Map(name: writes),
// whole: the parts that the save copied from a file }.
export function saveMap(bytes, save) {
  const handles = new Map(), logs = new Map(), parts = new Map(), whole = [];
  const endOf = (writes) => writes.reduce((n, w) => Math.max(n, w.at + w.size * w.count), 0);
  let now = null;
  for (const line of latin1(bytes).split('\n')) {
    if (!line) continue;
    const [a, b, ...rest] = line.split(' '), c = rest.join(' ');
    if (a === 'P') { now = { at: 0, writes: [] }; handles.set(b, now); logs.set(plain(c), [...logs.get(plain(c)) ?? [], now]); }
    else if (a === 'H') now = handles.get(b);
    else if (a === 'S') now.at = Number(b) + [0, now.at, endOf(now.writes)][Number(c)];
    else { const w = { at: now.at, site: parseInt(a, 16), size: Number(b), count: Number(c) }; now.writes.push(w); now.at += w.size * w.count; }
  }
  for (const name of save.names) {
    const writes = (logs.get(plain(name)) ?? []).filter((x) => x.writes.length).at(-1)?.writes;
    if (!writes) { whole.push(name); continue; }
    const last = new Map();
    for (const w of writes) {
      if (!(w.size * w.count)) continue;
      const had = last.get(w.at);
      if (had && had.size * had.count !== w.size * w.count) throw new Error(`${name}: writes overlap at ${w.at}`);
      last.set(w.at, w);
    }
    const flat = [...last.values()].sort((x, y) => x.at - y.at);
    flat.forEach((w, k) => { if (w.at !== (k ? flat[k - 1].at + flat[k - 1].size * flat[k - 1].count : flat[0].at)) throw new Error(`${name}: a gap or an overlap at ${w.at}`); });
    if (endOf(flat) !== save.get(name).length) throw new Error(`${name}: ${save.get(name).length} bytes, the map has ${endOf(flat)}`);
    parts.set(name, flat);
  }
  return { parts, whole };
}

// { first: the first national team's number (the count of clubs), count: how many }
export const nationalTeams = (save) => ({ first: Math.floor(save.get('club.dat').length / CLUB), count: Math.floor(save.get('nat_club.dat').length / CLUB) });

const COLUMNS = {
  news: (r, o) => (NEWS[r.i4(o)] ?? []).map((j) => 5 + 4 * j),
  history: (r, o) => [8, ...({ 6: [13], 3: [25, 29], 7: [29, 33] })[r.u1(o + 12)] ?? []],         // 0x86e0b0
};
const PATTERNS = PARTS.map(([name, how]) => [new RegExp(`^${name.split('*').map((x) => x.replace(/[.\\+?^${}()|[\]]/g, '\\$&')).join('.*')}$`, 's'), how]);

function columnsOf(b, at, size, count, how) {
  const out = [];
  for (let k = 0; k < count; k++) for (const c of typeof how === 'string' ? COLUMNS[how](b, at + k * size) : how) out.push(at + k * size + c);
  return out;
}

// The places of a save where the game writes a team as a plain number: [{ part, site, at: offsets }]. A call or a part that no table
// explains is an error: nothing may be moved on a guess.
export function teamNumbers(save, map) {
  const out = [], ids = new Set(), idOf = (n) => n.slice(0, -4).split('_').at(-1);
  for (const n of map.parts.keys()) if (plain(n).endsWith('.tmp')) ids.add(idOf(plain(n)));
  for (const [part, writes] of map.parts) {
    if (isMerged(part)) continue;                       // the files in it are listed themselves
    const b = bytesOf(save.get(part));
    for (const w of writes) {
      const how = NUMBERS.get(w.site);
      if (how && how[0] === w.size) out.push({ part, site: w.site, at: columnsOf(b, w.at, w.size, w.count, how[1]) });
      else if (!NONE.has(w.site) && !POINTER.has(w.site)) throw new Error(`${part}: written at 0x${w.site.toString(16)}, ${w.size} bytes a row`);
    }
  }
  for (const part of map.whole) {
    if (isMerged(part)) continue;
    const hit = PATTERNS.find(([p]) => p.test(part));
    if (!hit) {
      // a competition under a name it no longer has: the game reads `<name>_<number>.tmp` of the present name only
      if (part.endsWith('.tmp') && part.includes('_') && ids.has(idOf(part))) continue;
      throw new Error(`${part}: a part that the save did not write`);
    }
    if (!hit[1]) continue;
    const [at, size, how] = hit[1], b = bytesOf(save.get(part));
    if ((b.length - at) % size) throw new Error(`${part}: ${b.length} bytes, not in rows of ${size}`);
    out.push({ part, site: 0, at: columnsOf(b, at, size, (b.length - at) / size, how) });
  }
  return out;
}

// Map(part: Set of offsets) of the national teams kept as plain numbers (with a minus at the sites of NEGATIVE).
export function numberPlaces(save, map) {
  const { first, count } = nationalTeams(save), out = new Map();
  for (const { part, site, at } of teamNumbers(save, map)) {
    const b = bytesOf(save.get(part));
    for (const o of at) {
      const v = NEGATIVE.has(site) ? Math.abs(b.i4(o)) : b.i4(o);
      if (v >= first && v < first + count) { if (!out.has(part)) out.set(part, new Set()); out.get(part).add(o); }
    }
  }
  return out;
}

// Map(part: Set of offsets) of the national teams that the game holds as pointers: raised is a second save of the same career
// with their numbers `by` higher, and differs there and nowhere else.
export function pointerPlaces(save, raised, by = 1000) {
  const { first, count } = nationalTeams(save), out = new Map(), names = save.names;
  if (names.join('\n') !== raised.names.join('\n')) throw new Error('the save with raised ids has other parts');
  for (const name of names) {
    if (isMerged(name) || name.endsWith('.lng') || name === 'index.dat') continue;     // index.dat numbers teams its own way
    const x = bytesOf(save.get(name)), y = bytesOf(raised.get(name));
    if (x.length !== y.length) throw new Error(`${name}: the save with raised ids has another size`);
    for (let p = 0; p < x.length; p++) {
      if (x.b[p] === y.b[p]) continue;
      const q = [p, p - 1].find((o) => o >= 0 && o + 4 <= x.length && y.i4(o) - x.i4(o) === by && x.i4(o) >= first && x.i4(o) < first + count);
      if (q === undefined) throw new Error(`${name}: the save with raised ids differs at ${p}, and not by a team`);
      if (!out.has(name)) out.set(name, new Set());
      out.get(name).add(q); p = q + 3;
    }
  }
  return out;
}
