// Invented careers for the timeline's tests and pictures: seasons as story.js reads them (fromCareer, fromDiary), without a save.
// The people and the clubs are made up; the competitions are the game's own names, for their trophies.
export const PREM = { id: 7, name: 'English Premier Division' }, FIRST = { id: 8, name: 'English First Division' }, LIGA = { id: 40, name: 'Spanish First Division' };
export const FA = { id: 351, name: 'English FA Cup' }, LC = { id: 352, name: 'English League Cup' }, CL = { id: 300, name: 'European Champions Cup' }, COPA = { id: 360, name: 'Spanish Cup' };
export const NORBRIDGE = { id: 9101, name: 'Norbridge Town' }, ALMENDRAL = { id: 9102, name: 'Real Almendral' };

const goal = (us, them, opponent, home = true) => ({ us, them, opponent, home });
export function seasonOf(year, club, comp, pos, { won = [], lost = [], scorer = null, player = null, signing = null, sale = null, win = null, ...more } = {}) {
  const champion = pos === 1, fact = (x, key) => (x ? { name: x[0], [key]: x[1] } : null);
  return { ref: { year }, key: `${year}|${club.id}`, year, called: `${year}/${String(year + 1).slice(2)}`, half: null, endYear: year + 1, endDay: 131, club, comp, pos, champion,
    won: [...(champion ? [{ ...comp, league: true }] : []), ...won.map((x) => ({ ...x, league: false }))], lost, known: true,
    scorer: fact(scorer, 'goals'), most: scorer?.[1] ?? 0, player: fact(player, 'rating'), signing: fact(signing, 'fee'), sale: fact(sale, 'fee'), moves: true, win, matches: true, whole: true, ...more };
}
// Eight seasons at two clubs, with a year out of work between.
export const EIGHT = [
  seasonOf(2001, NORBRIDGE, FIRST, 6, { scorer: ['Paul Renshaw', 17], signing: ['Iker Zubeldia', 850000], win: goal(4, 0, 'Harwick Albion') }),
  seasonOf(2002, NORBRIDGE, FIRST, 2, { scorer: ['Paul Renshaw', 23], signing: ['Gareth Pryce', 1200000], sale: ['Alan Shaw', 400000], win: goal(5, 1, 'Marlow Vale') }),
  seasonOf(2003, NORBRIDGE, PREM, 14, { scorer: ['Mats Ekberg', 11], signing: ['Mats Ekberg', 4600000], sale: ['Paul Renshaw', 12500000], win: goal(3, 0, 'Eastmere') }),
  seasonOf(2004, NORBRIDGE, PREM, 7, { won: [LC], lost: [FA], scorer: ['Mats Ekberg', 19], signing: ['Dario Conti', 7200000], win: goal(7, 0, 'Harwick Albion') }),
  seasonOf(2005, NORBRIDGE, PREM, 1, { won: [FA], scorer: ['Mats Ekberg', 29], signing: ['Luis Amaro', 19500000], win: goal(5, 0, 'Penhallow') }),
  seasonOf(2006, NORBRIDGE, PREM, 1, { won: [CL, LC], scorer: ['Luis Amaro', 24], signing: ['Rui Falcão', 18000000], sale: ['Dario Conti', 11000000], win: goal(5, 1, 'Eastmere') }),
  seasonOf(2008, ALMENDRAL, LIGA, 9, { scorer: ['Óscar Lebrón', 14], signing: ['Emil Sørby', 3100000], win: goal(4, 1, 'Costa Brea') }),
  seasonOf(2009, ALMENDRAL, LIGA, 4, { won: [COPA], lost: [{ id: 301, name: 'UEFA Cup' }], scorer: ['Óscar Lebrón', 22], signing: ['Łukasz Żółtowski', 5400000], win: goal(5, 0, 'Peñarrubia') }),
];
// Six seasons that won nothing, with a promotion; and with nothing at all to tell but the places.
export const BARE = [6, 3, 15, 12, 9, 11].map((pos, i) => seasonOf(2001 + i, NORBRIDGE, i < 2 ? FIRST : PREM, pos, { scorer: ['Paul Renshaw', 12 + i], signing: ['Mats Ekberg', 900000 + i * 700000], win: goal(3 + (i === 4 ? 3 : 0), 0, 'Eastmere') }));
// n seasons, ten at a club, with the longest names we meet; every sixth ends with a cup, some with the league.
const LONG = ['Bartholomew Fitzgerald-Wiśniewska-Kowalczyk', 'Aleksandr Vyacheslavovich Ivanov', 'Şükrü Büyükçekmeceoğlu', 'Đorđe Živković-Šćepanović', 'Bjørn Ærøskøbing Åkerlund'];
const CLUBS = ['Borussia Mönchengladbach Amateure', 'Wolverhampton Wanderers', 'Deportivo de La Coruña', 'Gençlerbirliği', 'Zagłębie Sosnowiec', 'Zrinjski Čakovec'];
export const many = (n) => Array.from({ length: n }, (_, i) => seasonOf(2001 + i, { id: 9200 + Math.floor(i / 10) % 6, name: CLUBS[Math.floor(i / 10) % 6] }, PREM, 1 + ((i * 7 + 2) % 19),
  { won: i % 6 === 5 ? [FA] : i % 13 === 7 ? [CL, LC, { id: 353, name: 'English Charity Shield' }, { id: 329, name: 'European Super Cup' }] : [], lost: i % 9 === 4 ? [LC] : [],
    scorer: [LONG[i % 5], 11 + (i * 5) % 17], signing: [LONG[(i + 2) % 5], 1000000 + ((i * 37) % 23) * 1000000], win: goal(4 + (i * 3) % 4, i % 2, CLUBS[(i + 3) % 6], i % 3 > 0) }));
// Ten seasons at one club that won nearly all there is, every season: the picture's hardest career for a chat (the owner's own had this shape).
const SHIELD = { id: 353, name: 'English Charity Shield' }, SUPER = { id: 329, name: 'European Super Cup' }, WORLD = { id: 330, name: 'World Club Championship' };
export const TEN = Array.from({ length: 10 }, (_, i) => seasonOf(2001 + i, NORBRIDGE, PREM, i ? 1 : 2, { won: [FA, LC, SHIELD, ...(i > 1 ? [CL, SUPER] : []), ...(i > 3 ? [WORLD] : [])],
  scorer: ['Mats Ekberg', 21 + (i * 7) % 11], signing: ['Luis Amaro', 9000000 + i * 1500000], win: goal(5 + (i === 6 ? 4 : i % 3), 0, 'Eastmere') }));
