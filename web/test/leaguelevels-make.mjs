// Makes web/leaguelevels.js, the level of a country's leagues by their names, from the game's own data: the level of each competition in
// each season (docs/research/rules-0.6.0, as tools/seasons/make_rules.py gives it to the game) and the names it has in the seasons
// (tools/seasons/make_names.py). No level is read out of a name. `node web/test/leaguelevels-make.mjs` writes it;
// leaguelevels.test.js says when it is no longer what the data give.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { allNames } from './trophies-names.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), OUT = new URL('../leaguelevels.js', import.meta.url);
// Not a country's: the continents' competitions, whose "level" is their importance.
const NOT = new Set(['argentina', 'asia', 'con', 'conmebol', 'european', 'oceania', 'uefa', 'na', 'new']);
// Names of the original databases that no season's name leads to, each with a name of the same competition or, for a group, of its league.
const SAME = {
  'FA Premier League': ['English Premier Division'], 'Football League First Division': ['English First Division'], 'Football League Second Division': ['English Second Division'], 'Football League Third Division': ['English Third Division'],
  'Spanish Second Division B': [1, 2, 3, 4].map((n) => `Spanish Second Division B${n}`), 'Portuguese Second Division B': ['North', 'Central', 'South'].map((g) => `Portuguese Second Division B ${g}`),
  'Belgian Third Division': ['Belgian Third Division A', 'Belgian Third Division B'], 'Croatian Second Division': ['Croatian Second Division North'],
  'German Regional': ['West/Southwest', 'East', 'North', 'South'].map((g) => `German Regional Division ${g}`), 'Finnish First Division': ['Finnish First Division North', 'Finnish First Division South'],
  'Swedish Second Division': ['South Gotaland', 'North', 'East Svealand', 'East Gotaland', 'West Svealand', 'West Gotaland'].map((g) => `Swedish Second Division ${g}`),
};
export const countryOf = (file) => file.split('_')[0];

// { rows: [{ season, file, names: [long, short], level }], levels: { country: Map(name -> [levels]) } }. A save calls
// its past seasons by today's name, so a name has every level its competition had until then: with more than one, a move is told only when
// all of them say the same.
export function fromTheData() {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-levels-'));
  try {
    const table = (tool, coding) => {
      execFileSync('python3', ['-I', join(ROOT, 'tools/seasons', tool), '--out', join(dir, 'x.tsv')], { stdio: 'pipe' });
      const [head, ...rows] = new TextDecoder(coding).decode(readFileSync(join(dir, 'x.tsv'))).trimEnd().split('\n').slice(1).map((l) => l.split('\t'));
      return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
    };
    const at = new Map(), ever = new Map();
    for (const r of table('make_rules.py', 'utf-8')) {
      if (!/^[1-9]$/.test(r.tier)) continue;
      for (const f of r.comp_file.split(';')) if (!NOT.has(countryOf(f))) { at.set(`${f}|${r.season}`, +r.tier); ever.set(f, [...(ever.get(f) ?? []), [+r.season, +r.tier]]); }
    }
    const rows = [], levels = {}, names = new Map();
    const say = (file, name, season) => { const m = (levels[countryOf(file)] ??= new Map()); m.set(name, [...new Set([...(m.get(name) ?? []), ...ever.get(file).filter(([s]) => s <= season).map(([, l]) => l)])].sort()); };
    for (const r of table('make_names.py', 'latin1')) {
      if (!ever.has(r.file)) continue;
      const both = [...new Set([r.long, r.short])];
      for (const x of both) { say(r.file, x, +r.season); names.set(r.file, (names.get(r.file) ?? new Set()).add(x)); }
      if (at.has(`${r.file}|${r.season}`)) rows.push({ season: +r.season, file: r.file, names: both, level: at.get(`${r.file}|${r.season}`) });
    }
    // The name in the original database, of a competition whose later names are one file's. Where two countries have these later names
    // (Primera División), the country's word at the start says which: that of its other leagues.
    const words = {}, open = [];
    const byId = new Map();
    for (const { id, name } of allNames()) if (id !== null) byId.set(id, [...(byId.get(id) ?? []), name]);
    for (const [first, ...later] of byId.values()) {
      const files = later.length ? [...names].filter(([, had]) => later.every((x) => had.has(x))).map(([f]) => f) : [];
      if (new Set(files.map(countryOf)).size !== 1) { open.push([first, files]); continue; }
      for (const f of files) say(f, first, 2001);
      (words[countryOf(files[0])] ??= new Set()).add(first.split(' ')[0]);
    }
    for (const [first, files] of open) for (const f of files) if (words[countryOf(f)]?.has(first.split(' ')[0])) say(f, first, 2001);
    for (const [name, more] of Object.entries(SAME)) for (const m of Object.values(levels)) if (m.has(name)) for (const x of more) m.set(x, m.get(name));
    return { rows, levels };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export const fileOf = (levels) => `// The level of a country's leagues by name, 1 the top one: made by web/test/leaguelevels-make.mjs from the game's own rules and names of
// every season; don't edit. A name with two numbers was a league of either level.
const LEVELS = {
${Object.entries(levels).sort(([a], [b]) => (a < b ? -1 : 1)).map(([c, m]) => {
    const by = new Map();
    for (const [name, l] of m) by.set(l.join(), [...(by.get(l.join()) ?? []), name]);
    return `  ${c}: { ${[...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([l, list]) => `${/,/.test(l) ? `'${l}'` : l}: ${JSON.stringify(list.sort().join('|'))}`).join(', ')} },`;
  }).join('\n')}
};
const levels = Object.values(LEVELS).map((c) => new Map(Object.entries(c).flatMap(([l, names]) => names.split('|').map((n) => [n, l.split(',').map(Number)]))));

// How a club moved that was in league a and is in league b a year later: 'up', 'down', or null when the names don't say it for sure (not
// the game's, or the same words are two countries' or two levels' and they don't agree).
/** @param {{ name: string }} a @param {{ name: string }} b */
export function moveOf(a, b) {
  const ways = new Set(levels.filter((c) => c.has(a.name) && c.has(b.name)).flatMap((c) => c.get(a.name).flatMap((x) => c.get(b.name).map((y) => Math.sign(x - y)))));
  return ways.size !== 1 || ways.has(0) ? null : ways.has(1) ? 'up' : 'down';
}
`;
if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(OUT, fileOf(fromTheData().levels));
