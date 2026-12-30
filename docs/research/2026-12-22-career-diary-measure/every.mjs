// Every club that finished a league, as if a human managed it all along: tables, matches and titles against the save.
import { openAsBlob } from 'node:fs'; import { openCareer } from '../../../web/career.js'; import { SaveReader } from '../../../web/savepieces.js';
const blob = await openAsBlob(process.argv[2]), c = await openCareer(blob), s = c.game.file.read('staff history.tmp'), v = new DataView(s.buffer, s.byteOffset, s.byteLength), by = new Map();
const at = (y, d) => y * 1000 + d;
for (let o = 0; o + 0x39 <= s.length; o += 0x39) { const y = v.getInt16(o + 2, true), d = v.getInt16(o, true); if (s[o + 0x0c] !== 10 || y < 2001) continue; const club = v.getInt32(o + 8, true), comp = v.getInt32(o + 0x0d, true), pos = v.getInt32(o + 0x15, true);
  const m = by.get(club) ?? by.set(club, new Map()).get(club), sum = d < 170; m.set(`${y}/${d}/${comp}`, { y: sum ? y - 1 : y, fin: [y, d], club, comp, pos, from: sum ? at(y - 1, 170) : at(y, 0), to: sum ? at(y, 170) : at(y + 1, 0) }); }
const r = await SaveReader.open(blob); await r.managers();
r.humans = [...by].map(([club, m], i) => ({ place: i, row: i, name: c.clubName(club), club, order: [], seasons: [...m.values()].sort((a, b) => at(...a.fin) - at(...b.fin)) }));
const t0 = Date.now(), { places, odd } = await r.look(), bad = [], champs = []; let n = 0, whole = 0;
for (const p of r.humans) for (const x of p.seasons) { n++; whole += x.whole; const league = r.matches.get(x.club).filter((m) => m.comp === x.comp && m.at >= x.from && m.at < x.to).length;
  if (x.lg && !x.none && league !== x.lg[0]) bad.push(`${p.name} ${c.compName(x.comp)} ${x.fin.join('/')} played ${x.lg[0]}, matches ${league}`); if (x.champ) champs.push(`${c.compName(x.comp)} ${x.fin.join('/')} ${p.name} (${x.pos})`); if (x.pos === 1 && !x.champ) champs.push(`   first, no title: ${c.compName(x.comp)} ${x.fin.join('/')} ${p.name}`); }
console.log(`${n} seasons, ${whole} whole tables, ${bad.length} whose matches differ from the table, ${odd.length} trophies unplaced, ${Date.now() - t0} ms`); console.log(bad.join('\n')); console.log(champs.sort().join('\n')); console.log(JSON.stringify(odd.slice(0, 8)));
