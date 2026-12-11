// A rich year for the year story's checks (christmas-check.mjs): the page's career.js served with openCareer giving a
// stand-in career of several seasons (the fake save of career-fake.mjs has two short ones), so every slide has its
// data. Only the checks use it: the page itself reads real saves.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');

// Seasons as career.js review gives them (newest first, the running one first).
export const RICH = [
  { year: 2005, clubName: 'Liverpool', running: true },
  { year: 2004, clubName: 'Liverpool', record: { p: 52, w: 38, d: 8, l: 6, gf: 121, ga: 40 },
    trophies: [{ compName: 'English Premier Division', won: true }, { compName: 'European Champions Cup', won: true }, { compName: 'English FA Cup', won: false }],
    biggestWin: { us: 8, them: 0, opponent: 'Manchester United', compName: 'English Premier Division' },
    worstDefeat: { us: 0, them: 3, opponent: 'Arsenal', compName: 'English League Cup' },
    topScorer: { name: 'Maxim Tsigalko', goals: 41, apps: 38 }, playerOfSeason: { name: 'Steven Gerrard', apps: 36, rating: 8.21 },
    signing: { name: 'Maxim Tsigalko', fee: 18500000, from: 'Dinamo Minsk' }, sale: { name: 'Emile Heskey', fee: 9000000, to: 'Birmingham' } },
  { year: 2003, clubName: 'Liverpool', record: { p: 50, w: 33, d: 9, l: 8, gf: 98, ga: 41 },
    trophies: [{ compName: 'English Premier Division', won: true }, { compName: 'English FA Cup', won: true }, { compName: 'European Super Cup', won: true }],
    biggestWin: { us: 6, them: 1, opponent: 'Everton', compName: 'English Premier Division' },
    worstDefeat: { us: 1, them: 4, opponent: 'Chelsea', compName: 'English Premier Division' },
    topScorer: { name: 'Michael Owen', goals: 29, apps: 35 }, playerOfSeason: { name: 'Michael Owen', apps: 35, rating: 7.9 },
    signing: { name: 'Harry Kewell', fee: 7000000, from: 'Leeds' }, sale: null },
  { year: 2002, clubName: 'Watford', record: { p: 46, w: 25, d: 11, l: 10, gf: 70, ga: 44 },
    trophies: [{ compName: 'English Division One', won: true }],
    biggestWin: { us: 5, them: 0, opponent: 'Millwall', compName: 'English Division One' },
    worstDefeat: { us: 0, them: 3, opponent: 'Burnley', compName: 'English Division One' },
    topScorer: { name: 'Heidar Helguson', goals: 19, apps: 40 }, playerOfSeason: { name: 'Heidar Helguson', apps: 40, rating: 7.4 },
    signing: { name: 'Lloyd Doyley', fee: 250000, from: 'Fulham' }, sale: { name: 'Tommy Smith', fee: 1200000, to: 'Derby' } },
];

// The page's career.js, its openCareer giving the stand-in (a career of RICH, under the manager Mike P).
// delay: ms each save's reading takes (the story's loading, a slow device).
export async function richCareers(ctx, seasons = RICH, { delay = 0 } = {}) {
  const src = readFileSync(join(WEB, 'career.js'), 'utf8').replace('export async function openCareer(', 'async function openCareerSave(');
  const body = `${src}
const RICH = ${JSON.stringify(seasons)};
export async function openCareer() {
  await new Promise((ok) => setTimeout(ok, ${Number(delay) || 0}));
  return { managers: () => [{ id: 1, name: 'Mike P' }], seasons: () => RICH.map((s) => ({ year: s.year, clubName: s.clubName, running: Boolean(s.running) })),
    review: (id, year) => ({ ...RICH.find((s) => s.year === year && !s.running) }) };
}
void openCareerSave;
`;
  await ctx.route(/\/career\.js(\?.*)?$/, (r) => r.fulfill({ contentType: 'text/javascript', body }));
}
