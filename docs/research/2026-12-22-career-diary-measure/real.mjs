// The Career diary's facts on real saves of one career: node real.mjs <save> [<save> ...]   (never a player's save)
// Each season's mark in every save that has it; each fact against career.js; goals found; trophies not placed; the rule
// "every place from 1 to the last" over every league table of the save; players with two League records in a season.
import { openAsBlob } from 'node:fs';
import { basename, dirname } from 'node:path';
import { openCareer, partsOf } from '../../../web/career.js';
import { SaveReader } from '../../../web/savepieces.js';
import { keyOf } from '../../../web/diary.js';
void partsOf;
const marks = new Map();
for (const f of process.argv.slice(2)) {
  const label = `${basename(dirname(dirname(f)))}/${basename(f)}`, blob = await openAsBlob(f), r = await SaveReader.open(blob), look = await r.look();
  const list = look.places.flatMap((p) => p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) }))), people = (await r.read(list)).people, career = await openCareer(blob);
  console.log(`\n== ${label}: ${Math.round(blob.size / 2 ** 20)} MB, game date ${look.g}; trophies not placed: ${JSON.stringify(look.odd)}`);
  for (const p of look.places) {
    const manager = career.game.staff.count - 1 - p.place;
    for (const s of p.seasons) {
      const key = keyOf(s.y, s.mark), id = `${p.place}|${s.y}|${s.comp[0]}`, ppl = people.find((x) => x.place === p.place && x.key === key)?.ppl;
      if (!marks.has(id)) marks.set(id, new Map());
      marks.get(id).set(label, key);
      const cs = career.seasons(manager).find((x) => x.year === s.y), old = career.review(manager, s.y), diff = [];
      const same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diff.push(`${what}: ${JSON.stringify(a)} / career.js ${JSON.stringify(b)}`); };
      if (cs.comp === s.comp[0]) {
        same('club', s.club, [cs.club, cs.clubName]); same('league', s.comp[1], cs.compName); same('place', s.pos, cs.pos);
        same('results', s.res?.rec, [old.record.w, old.record.d, old.record.l, old.record.gf, old.record.ga]);
        same('won', s.res?.won.map((x) => x[1]).sort(), old.trophies.filter((x) => x.won).map((x) => x.compName).sort());
        same('lost', s.res?.lost.map((x) => x[1]).sort(), old.trophies.filter((x) => !x.won && x.comp !== s.comp[0]).map((x) => x.compName).sort());
        same('big', s.res?.big?.slice(0, 3), old.biggestWin ? [old.biggestWin.us, old.biggestWin.them, old.biggestWin.opponent] : undefined);
        same('in', ppl?.in, old.signing ? [old.signing.name, old.signing.fee, old.signing.from] : undefined);
        same('out', ppl?.out, old.sale ? [old.sale.name, old.sale.fee, old.sale.to] : undefined);
        const theirs = career.people(cs.club, s.y).players;
        same('players', ppl?.p.map((x) => [x[1], x[2], x[3], x[5]]) ?? [], theirs.map((x) => [x.name, x.apps, x.goals, x.mom]));
      } else diff.push('career.js has the other league of this season');
      console.log(` ${p.place} ${p.name} ${key} ${s.club[1]}, ${s.comp[1]} ${s.pos}${s.champ ? ' champions' : ''}, fin ${s.fin.join('/')}, whole ${s.whole}, over ${s.over}, ${s.none ? 'no results' : s.res.rec.join('-')},`
        + ` won ${s.res?.won.map((x) => x[1]).join('+') || '-'}, goals found ${ppl ? ppl.p.reduce((n, x) => n + x[3], 0) : '-'} of ${s.lg?.[4]}${ppl?.done ? ' done' : ''}${diff.length ? '\n     DIFFERS ' + diff.join('\n     ') : ''}`);
    }
  }
  // Every league table of the save.
  const file = career.game.file, h = file.read('club league history.tmp'), ix = file.read('club history.dat'), hv = new DataView(h.buffer, h.byteOffset, h.byteLength), iv = new DataView(ix.buffer, ix.byteOffset, ix.byteLength), tables = new Map();
  for (let c = 0; c < iv.getInt32(0, true); c++) for (let o = iv.getInt32(4 + c * 16, true), g = 0; o >= 0 && o + 25 <= h.length && g < 1000; g++) {
    const k = `${hv.getInt32(o, true)}|${hv.getInt16(o + 4, true)}`; tables.set(k, [...(tables.get(k) ?? []), hv.getInt8(o + 6) + 1]);
    if (o === iv.getInt32(8 + c * 16, true)) break;
    o = hv.getInt32(o + 21, true);
  }
  const bad = [...tables].filter(([, l]) => l.some((_, i) => !l.includes(i + 1) && i + 1 <= Math.max(...l)));
  const byYear = new Map(); for (const [k] of tables) byYear.set(k.split('|')[1], (byYear.get(k.split('|')[1]) ?? 0) + 1);
  console.log(` league tables ${tables.size}, with a gap ${bad.length}: ${bad.slice(0, 12).map(([k, l]) => `${career.compName(Number(k.split('|')[0])) || k} ${k.split('|')[1]} (${l.length} clubs, last ${Math.max(...l)})`).join('; ')}`);
}
console.log('\n== marks: one a season in every save that has it?');
for (const [id, m] of marks) console.log(id.padEnd(16), [...new Set(m.values())].length === 1 ? 'the same in' : 'DIFFERENT', m.size, 'saves', [...new Set(m.values())].join(' '));
