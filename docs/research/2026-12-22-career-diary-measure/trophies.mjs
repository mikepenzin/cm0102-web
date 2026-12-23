// Every trophy and lost final the reader gives any club, against the rows the game itself added: those not in the start database
// (club_comp_history.dat of the game's Data, matched by club names). node trophies.mjs <repository> <Data> <save> [<save> ...]
import { openAsBlob, readFileSync } from 'node:fs';
const root = process.argv[2], { openCareer } = await import(`${root}/web/career.js`), { SaveReader } = await import(`${root}/web/savepieces.js`);
const st = readFileSync(`${process.argv[3]}/club_comp_history.dat`), cl = readFileSync(`${process.argv[3]}/club.dat`), nm = (i) => i < 0 ? '' : cl.subarray(i * 581 + 4, i * 581 + 56).toString('latin1').replace(/\0.*/s, ''), H = 0x1a, k4 = (v, o) => [v.getInt32(o + 4, true), v.getUint16(o + 8, true), v.getInt32(o + 10, true), v.getInt32(o + 14, true)].join('|'), dv = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength), at = (y, d) => y * 1000 + d;
for (const f of process.argv.slice(4)) {
  const c = await openCareer(await openAsBlob(f)), sv = dv(st), old = new Set(); for (let o = 0; o + H <= st.length; o += H) old.add([sv.getUint16(o + 8, true), nm(sv.getInt32(o + 10, true)), nm(sv.getInt32(o + 14, true))].join('|'));
  const b = c.game.file.read('club_comp_history.dat'), v = dv(b), rows = []; let before = 0;
  for (let o = 0; o + H <= b.length; o += H) { const [comp, year, first, second] = k4(v, o).split('|').map(Number), db = old.has([year, c.clubName(first), c.clubName(second)].join('|')); if (year < 2001) before += db; rows.push({ comp, year, first, second, db }); }
  const s = c.game.file.read('staff history.tmp'), q = dv(s), by = new Map();
  for (let o = 0; o + 0x39 <= s.length; o += 0x39) { const y = q.getInt16(o + 2, true), d = q.getInt16(o, true); if (s[o + 0x0c] !== 10 || y < 2001) continue; const club = q.getInt32(o + 8, true), comp = q.getInt32(o + 0x0d, true), sum = d < 170;
    (by.get(club) ?? by.set(club, new Map()).get(club)).set(`${y}/${d}/${comp}`, { y: sum ? y - 1 : y, fin: [y, d], club, comp, pos: q.getInt32(o + 0x15, true), from: sum ? at(y - 1, 170) : at(y, 0), to: sum ? at(y, 170) : at(y + 1, 0) }); }
  const r = await SaveReader.open(await openAsBlob(f)); await r.managers();
  r.humans = [...by].map(([club, m], i) => ({ place: i, row: i, name: c.clubName(club), club, order: [], seasons: [...m.values()].sort((a, z) => at(...a.fin) - at(...z.fin)) }));
  const { odd } = await r.look(); let given = 0, same = 0, wrong = [], missed = [];
  const fx = c.fixtures();
  for (const p of r.humans) {
    const club = p.club, mine = rows.filter((x) => !x.db && (x.first === club || x.second === club)), got = [];
    for (const x of p.seasons) if (x.res) { for (const [comp] of x.res.won) got.push([comp, 1, x]); for (const [comp] of x.res.lost) got.push([comp, 0, x]); }
    given += got.length; const left = [...mine];
    for (const [comp, won, x] of got) { const fit = (y) => left.findIndex((z) => z.comp === comp && (z.first === club) === !!won && z.year === y), dbl = comp !== x.comp && rows.some((z) => z.db && z.comp === comp && (z.first === club) === !!won && z.year === x.y && fx.some((m) => m.comp === comp && m.at >= x.from && m.at < x.to && [m.home, m.away].sort().join() === [z.first, z.second].sort().join())), i = fit(x.y) >= 0 ? fit(x.y) : dbl ? -1 : fit(x.y + 1); const twin = i < 0 && comp !== x.comp && rows.find((z) => z.db && z.comp === comp && (z.first === club) === !!won && z.year >= x.y && z.year <= x.y + 1 && fx.some((m) => m.comp === comp && m.at >= x.from && m.at < x.to && [m.home, m.away].sort().join() === [z.first, z.second].sort().join())); if (twin) same++; else if (i < 0) wrong.push(`${p.name} ${won ? 'won' : 'lost'} ${c.compName(comp)} in ${x.y} (${x.pos}. of ${c.compName(x.comp)} ${x.fin.join('/')})`); else left.splice(i, 1); }
    for (const z of left) { const last = fx.filter((m) => m.comp === z.comp && [m.home, m.away].sort().join() === [z.first, z.second].sort().join()).at(-1);
      const w = last && p.seasons.find((x) => last.at >= x.from && last.at < x.to), own = p.seasons.some((x) => x.comp === z.comp); if (own && z.second === club) continue;   // second in the league: not a lost final
      if (w || !last) missed.push(`${p.name} ${z.first === club ? 'won' : 'lost'} ${c.compName(z.comp)} ${z.year} ${last ? `final ${last.year}/${last.day}` : 'no final match'}${own ? ' (own league)' : ''}`); }
  }
  console.log(`== ${f.replace(/.*real\//, '').replace('/user/samesave.sav', '')}: rows known from the start database before 2001 ${before} of ${rows.filter((x) => x.year < 2001).length}; 2001 rows ${rows.filter((x) => x.year === 2001).length}, database's ${rows.filter((x) => x.year === 2001 && x.db).length}; ${given} trophies and lost finals given, ${wrong.length} wrong, ${same} played with the database's result, ${missed.length} left out (${missed.filter((m) => /no final match/.test(m)).length} without a final match), odd ${odd.length}`);
  for (const x of wrong) console.log('  WRONG', x); for (const x of missed.filter((m) => !/no final match/.test(m)).slice(0, 25)) console.log('  left out', x);
}
