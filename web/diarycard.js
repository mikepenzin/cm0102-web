// A career as a picture to share (docs/superpowers/specs/2026-12-22-career-diary-design.md, section 7), with its text:
// 1200 x 675 in Season review's colours. career: what diarybook.js career() gives (diary.js careerView). Only what is on
// this list goes into it, and never a note: the years, the seasons, the manager, the last three clubs, the league titles
// and cups, the strip of places, the wins and the best scorer. What is not certain is left out: the cups and the wins
// while the results of a season are not known to its last day, the best scorer while another may have more.
import { language, t, tn } from './i18n.js';
import { createSharer, font, MARGIN, PICTURE, pictureFoot, pictureGround, pictureTrophies, SITE_URL } from './sharing.js';

export const ONE_ROW = 11, NO_YEARS = 40, SHOWN = 60;         // seasons: in one row; from which on no years; at most

const number = (n) => new Intl.NumberFormat(language() === 'en' ? 'en-GB' : language()).format(n);
// 2001/02: 01/02; a half of a season: the month it ended in, Dec 01.
const month = ([year, day]) => `${new Date(Date.UTC(year, 0, 1 + day)).toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { month: 'short', timeZone: 'UTC' })} ${String(year).slice(-2)}`;
const short = (s) => (s.half ? month(s.fin) : s.label.replace(/^\d\d/, ''));
const seasonsText = (n) => tn(n, { one: '{n} season', other: '{n} seasons' });
const yearsText = ([a, b]) => (a === b ? a : `${a} – ${b}`);

// What the picture and the text say of a career.
export function cardOf(career) {
  const all = career.seasons.filter((s) => !s.gap).reverse(), { totals } = career;
  const boxes = all.map((s, i) => ({ year: short(s), pos: s.pos, champions: s.champions,
    space: i > 0 && (s.club.id !== all[i - 1].club.id || s.year > all[i - 1].year + 1) }));
  const clubs = [...new Map([...career.clubs].reverse().map((c) => [c.id, c.name])).values()].reverse();     // each once, where it was last
  return { name: career.name, years: all.length ? [all[0].label, all.at(-1).label] : null, seasons: totals.seasons, hidden: all.length > SHOWN, boxes: boxes.slice(-SHOWN),
    clubs: clubs.slice(-3), more: Math.max(0, clubs.length - 3), titles: totals.titles, cups: totals.sure ? totals.cups : 0,
    wins: totals.sure ? totals.wins : null, best: career.best && { name: career.best.name, goals: career.best.goals } };
}
const clubsText = (card, by) => (card.more ? t('{clubs} and {n} more', { clubs: card.clubs.join(by), n: number(card.more) }) : null);

// The text that goes with the picture, and the title of its link.
export function careerText(career, url = SITE_URL) {
  const c = cardOf(career), n = c.clubs.length;
  const clubs = clubsText(c, ', ') ?? (n < 2 ? c.clubs.join('') : t('{clubs} and {club}', { clubs: c.clubs.slice(0, -1).join(', '), club: c.clubs[n - 1] }));
  const titles = c.titles ? tn(c.titles, { one: '{n} title', other: '{n} titles' }) : '', cups = c.cups ? tn(c.cups, { one: '{n} cup', other: '{n} cups' }) : '';
  const vars = { seasons: seasonsText(c.seasons), name: c.name, clubs };
  return [titles && cups ? t('🏆 {titles} and {cups} in {seasons}: {name} at {clubs}.', { titles, cups, ...vars })
    : titles || cups ? t('🏆 {trophies} in {seasons}: {name} at {clubs}.', { trophies: titles || cups, ...vars })
      : t('{seasons} in Championship Manager 01/02: {name} at {clubs}.', vars),
  t('Can you do better? Play Championship Manager 01/02 in your browser: {url}', { url })].join('\n');
}
export const careerTitle = (career) => `${career.name}, ${yearsText(cardOf(career).years)}`;

// The boxes of the strip: one row to ONE_ROW seasons, with a space where the club or a year changes; then two rows. The
// size of a box and of the space between two, so that a row fits: [{ x, y, box, tall, ...season }].
export function stripLayout(boxes, top) {
  const width = PICTURE.width - 2 * MARGIN;
  if (boxes.length <= ONE_ROW) {
    const box = 78, by = 10, spaces = boxes.filter((b) => b.space).length;
    const space = spaces ? Math.min(36, Math.floor((width - boxes.length * box - (boxes.length - 1) * by) / spaces)) : 0;
    let x = MARGIN;
    return boxes.map((b, i) => { x += (i ? by : 0) + (b.space ? space : 0); const at = x; x += box; return { ...b, x: at, y: top + 38, box, tall: box }; });
  }
  const a = Math.ceil(boxes.length / 2), step = Math.min(88, (width + 6) / a), box = Math.floor(step - 6), years = boxes.length < NO_YEARS;
  return boxes.map((b, i) => ({ ...b, x: MARGIN + (i % a) * step, y: top + 14 + (i < a ? 0 : years ? 83 : 68), box, tall: 56 }));
}

export function drawCareer(canvas, career) {
  const card = cardOf(career), ground = pictureGround(canvas), { c, fit } = ground, W = PICTURE.width, X = MARGIN, full = W - 2 * X;
  c.fillStyle = '#b9c6bf'; c.font = font(28, 500);
  if (card.years) c.fillText(yearsText(card.years), X, 75);
  const count = card.hidden ? t('{seasons}, the last {n} shown', { seasons: seasonsText(card.seasons), n: SHOWN }) : seasonsText(card.seasons);
  c.textAlign = 'right'; c.fillText(count, W - X, 75); c.textAlign = 'left';
  c.fillStyle = '#ffffff'; c.font = font(fit(card.name, 88, 800, full), 800); c.fillText(card.name, X, 178);
  const clubs = clubsText(card, ' · ') ?? card.clubs.join(' · ');
  c.fillStyle = '#d5e6dc'; c.font = font(fit(clubs, 36, 400, full), 400); c.fillText(clubs, X, 241);
  const trophies = [card.titles && tn(card.titles, { one: '{n} league title', other: '{n} league titles' }), card.cups && tn(card.cups, { one: '{n} cup', other: '{n} cups' })].filter(Boolean);
  if (trophies.length) pictureTrophies(ground, trophies.join(' · '), 276);
  const strip = stripLayout(card.boxes, 328), two = strip.length > ONE_ROW, years = strip.length < NO_YEARS;
  const place = (b) => (b.pos ? String(b.pos) : '–');
  // One size of letters for every place of the strip.
  const size = Math.min(...strip.map((b) => fit(place(b), two ? 26 : 38, 700, b.box - (two ? 4 : 8))));
  c.textAlign = 'center';
  for (const b of strip) {
    const mid = b.x + b.box / 2;
    c.fillStyle = b.champions ? '#e3b341' : 'rgba(255, 255, 255, 0.12)';
    c.beginPath(); c.roundRect(b.x, b.y, b.box, b.tall, 8); c.fill();
    c.fillStyle = b.champions ? '#1a1300' : '#ffffff';
    c.font = font(size, 700); c.fillText(place(b), mid, b.y + b.tall / 2 + size * 0.36);
    if (!years) continue;
    c.fillStyle = '#a9bdb2'; c.font = font(fit(b.year, two ? 15 : 19, 400, b.box), 400); c.fillText(b.year, mid, b.y + b.tall + (two ? 18 : 26));
  }
  c.textAlign = 'left';
  const line = [card.wins ? tn(card.wins, { one: '{count} win', other: '{count} wins' }, { count: number(card.wins) }) : '',
    card.best ? tn(card.best.goals, { one: '{name}, {n} league goal', other: '{name}, {n} league goals' }, { name: card.best.name }) : ''].filter(Boolean).join('  ·  ');
  if (line) { c.fillStyle = '#d5e6dc'; c.font = font(fit(line, 30, 400, full), 400); c.fillText(line, X, two ? 548 : 533); }
  pictureFoot(c);
  return canvas;
}

// The share part of the screens. Each takes the career shown. send(career, { still, onLink }): still(): the player still
// sees this picture (else a link that comes late is not used); onLink(url): show careerText(career, url). text(career):
// with the link once there is one. No name goes into the log, nor the link, which shows it.
export function createCareerShare({ log, toast }) {
  const share = createSharer({ log, toast, what: 'career', kind: 'career', linkInLog: false }), links = new Map();
  const keyOf = (career) => `${career.id}|${JSON.stringify(cardOf(career))}`;       // another picture: another link
  const item = (career, { still = () => true, onLink = () => {} } = {}) => {
    const key = keyOf(career), canvas = drawCareer(document.createElement('canvas'), career), lang = language();
    return { key, label: career.id, still, canvas: () => canvas, title: () => careerTitle(career), text: (url) => careerText(career, url),
      file: () => `${careerTitle(career).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')}.png`, fileTitle: () => t('My career in Championship Manager 01/02'),
      onLink(url) { links.set(`${key}|${lang}`, url); onLink(url); } };
  };
  const text = (career) => careerText(career, links.get(`${keyOf(career)}|${language()}`));
  return { draw: drawCareer, text, send: (career, how) => share.send(item(career, how)), save: (career) => share.save(item(career)),
    async copy(career) { await navigator.clipboard.writeText(text(career)); } };
}
