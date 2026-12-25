// The trophies of the game's competitions as small pictures, for the career diary (its seasons, the strip, the trophy
// cabinet). Drawn for this page: simple shapes of our own with the outline people know, no official logo and nothing copied.
// A competition without a shape of its own gets one by its kind in its country's colours: a shield (a league), a cup, a
// slim cup (a league cup) or a plate (a super cup). A file of its own, fetched when a career's trophies are shown.
//
// A picture is on a square of 48: a list of [colour, path] (filled), [colour, path, width] (a line) and
// { clip: path, in: [...] }. Paths are absolute (M L H V C Z; circles are made by dot()).

const SILVER = ['#f3f6f9', '#b7c3ce', '#8191a0'], GOLD = ['#ffe08c', '#e3ae35', '#b07f1b'], DARK = ['#59656f', '#404a53'], WOOD = ['#b97b42', '#8d5727'];
const GREEN = ['#43b98a', '#23815c'], RED = ['#e2574c', '#b3322a'], BLUE = ['#5a94e6', '#2f63b4'];

// The other side of a half: x becomes 48 - x.
const mirror = (d) => d.replace(/([MLCSHV])([^A-Z]*)/g, (_, c, rest) => {
  const n = rest.trim().split(/[\s,]+/).map(Number);
  return c + (c === 'V' ? n : n.map((v, i) => (c === 'H' || i % 2 === 0 ? 48 - v : v))).join(' ');
});
// Both halves of a shape, the right one in the darker tone; a line on both sides.
const both = ([light, dark], ...halves) => halves.flatMap((d) => [[light, d], [dark, mirror(d)]]);
const sides = (colour, width, d) => [[colour, d, width], [colour, mirror(d), width]];
const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const rect = (x, y, w, h) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
const poly = (...p) => `M${p.map((v, i) => (i % 2 ? `${v}` : `${i ? 'L' : ''}${v} `)).join('')}Z`;
const star = (x, y, r) => poly(...Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r; return [+(x + q * Math.sin(a)).toFixed(1), +(y - q * Math.cos(a)).toFixed(1)]; }).flat());
const ball = (x, y, r) => [['#ffffff', dot(x, y, r)], ['#2b343b', dot(x, y, r * 0.38)],
  ...[0, 1, 2, 3, 4].map((i) => { const a = (i * 2 * Math.PI) / 5, s = Math.sin(a), c = -Math.cos(a); return ['#2b343b', `M${+(x + s * r * 0.4).toFixed(1)} ${+(y + c * r * 0.4).toFixed(1)}L${+(x + s * r * 0.98).toFixed(1)} ${+(y + c * r * 0.98).toFixed(1)}`, r * 0.2]; })];
const disc = (tone, r) => [[tone[1], dot(24, 24, r)], { clip: rect(0, 0, 24, 48), in: [[tone[0], dot(24, 24, r)]] }];
const ringOf = (n, r, size, colours) => Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return [colours[i % colours.length], dot(+(24 + r * Math.sin(a)).toFixed(1), +(24 - r * Math.cos(a)).toFixed(1), size)]; });

// ---- Colours of a country ----
// Each gives what lies in a box (x, y, w, h).
const rows = (...c) => (x, y, w, h) => c.map((k, i) => [k, rect(x, y + (i * h) / c.length, w, h / c.length + (i < c.length - 1 ? 0.5 : 0))]);
const cols = (...c) => (x, y, w, h) => c.map((k, i) => [k, rect(x + (i * w) / c.length, y, w / c.length + (i < c.length - 1 ? 0.5 : 0), h)]);
const cross = (field, line, inner, at = 0.5) => (x, y, w, h) => {
  const t = Math.min(w, h) * (inner ? 0.3 : 0.22), bars = (k, s) => [[k, rect(x + w * at - s / 2, y, s, h)], [k, rect(x, y + h / 2 - s / 2, w, s)]];
  return [[field, rect(x, y, w, h)], ...bars(line, t), ...(inner ? bars(inner, t * 0.48) : [])];
};
const nordic = (field, line, inner) => cross(field, line, inner, 0.4);
const over = (ground, ...more) => (x, y, w, h) => [...ground(x, y, w, h), ...more.flatMap((m) => m(x, y, w, h, Math.min(w, h)))];
const sun = (k, r, dx = 0) => (x, y, w, h, s) => [[k, dot(x + w / 2 + dx * s, y + h / 2, s * r)]];
const moon = (k, ground) => over(rows(ground), sun(k, 0.3, -0.06), sun(ground, 0.23, 0.05));
const stars = (k, ...at) => (x, y, w, h, s) => at.map(([a, b, r]) => [k, star(x + w * a, y + h * b, s * r)]);
const saltire = (field, line) => (x, y, w, h) => [[field, rect(x, y, w, h)], [line, `M${x} ${y}L${x + w} ${y + h}M${x + w} ${y}L${x} ${y + h}`, Math.min(w, h) * 0.2]];
const W = '#f7f7f5';
const COLOURS = {
  arg: over(rows('#79b7e8', W, '#79b7e8'), sun('#f3b32f', 0.12)), aus: over(rows('#1f7a4d'), stars('#f7c843', [0.5, 0.45, 0.32])),
  aut: rows('#dd3a3e', W, '#dd3a3e'), bel: cols('#23272b', '#f7ce3e', '#e23b3f'),
  bra: over(rows('#22a05a'), (x, y, w, h) => [['#fadb3c', poly(x + w / 2, y + h * 0.1, x + w * 0.92, y + h / 2, x + w / 2, y + h * 0.9, x + w * 0.08, y + h / 2)]], sun('#2b57ad', 0.2)),
  chn: over(rows('#df3434'), stars('#f9d64a', [0.42, 0.42, 0.24], [0.74, 0.26, 0.09], [0.78, 0.56, 0.09])),
  cro: (x, y, w, h) => [[W, rect(x, y, w, h)], ...Array.from({ length: 16 }, (_, i) => i).filter((i) => ((i % 4) + (i >> 2)) % 2 === 0).map((i) => ['#dc3638', rect(x + ((i % 4) * w) / 4, y + ((i >> 2) * h) / 4, w / 4, h / 4)])],
  cze: over(rows(W, '#dc3a3f'), (x, y, w, h) => [['#2e5fa8', poly(x, y, x + w * 0.5, y + h / 2, x, y + h)]]),
  den: nordic('#d5353f', W), eng: cross(W, '#d92f3c'), fin: nordic(W, '#2b5cab'), fra: cols('#2d55b0', W, '#e23c44'), ger: rows('#23272b', '#de3131', '#f8cd3a'),
  gre: over(rows('#2f74c4', W, '#2f74c4', W, '#2f74c4'), (x, y, w, h) => cross('#2f74c4', W)(x, y, w * 0.45, h * 0.6)),
  hkg: over(rows('#d93434'), stars(W, [0.5, 0.48, 0.32])), idn: rows('#dc3a3a', W), ind: over(rows('#f49a3c', W, '#2c9551'), sun('#2f5fae', 0.1)),
  ire: cols('#25985c', W, '#f58f3b'), ita: cols('#22995a', W, '#d93a41'), jap: over(rows(W), sun('#d2303f', 0.27)),
  kor: over(rows(W), (x, y, w, h, s) => { const a = x + w / 2, b = y + h / 2, r = s * 0.28; return [['#2d5cad', dot(a, b, r)], ['#da3743', `M${a - r} ${b}a${r} ${r} 0 0 1 ${2 * r} 0Z`]]; }),
  lux: rows('#e4444c', W, '#59b8e6'), mas: over(rows('#d93a3f', W, '#d93a3f', W, '#d93a3f'), (x, y, w, h) => [['#28469b', rect(x, y, w * 0.55, h * 0.55)], ['#f8d13f', star(x + w * 0.3, y + h * 0.28, w * 0.16)]]),
  mex: over(cols('#1f8a57', W, '#d43b40'), sun('#9a6b38', 0.11)), ned: rows('#cf353c', W, '#2f58a8'), nir: over(cross(W, '#d92f3c'), stars(W, [0.5, 0.5, 0.16])), nor: nordic('#d5353f', W, '#28448f'),
  pol: rows(W, '#dc3452'), por: over(cols('#1f8a53', '#dc3434', '#dc3434'), (x, y, w, h, s) => [['#f8d341', dot(x + w * 0.36, y + h / 2, s * 0.17)]]),
  rsa: over(rows('#e0453a', W, '#3154ad'), (x, y, w, h) => [['#1f8f5e', rect(x + w * 0.3, y + h * 0.39, w * 0.7, h * 0.22)], ['#f9bf3b', poly(x, y + h * 0.08, x + w * 0.52, y + h / 2, x, y + h * 0.92)], ['#23272b', poly(x, y + h * 0.22, x + w * 0.34, y + h / 2, x, y + h * 0.78)]]),
  rus: rows(W, '#2f5fc0', '#dc3a34'), sco: saltire('#2568bb', W), sin: over(rows('#dc3a46', W), (x, y, w, h, s) => [[W, dot(x + w * 0.4, y + h * 0.25, s * 0.17)], ['#dc3a46', dot(x + w * 0.47, y + h * 0.25, s * 0.15)]]),
  spa: (x, y, w, h) => [['#d2333a', rect(x, y, w, h)], ['#f8cb39', rect(x, y + h * 0.27, w, h * 0.46)]], sui: cross('#da3530', W), swe: nordic('#2467ae', '#fbce3c'),
  tha: (x, y, w, h) => [['#d4373f', rect(x, y, w, h)], [W, rect(x, y + h * 0.18, w, h * 0.64)], ['#34397f', rect(x, y + h * 0.34, w, h * 0.32)]],
  tur: over(moon(W, '#dc3036'), stars(W, [0.74, 0.5, 0.11])),
  usa: over(rows('#cf3c4a', W, '#cf3c4a', W, '#cf3c4a'), (x, y, w, h) => [['#33508f', rect(x, y, w * 0.52, h * 0.6)], [W, star(x + w * 0.28, y + h * 0.31, w * 0.17)]]),
  wal: over(rows(W, '#22995a'), (x, y, w, h) => { const at = (a, b) => `${+(x + w * a).toFixed(1)} ${+(y + h * b).toFixed(1)}`; return [['#d5333a', `M${at(0.14, 0.4)}L${at(0.28, 0.28)}L${at(0.36, 0.42)}L${at(0.42, 0.44)}L${at(0.46, 0.16)}L${at(0.72, 0.3)}L${at(0.62, 0.46)}L${at(0.72, 0.52)}L${at(0.9, 0.34)}L${at(0.82, 0.62)}L${at(0.72, 0.64)}L${at(0.74, 0.82)}L${at(0.62, 0.64)}L${at(0.44, 0.62)}L${at(0.4, 0.82)}L${at(0.32, 0.56)}L${at(0.2, 0.5)}Z`]]; }),
  yug: rows('#2f55a5', W, '#d9363d'),
  // The confederations and the rest of the world.
  eur: over(rows('#2c56b5'), stars('#fbd23f', [0.5, 0.5, 0.2], [0.18, 0.5, 0.11], [0.82, 0.5, 0.11])), sam: rows('#f4c23a', '#3d7fd0', '#d9423f'), asi: over(rows('#c93a3a', '#f0b63a'), sun('#2f62b0', 0.17)),
  afr: rows('#2f9a57', '#f6cd3c', '#d8413b'), nca: cols('#2b57ad', W, '#2b9a63'), oce: over(rows('#1c8fb0'), stars(W, [0.3, 0.6, 0.13], [0.52, 0.32, 0.13], [0.74, 0.6, 0.13])),
  ara: rows('#23805a', W, '#2b3036'), cis: rows('#3f79c9', W, '#3f79c9'), wor: over(rows('#2f7fc2'), (x, y, w, h) => [['#3fae6b', poly(x + w * 0.12, y + h * 0.3, x + w * 0.42, y + h * 0.16, x + w * 0.5, y + h * 0.46, x + w * 0.3, y + h * 0.8)], ['#3fae6b', poly(x + w * 0.62, y + h * 0.28, x + w * 0.9, y + h * 0.36, x + w * 0.8, y + h * 0.7, x + w * 0.64, y + h * 0.6)]]),
};
// The states of Brazil, by a word of the name of their championship: the Paulista is not the Carioca.
const STATES = [[/Paulo|Paulista/, rows('#23272b', W, '#23272b', W, '#d9363d')], [/Rio |Rio$|Carioca/, over(rows('#4b8fd8', W, '#4b8fd8'), sun('#2c5aa8', 0.13))], [/Minas|Mineiro/, over(rows(W), (x, y, w, h) => [['#d9363d', poly(x + w / 2, y + h * 0.2, x + w * 0.8, y + h * 0.74, x + w * 0.2, y + h * 0.74)]])],
  [/Ga[uú]cho/, rows('#2a9a58', '#d9363d', '#f8cf3c')], [/Bahia|Baiano/, over(rows(W, '#d9363d', W, '#d9363d'), (x, y, w, h) => [['#2c5aa8', rect(x, y, w * 0.45, h * 0.5)]])], [/Goi[aá]/, rows('#2a9a58', '#f8cf3c', '#2a9a58', '#f8cf3c', '#2a9a58')],
  [/Pernambu/, over(rows('#2c5aa8', '#2c5aa8', W), stars('#f8cf3c', [0.5, 0.34, 0.2]))], [/Paran[aá]/, over(rows('#2a9a58'), (x, y, w, h) => [[W, poly(x, y, x + w * 0.4, y, x + w, y + h * 0.65, x + w, y + h, x + w * 0.6, y + h, x, y + h * 0.35)]], sun('#2c5aa8', 0.17))],
  [/Catarin/, over(rows('#d9363d', W, '#d9363d'), sun('#2a9a58', 0.16))], [/Paraense|Brazilian North State/, over((x, y, w, h) => [['#d9363d', rect(x, y, w, h)], [W, poly(x, y + h * 0.7, x + w, y, x + w, y + h * 0.3, x, y + h)]], stars('#2c5aa8', [0.5, 0.5, 0.15]))],
  [/Cearense|Northeast State/, over(rows('#2a9a58'), (x, y, w, h) => [['#f8cf3c', poly(x + w / 2, y + h * 0.1, x + w * 0.92, y + h / 2, x + w / 2, y + h * 0.9, x + w * 0.08, y + h / 2)]], sun(W, 0.17))], [/^(?!.*Sul-).*Mato-Grossense|Central State/, over(rows('#2c5aa8'), sun(W, 0.36), sun('#2a9a58', 0.25))],
  [/Maranhen/, rows('#d9363d', W, '#23272b', W, '#d9363d')], [/Amazonen/, rows(W, '#d9363d', W)], [/Piauien/, rows('#f8cf3c', '#2a9a58', '#f8cf3c', '#2a9a58')], [/Acrian/, (x, y, w, h) => [['#f8cf3c', rect(x, y, w, h)], ['#2a9a58', poly(x, y + h, x + w, y, x + w, y + h)]]],
  [/Potiguar/, rows('#2a9a58', W)], [/Paraiban/, cols('#23272b', '#d9363d', '#d9363d')], [/Alagoan/, cols('#d9363d', W, '#2c5aa8')], [/Sergipan/, rows('#2a9a58', '#f8cf3c', '#2a9a58', '#f8cf3c')], [/Brasiliense/, over(rows(W), (x, y, w, h) => [['#2a9a58', rect(x + w * 0.25, y + h * 0.28, w * 0.5, h * 0.44)], ['#f8cf3c', rect(x + w * 0.45, y + h * 0.28, w * 0.1, h * 0.44)]])],
  [/Capixaba/, rows('#4b8fd8', W, '#f08aa6')], [/Sul-Mato/, (x, y, w, h) => [['#2a9a58', rect(x, y, w, h)], [W, poly(x, y + h * 0.7, x + w * 0.7, y, x + w, y, x, y + h)], ['#4b8fd8', poly(x + w, y + h * 0.2, x + w, y + h, x + w * 0.2, y + h)]]], [/Tocantin/, (x, y, w, h) => [['#2c5aa8', rect(x, y, w, h)], [W, poly(x, y + h * 0.75, x + w * 0.75, y, x + w, y + h * 0.25, x + w * 0.25, y + h)], ['#f8cf3c', dot(x + w / 2, y + h / 2, w * 0.14)]]]];

// ---- The shapes ----
const SHIELD = 'M24 3C19 6.5 13 8 6 8V22C6 33.5 13 41 24 46C35 41 42 33.5 42 22V8C35 8 29 6.5 24 3Z', IN = 'M24 7C19.5 9.7 14.8 11 9.5 11.4V22C9.5 31.5 15 37.8 24 42.2C33 37.8 38.5 31.5 38.5 22V11.4C33.2 11 28.500 9.7 24 7Z';
const shadeOf = 'M24 0H48V48H24Z', SHADE = 'rgba(0, 0, 0, 0.13)';
const plinth = (tone, top, w = 9) => both(tone, `M24 ${top}H${24 - w + 1}V${top + 3}H${24 - w}V46H24Z`);

// The number or letter of a lower league, as lines around (0, 0).
const SIGNS = { 1: 'M-2.600 -3.400L0.600 -6V6', 2: 'M-3.500 -3.200C-3.200 -7 3.500 -7 3.500 -2.800C3.500 0 -1 2 -3.600 5.900H3.900', 3: 'M-3.300 -5.700H3.200L-0.500 -1.200C5 -1.200 4.700 5.800 0 5.800C-1.800 5.800 -3 5 -3.700 3.800', 4: 'M1.800 6V-6L-4 2.400H4.200', 5: 'M3.200 -5.800H-2.800L-3.200 -0.600C2 -2.700 4 0.300 3.700 2.500C3.200 6.300 -1.700 6.700 -3.800 4.200',
  A: 'M-4 6L0 -6L4 6M-2.500 2.200H2.500', B: 'M-3 -5.900V5.900H0.600C4.600 5.900 4.600 -0.300 0.600 -0.300H-3M0.400 -0.300C3.700 -0.300 3.700 -5.900 0.400 -5.900H-3', C: 'M3.700 -4C1.500 -7 -4 -6.500 -4 0C-4 6.500 1.500 7 3.700 4', D: 'M-3.200 -5.900V5.900H-0.800C5.300 5.900 5.300 -5.900 -0.800 -5.900Z' };
const moved = (d, dx, dy) => d.replace(/([MLCHV])([^A-Z]*)/g, (_, c, rest) => c + rest.trim().split(/\s+/).map((v, i) => +(+v + (c === 'H' || (c !== 'V' && i % 2 === 0) ? dx : dy)).toFixed(2)).join(' '));
const sign = (mark) => [...mark].map((ch, i) => ['#ffffff', moved(SIGNS[ch], 24 + (i - (mark.length - 1) / 2) * 10, 24), 2.8]);

const shield = (colours, mark, top) => { const tone = top ? GOLD : SILVER; return [[tone[1], SHIELD], { clip: 'M0 0H24V48H0Z', in: [[tone[0], SHIELD]] }, { clip: IN, in: [...colours(9, 7, 30, 36), [SHADE, shadeOf]] },
  ...(mark ? [['#20282e', mark.length > 1 ? 'M12 14.500H36C39.500 14.500 39.500 33.500 36 33.500H12C8.500 33.500 8.500 14.500 12 14.500Z' : dot(24, 24, 10.5)], ...sign(mark)] : [])]; };
const BOWL = 'M12 6C12 18 15.500 27 24 28C32.500 27 36 18 36 6Z';
const cup = (colours, tone = GOLD) => [...sides(tone[1], 3, 'M12.500 9C4 8 5 21 16 22.500'), ...both(tone, 'M24 27H20.500L21.500 33L18 38H24Z', 'M24 6H12C12 18 15.500 27 24 28Z'), { clip: BOWL, in: [...colours(12, 8.5, 24, 17), [SHADE, shadeOf], ...both(tone, 'M24 4H10V9.500H24Z')] },
  ...both(tone, 'M24 4.500H10.500V8.500H24Z'), ...both(DARK, 'M24 37.500H15.500V41H13.500V45.500H24Z'), [tone[0], rect(13.5, 41, 21, 1.6)]];
const slim = (colours) => [...both(SILVER, 'M24 3.500H14L17.500 28L20.500 31L20 36L16 40H24Z'), { clip: 'M14.700 9H33.300L31.700 21H16.300Z', in: [...colours(14.5, 9, 19, 12), [SHADE, shadeOf]] }, ...both(DARK, 'M24 39.500H15V45.500H24Z')];
const plate = (colours) => [...disc(SILVER, 21), ...ringOf(12, 17, 1.5, [SILVER[2]]), [SILVER[2], dot(24, 24, 13.2)], { clip: dot(24, 24, 12), in: [...colours(12, 12, 24, 24), [SHADE, shadeOf]] }];

const flagBelt = (k, d) => ({ clip: d, in: COLOURS[k](...{ ita: [12, 10, 24, 12] }[k] ?? [10, 14, 28, 8]) });
const OWN = {
  // Europe
  ucl: () => [...sides(SILVER[1], 3.2, 'M16.500 10.500C9 5 3 9 3.600 17C4.200 25 9.500 30 16.500 30.500'), ...both(SILVER, 'M24 4.500H14L16 10C17.800 13 17.500 16 16.500 19C14.500 25 15 31 19 35.500L20 38.500L16 43.500H24Z'), [SILVER[2], 'M16.200 10.500H31.800', 1.4], [SILVER[2], 'M19.500 37H28.500', 1.4]],
  uel: () => [...both(SILVER, 'M24 3H14.500L17 20L15 25L18.500 37H24Z'), [SILVER[2], 'M19.500 4L21 19M28.500 4L27 19', 1.3], [SILVER[2], 'M16.500 20.500H31.500M15.500 25H32.500', 1.5], [SILVER[2], 'M20.500 26L21.700 36M27.500 26L26.300 36M24 26V36', 1.3], ...both(['#f1d489', '#cf9f45'], 'M24 37H15.500V45.500H24Z'), ['#a9782a', rect(15.5, 40.4, 17, 1.3)]],
  uec: () => [...both(SILVER, 'M24 3H15L18.500 14L15.500 24L19 35H24Z'), ...sides('#2fae78', 1.6, 'M18 4L21.500 14L18.700 24L21.500 35'), [SILVER[2], 'M24 3V35', 1.2], ...both(DARK, 'M24 35H16V45H24Z'), ['#2fae78', rect(16, 38.5, 16, 2.2)]],
  ecw: () => [...sides(SILVER[1], 2.6, 'M16.500 14C9 11 8 22 17.500 25'), ...both(SILVER, 'M24 9C19 9 16.500 11 16 14C16 21 18 26 21.500 28.500L20 38L17 41H24Z'), ...both(SILVER, 'M24 3.500L21.500 5.500L22.500 9H24Z'), [SILVER[2], 'M16 14.500H32', 1.4], ...both(BLUE, 'M24 40.500H15.500V45.500H24Z')],
  usc: () => [...sides(SILVER[1], 2.4, 'M17 7.500C10.500 5.500 10.500 14 17.800 15'), ...both(SILVER, 'M24 4H16C16.300 15 18 24 22 27.500L21.500 36H24Z'), [SILVER[2], 'M20.500 5.500C20.500 14 21.500 21 23.500 26M27.500 5.500C27.500 14 26.500 21 24.500 26', 1.2], ...both(SILVER, 'M24 35.500H18V39H15V45.500H24Z'), [SILVER[2], 'M15.500 41.500H32.500', 1.4], [BLUE[0], star(24, 13, 4)]],
  int: () => cup(COLOURS.eur, SILVER),
  // The world
  icc: () => [...both(SILVER, 'M24 21C19 21 16 18 14.500 14L12.500 15C14 23 18 26 20.500 28L18 40H24Z'), [SILVER[2], 'M20.700 29L27.600 39.500M27.300 29L20.400 39.500', 1.5], ...ball(24, 11.5, 8.5), ...both(DARK, 'M24 39.500H14.500V45.500H24Z'), [GOLD[1], rect(14.5, 41.5, 19, 1.8)]],
  cwc: () => [...sides(SILVER[1], 2.8, 'M20 42C22 34 9.500 27 11 13'), ...sides(SILVER[0], 2, 'M23 42C22.500 34 16.500 31 16 26'), [GOLD[1], dot(24, 16, 12)], { clip: dot(24, 16, 12), in: [[GOLD[0], rect(12, 4, 12, 24)], [GOLD[2], 'M12 16H36M24 4C15 10 15 22 24 28C33 22 33 10 24 4M14 10H34M14 22H34', 1.3]] }, ...both(DARK, 'M24 40.500H16V45.500H24Z')],
  fic: () => [[GOLD[1], 'M24 3.500C10 4 7 17 11 25C14 31 20 33 21 40', 3.2], [SILVER[1], 'M24 3.500C38 4 41 17 37 25C34 31 28 33 27 40', 3.2], ...ball(24, 17.5, 8.2), ...both(DARK, 'M24 39.500H15.500V45.500H24Z')],
  wcp: () => [...both(GOLD, 'M24 18C19 17 15.500 13 14.500 11C13.500 19 19.500 22 18.500 29L17 36H24Z'), [GOLD[2], 'M29.500 16C31 22 25 24 25.500 35M18.500 17C20 21 23.500 23 22.500 29', 1.4], [GOLD[1], dot(24, 11.5, 8.8)], { clip: dot(24, 11.5, 8.8), in: [[GOLD[0], rect(15, 2, 9, 19)], [GOLD[2], 'M17 8C21 6 22 12 26 10C29 9 30 13 33 12M17 15C21 13 24 18 29 16', 1.4]] }, ...both(GOLD, 'M24 36H16V45.500H24Z'), [GREEN[1], rect(16, 38, 16, 2)], [GREEN[1], rect(16, 41.8, 16, 2)]],
  euro: () => [...sides(SILVER[1], 2.8, 'M16.500 8.500C8.500 6 8 19 15.500 24'), ...both(SILVER, 'M24 4H14.500L16.500 9C18 13 14.500 17 14.500 23C14.500 30 18.500 34 20.500 36L16 45.500H24Z'), [SILVER[2], 'M16.500 9.500H31.500M20 36.500H28', 1.4], [BLUE[0], star(24, 22, 5)]],
  // South America
  lib: () => [[SILVER[2], 'M24 2V8', 2.2], [SILVER[0], dot(24, 3.5, 1.9)], ...sides(SILVER[1], 2, 'M16.500 11.500C11.500 10.500 12 17.500 18 18.500'), ...both(SILVER, 'M24 7.500C19 7.500 16 9 16 11.500C16 17 19.500 20.500 22 21.500L21 25H24Z'), [SILVER[2], 'M16.500 12H31.500', 1.3], ...both(WOOD, 'M24 24.500H17V31H14.500V38H12V46H24Z'), ...[[24, 28], [19.5, 34.5], [28.5, 34.5], [24, 34.5], [16.5, 42], [21.5, 42], [26.5, 42], [31.5, 42]].map(([x, y]) => [SILVER[0], rect(x - 1.5, y - 1.7, 3, 3.4)])],
  sud: () => [...sides(BLUE[0], 3, 'M21.500 38C22 29 10 25 12.500 11'), ...sides(SILVER[0], 2.2, 'M23.500 38C23.500 32 17 29 16 24'), ...ball(24, 14, 9.5), ...both(DARK, 'M24 38H16V45.500H24Z')],
  rec: () => [...both(GOLD, 'M24 17C18 17 14 14 11 9C11 20 16 26 21 28L19.500 38H24Z'), ...ball(24, 11, 7.5), ...both(BLUE, 'M24 38H15V45.500H24Z')],
  acl: () => [[GOLD[1], 'M24 34C8 28 7 12 13 4', 3], [GOLD[2], 'M24 34C40 28 41 12 35 4', 3], ...both(SILVER, 'M24 7H16.500C16.500 17 18.500 25 22.500 28L22 36H24Z'), [SILVER[2], 'M17 12H31', 1.4], ...both(DARK, 'M24 35.500H15.500V45.500H24Z'), [GOLD[1], rect(15.5, 39.5, 17, 1.8)]],
  // England
  epl: () => [...sides(GOLD[1], 2.8, 'M15.500 17.500C7 15.500 7.500 27 17 29.500'), ...both(SILVER, 'M24 14.500H14.500C14.500 22 16.500 28.500 21 32L20 36H24Z'), [SILVER[2], 'M15 19H33', 1.4], ...both(GOLD, 'M24 2.500L20.700 7.500L15.500 4.500L17 13.500H24Z'), ['#7a4fc0', dot(24, 10.3, 1.5)], ...both(SILVER, 'M24 35.500H17V38H24Z'), ...both(GREEN, 'M24 38H14.500V45.500H24Z'), [SILVER[0], rect(14.5, 40.8, 19, 1.7)]],
  efl: () => [[SILVER[1], dot(24, 4.8, 2.3)], ...sides(SILVER[1], 2.6, 'M15.500 15.500H9V23.500L17.500 27.500'), ...both(SILVER, 'M24 7C20 7.500 16.500 9.500 15.500 13H24Z', 'M24 14H14C14.500 23 17 28.500 21.500 31L20 36.500H24Z'), [SILVER[2], 'M14.500 18.500H33.500', 1.3], ...both(['#f39a3e', '#cf6f1d'], 'M24 36H14.500V39H12.500V45.500H24Z'), [SILVER[0], rect(20, 40, 8, 3.6)]],
  fac: () => [[SILVER[0], dot(24, 4, 2.1)], ...sides(SILVER[1], 2.8, 'M15.500 15C5.500 11.500 5 23.500 11.500 24C15.500 24.300 16.500 26.500 19 28.500'), ...both(SILVER, 'M24 5.500C22.500 8.500 18 8 16.500 12.500H24Z', 'M24 13.500H15C15 22 17.500 28 21.500 30.500L21 33L18 35.500H24Z'), [SILVER[2], 'M15.500 17.500H32.500', 1.4], ...both(DARK, 'M24 35H15V46H24Z'), [SILVER[0], rect(15, 37.2, 18, 2)], [SILVER[1], rect(15, 41.4, 18, 2)]],
  lgc: () => [...sides(SILVER[1], 3, 'M13.500 11.500C2.500 9.500 3 26.500 16.500 27'), ...both(SILVER, 'M24 8.500H12.500C12 20 15 28.500 21.500 30.500L20.500 34.500L17 38H24Z'), [SILVER[2], 'M20 11.500C18.500 22 21 27.500 24 27.500C27 27.500 29.500 22 28 11.500', 3], [SILVER[0], 'M20 11.500C18.500 22 21 27.500 24 27.500C27 27.500 29.500 22 28 11.500', 1.2], ...both(DARK, 'M24 37.500H14.500V45.500H24Z'), [SILVER[1], rect(14.5, 40.5, 19, 1.9)]],
  shd: () => [...disc(SILVER, 21.5), [SILVER[2], dot(24, 24, 17.5), 1.3], ...ringOf(16, 14.3, 1.1, [SILVER[2]]), [SILVER[2], dot(24, 24, 10.5), 1.3], ...disc([SILVER[0], '#d3dbe2'], 7), [SILVER[2], 'M24 18.500V29.500M19 21L29 27M29 21L19 27', 1.3], [SILVER[0], dot(24, 24, 2.6)]],
  // Scotland
  sfa: () => [[SILVER[0], dot(24, 3.7, 1.8)], ...sides(SILVER[1], 2.4, 'M17.500 13C10 8 7 18.500 12.500 23.500C14.500 25.500 16 27 18.500 27.500'), ...both(SILVER, 'M24 5C21.500 8 19 8 18 11.500H24Z', 'M24 12.500H17C18.500 17 15.500 20 16.500 25C17 28 19.500 30.500 21.500 31.500L19.500 35H24Z'), [SILVER[2], 'M17 21.500H31', 1.3], ...both(['#3b7fd6', '#235ba8'], 'M24 34.500H15.500V45.500H24Z'), { clip: rect(20, 36.7, 8, 6.6), in: saltire('#235ba8', '#ffffff')(20, 36.7, 8, 6.6) }],
  slc: () => [...sides(SILVER[1], 2.8, 'M14 13.500C5 11.500 5 26 16.500 26.500'), ...both(SILVER, 'M24 10.500H13C13 20.500 15.500 28 21.500 30L20.500 34L17 37.500H24Z'), [SILVER[2], 'M20.500 13C19 22 21.500 26.500 24 26.500C26.500 26.500 29 22 27.500 13', 2.8], [SILVER[0], 'M20.500 13C19 22 21.500 26.500 24 26.500C26.500 26.500 29 22 27.500 13', 1.1], ...ball(24, 6.5, 4.5), ...both(['#3b7fd6', '#235ba8'], 'M24 37H14.500V45.500H24Z')],
  // Germany
  bun: () => [...disc(SILVER, 21.5), [SILVER[2], dot(24, 24, 15.7), 1.3], ...ringOf(10, 18.500, 1.9, ['#2f9d6b', '#d9a42f']), ...ringOf(24, 12.8, 0.7, [SILVER[2]]), [SILVER[2], dot(24, 24, 9.6), 1.3], ...ringOf(5, 7, 1.2, ['#2f9d6b']), [GOLD[1], dot(24, 24, 3.6)], ['#2f9d6b', dot(24, 24, 2)]],
  dfb: () => [...both(GOLD, 'M24 3.500H13C13.500 13 16.500 20 20.500 23.500L18.500 26.500L21 29.500L20 36L16.500 40H24Z'), [GOLD[2], 'M18.500 5C19 12 20.500 18 22.500 22.500M29.500 5C29 12 27.500 18 25.500 22.500M24 5V22.500', 1.3], [GOLD[2], 'M19 26.500H29', 1.6], ...both(GOLD, 'M24 39.500H14.500V45.500H24Z'), ...[17.5, 21.8, 26.200, 30.5].map((x) => ['#259a63', dot(x, 42.5, 1.35)]), ...[16.5, 24, 31.5].map((x) => ['#259a63', dot(x, 7.500, 1.5)])],
  // Italy
  scu: () => [{ clip: 'M24 11C20 11 18.500 8 13 8C12 11 9.500 12 7.500 12C7.500 28 11 39 24 46C37 39 40.500 28 40.500 12C38.500 12 36 11 35 8C29.500 8 28 11 24 11Z', in: [[GOLD[1], rect(0, 0, 48, 48)], [GOLD[0], rect(0, 0, 24, 48)]] },
    { clip: 'M24 14C20 14 18 11.300 14.800 11.200C13.700 13.600 12 14.500 10.500 14.900C11 28 14 36.500 24 42.500C34 36.500 37 28 37.500 14.900C36 14.500 34.300 13.600 33.200 11.200C30 11.300 28 14 24 14Z', in: [...COLOURS.ita(10.5, 11, 27, 32), [SHADE, shadeOf]] }, [GOLD[0], star(24, 5.3, 4.8)]],
  cit: () => [...both(GOLD, 'M24 8H8.500C10 18.500 15.500 25 21.500 27L21 34L16 38H24Z'), [GOLD[2], 'M9 11.500H39', 1.5], ['#22995a', dot(24, 18, 6.6)], [W, dot(24, 18, 4.5)], ['#d93a41', dot(24, 18, 2.4)], ...both(GREEN, 'M24 37.500H15V45.500H24Z'), [GOLD[1], rect(15, 40.7, 18, 1.7)]],
  // Spain
  lal: () => [...sides(SILVER[1], 2.8, 'M16 9C7.500 4 5 17.500 12.500 22C15 23.500 16.500 25 18.500 27'), ...both(SILVER, 'M24 5H14.500L16.500 11C14 17 15 25 20.500 30L19.500 36L15.500 41H24Z'), { clip: 'M15.700 13.500H32.300L33 22.500H15Z', in: COLOURS.spa(14, 13.5, 20, 9) }, ...both(SILVER, 'M24 40H14.500V45.500H24Z'), [SILVER[2], 'M15 42.800H33', 1.3]],
  cdr: () => [...both(SILVER, 'M24 5H9.500C11 16 15 24.500 21 27.500L20 33L15 37H24Z'), [SILVER[2], 'M10 8.500H38M14.500 20.500H33.500', 1.4], ...sides('#d2333a', 3, 'M12.500 11C5 13 6 22 9.500 31'), ...sides('#f8cb39', 1.2, 'M12.500 11C5 13 6 22 9.500 31'), [GOLD[1], 'M20.500 14.500L19.500 10.500L22 12.200L24 9.500L26 12.200L28.500 10.500L27.500 14.500Z'], ...both(SILVER, 'M24 36.500H14V45.500H24Z'), [SILVER[2], 'M14.500 40.500H33.500', 1.4]],
  // France
  hex: () => [{ clip: 'M0 0H24V48H0Z', in: [[SILVER[0], poly(24, 2.5, 43, 13.200, 43, 34.8, 24, 45.5, 5, 34.8, 5, 13.2)]] }, { clip: 'M24 0H48V48H24Z', in: [[SILVER[1], poly(24, 2.5, 43, 13.2, 43, 34.8, 24, 45.5, 5, 34.8, 5, 13.2)]] }, ['#22303f', poly(24, 9.5, 36.700, 16.8, 36.7, 31.200, 24, 38.5, 11.3, 31.2, 11.3, 16.8)], [GOLD[1], dot(24, 24, 8.5)], { clip: 'M0 0H24V48H0Z', in: [[GOLD[0], dot(24, 24, 8.5)]] }, [GOLD[2], dot(24, 24, 2.8)], [GOLD[2], 'M24 15.500V21M16 21.500L21.400 23M32 21.500L26.600 23M19 31L22.300 26.500M29 31L25.700 26.500', 1.3]],
  cdf: () => [...both(SILVER, 'M24 3.500H12.500C13 12 16.500 18 17.500 24C18 28 19.500 30 21 32H24Z'), [SILVER[2], 'M17 4.500C17.500 13 20.500 19 21.500 31M31 4.500C30.500 13 27.500 19 26.500 31', 1.3], { clip: 'M16.500 18.500H31.500L30.200 25.500H17.800Z', in: COLOURS.fra(16.5, 18, 15, 8) }, ...both(['#c9c2b4', '#a0978a'], 'M24 31.500H16.500V37H13V45.500H24Z'), ['#7e766a', rect(13, 40.500, 22, 1.4)]],
  // Holland
  ere: () => [...disc(SILVER, 21.5), ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const a = (i * Math.PI) / 3 + 0.52, x = 24 + 15.5 * Math.sin(a), y = 24 - 15.5 * Math.cos(a); return [[i % 2 ? '#2f58a8' : '#d23a40', poly(...[[-3, -3.6], [3, -3.6], [3, 0.6], [0, 3.8], [-3, 0.6]].flatMap(([p, q]) => [+(x + p).toFixed(1), +(y + q).toFixed(1)]))]]; }), [SILVER[2], dot(24, 24, 9.7), 1.3], ...ball(24, 24, 7)],
  knv: () => [[GOLD[0], dot(24, 4, 2)], ...sides(SILVER[1], 2.6, 'M15.500 15C7 14 8 26 17.500 27'), ...both(SILVER, 'M24 5.500C20 7 16.500 9 15.500 12.500H24Z', 'M24 13.500H14.500C14.500 22 16.500 28.500 21 31L20 37H24Z'), ['#f0842c', 'M14.800 17.500H33.200L32.500 22H15.500Z'], ...both(DARK, 'M24 36.500H15V45.500H24Z'), ['#f0842c', rect(15, 40, 18, 2)]],
  jcs: () => [...disc(SILVER, 21.5), [SILVER[2], dot(24, 24, 18), 1.3], ['#f0842c', dot(24, 24, 14)], ['#ffffff', dot(25.5, 15.2, 2.6)], ['#ffffff', 'M25 18.500L22.500 25.500L18.500 28.500L16.500 33.500M22.500 25.500L28 28.500L29.500 34M19 20.500L25 19.500L30.500 22', 2.7], ['#ffffff', dot(33, 32.500, 2)]],
  // Japan: a round plate, as the champions there lift one
  jl1: () => [...disc(SILVER, 21.5), [SILVER[2], dot(24, 24, 17.2), 1.3], ...ringOf(18, 19.300, 0.9, [SILVER[2]]), ['#d2303f', dot(24, 24, 9)], [GOLD[0], star(24, 24, 6)]],
};

// ---- Which one ----
// The game's competitions by their number in the save (club_comp.dat): place:kind, *n: so many in a row. The number stays when
// a season gives the competition another name (Division 1, Ligue 1). 1: a top league, 2: a lower one, c: a cup, l: a league cup,
// s: a super cup. A name alone: a shape of its own.
const BY_ID = `bel:1 bel:2*3 den:1 den:2*2 epl efl eng:2*2 hex fra:2*4 bun ger:2*5 ere ned:2 scu ita:2*6 usa:1 usa:2*2 sco:1 sco:2*3 swe:1 swe:2*7 por:1 por:2*5 lal spa:2*5
lib sam:s sam:c rec asi:c arg:1 arg:2 bra:1 bra:1*2 bra:c jl1 jap:c*2 wor:c bra:1*2 bra:2*6 jap:s jap:2*3 arg:2*2 wor:c arg:2 sam:c usa:2 ger:l sam:c eng:2 eng:c eng:l fra:s swe:2 spa:2 por:s jap:2 sco:l jcs spa:2
cwc ger:2 por:2 bel:2 swe:2 oce:c acl asi:s afr:c fin:c fin:1 fin:2*4 ire:1 ire:2 ire:l ire:c ire:s ire:2*9 pol:1 pol:2*2 pol:l pol:c cro:1 cro:2*2 cro:c gre:c gre:1 gre:2*2 cro:2*5 aus:1 cro:2*2 nir:1 nir:2*2 nir:c nir:l nir:s nir:c nir:s
aus:2*5 tur:2*6 tur:c tur:1 cis:c rus:1 rus:2*8 wal:c wal:1 wal:2 wal:c wal:l rus:c ire:c ita:s gre:s chn:1 chn:2*2 cro:s pol:s sam:c chn:2 rsa:1 rsa:2 afr:c*2 afr:s cze:1 cze:2 yug:1 yug:2*2 den:2 chn:c chn:s mex:1 mex:2*3 mex:c sam:c
cze:c cze:2*8 kor:1 kor:c kor:l kor:s kor:c kor:2*3 yug:c rsa:2*2 rsa:c*2 rsa:l rsa:s rsa:2 aut:1 aut:2 aut:s aut:2 aut:c sui:1 sui:2*2 sui:c
bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:1 bra:2 bra:c*7 nir:2*4 aus:2*4 tur:2*9 fin:2*4 ire:2 ire:c*2 ire:s*2 ire:c*8 swe:2 jap:2 ita:2 wor:1 nor:1 nor:2*9
icc ucl ecw uel usc int bel:s bel:c bel:l den:c cdf fra:l dfb knv cit ita:c ita:s usa:c nca:c*2 nor:c nor:2 por:c cdr spa:s swe:c fac lgc shd eng:l sfa slc wor:2 eng:2*3 lux:1 lux:c lux:2 idn:1 idn:2*3 sin:1 sin:c sin:2*2 sin:c wor:c ara:c*3 ara:s asi:c
hkg:1 hkg:2 hkg:c hkg:l hkg:c hkg:s*2 ind:1 ind:2*2 ind:c ind:s ind:2*2 mas:1 mas:2 ind:2 hkg:2*2 ind:2*3 tha:1 ind:2*5 mas:c mas:s mas:c ind:2*2 kor:c yug:2*4 swe:2*12 bel:2*4`
  .split(/\s+/).flatMap((k) => { const [key, n = 1] = k.split('*'); return Array(+n).fill(key); });

// By name: what the later seasons and changing rules add, and the famous ones in a database that numbers them otherwise.
const BY_NAME = [
  [/^UEFA Champions League$|^European (Champions('|s)? )?Cup$/, 'ucl'], [/^UEFA (Cup|Europa League)$/, 'uel'], [/^UEFA (Europa )?Conference League$/, 'uec'], [/^(UEFA|European) Super Cup$/, 'usc'], [/Cup Winners'? Cup$/, (n) => (/Asian/.test(n) ? 'asi:c' : /African/.test(n) ? 'afr:c' : /Arab/.test(n) ? 'ara:c' : /CONCACAF/.test(n) ? 'nca:c' : 'ecw')], [/^UEFA Intertoto Cup$/, 'int'],
  [/^Intercontinental Cup$/, 'icc'], [/^FIFA Club World/, 'cwc'], [/^FIFA Intercontinental Cup$/, 'fic'], [/Copa Libertadores/, 'lib'], [/^Copa Sudamericana$/, 'sud'], [/Recopa/, 'rec'], [/^AFC Champions League( Elite)?$|^Asian Club Championship$/, 'acl'], [/^AFC Champions League Two$/, 'asi:c'], [/^Suruga Bank/, 'jap:s'],
  [/^FIFA World Cup$/, 'wcp'], [/^UEFA European Championship$|^UEFA Euro \d+$/, 'euro'], [/^Copa Am[eé]rica/, 'sam:c'], [/Finalissima/, 'wor:s'],
  [/^(FA )?Premier League$|^English Premier (Division|League)$/, 'epl'], [/^((EFL|Football League) )?Championship$|^English First Division$/, 'efl'], [/^(English )?FA Cup$/, 'fac'], [/^(EFL|(English )?(Football )?League) Cup$/, 'lgc'], [/^(FA|English) (Community|Charity) Shield$/, 'shd'], [/^Scottish Cup$/, 'sfa'], [/^Scottish League Cup$/, 'slc'],
  [/^Bundesliga$|^German First Division$/, 'bun'], [/^DFB-Pokal$|^German Cup$/, 'dfb'], [/^(Italian )?Serie A$/, 'scu'], [/^Coppa Italia$|^Italian Cup$/, 'cit'], [/^Spanish First Division$/, 'lal'], [/^Copa del Rey$|^Spanish Cup$/, 'cdr'], [/^Ligue 1$|^French First Division$/, 'hex'], [/^Coupe de France$|^French Cup$/, 'cdf'],
  [/^Eredivisie$|^Dutch Premier Division$/, 'ere'], [/^KNVB Cup$|^Dutch Cup$/, 'knv'], [/^Johan Cruyff Shield$/, 'jcs'], [/^J1 /, 'jl1'], [/^Argentin.*C1/, 'arg:1'], [/^Coppa Italia/, 'ita:c'],
  [/^Supercoppa/, 'ita:s'], [/^Setanta Sports Cup$/, 'ire:c'], [/^(Trofeo de Campeones|Supercopa (Argentina|Internacional))$/, 'arg:s'], [/^Copa Argentina$/, 'arg:c'], [/^Copa de la Liga/, 'arg:l'], [/^Australia Cup$/, 'aus:c'], [/^(Supercopa do Brasil)$/, 'bra:s'], [/^(Copa (Verde|Norte|Centro-Oeste|Sul-Sudeste|d[oe]s? .+)|Primeira Liga \(Brazil\))$/, 'bra:c'],
  [/^Svenska Supercupen$/, 'swe:s'], [/^Liigacup$/, 'fin:l'], [/^Ta[cç]a da Liga$/, 'por:l'], [/^Conference (League )?Cup$/, 'eng:l'], [/^Supercup(en)?$/, 'nor:s'], [/^Campeonato (?!Brasileiro|Nacional|de )/, 'bra:1'],
];
// Whose the shapes of their own are, where the number alone gives them.
const HOME = { epl: 'eng', efl: 'eng', fac: 'eng', lgc: 'eng', shd: 'eng', sfa: 'sco', slc: 'sco', bun: 'ger', dfb: 'ger', scu: 'ita', cit: 'ita', lal: 'spa', cdr: 'spa', hex: 'fra', cdf: 'fra', ere: 'ned', knv: 'ned', jcs: 'ned', jl1: 'jap',
  ucl: 'eur', uel: 'eur', ecw: 'eur', usc: 'eur', int: 'eur', lib: 'sam', rec: 'sam', acl: 'asi' };
// The confederation in the name of one the game made for a new season (its number says nothing).
const REGION = [[/OFC|Oceania/, 'oce'], [/CONCACAF/, 'nca'], [/African?\b|\bCAF\b/, 'afr'], [/\bAFC\b|\bAsian\b/, 'asi'], [/\bUEFA\b|^European/, 'eur'], [/CONMEBOL|South American/, 'sam']];
// A country's word at the start of a name.
const WORDS = [[/^Belgi/, 'bel'], [/^(Danish|Denmark)/, 'den'], [/^English|^England/, 'eng'], [/^French/, 'fra'], [/^German/, 'ger'], [/^Dutch/, 'ned'], [/^Italian/, 'ita'], [/^(American|US|MLS)\b/, 'usa'], [/^Scottish/, 'sco'], [/^Swedish|^Svenska/, 'swe'], [/^Portuguese/, 'por'], [/^Spanish/, 'spa'], [/^Argentin/, 'arg'], [/^Bra[sz]il/, 'bra'], [/^Japanese|^J\.? ?League/, 'jap'], [/^Finnish/, 'fin'], [/^Northern Irish|^NIFL|^IFA\b/, 'nir'], [/^(Irish|FAI|League of Ireland)/, 'ire'], [/^Polish/, 'pol'], [/^Croatian/, 'cro'], [/^Greek/, 'gre'], [/^Australian/, 'aus'], [/^Turkish/, 'tur'], [/^Russian/, 'rus'], [/^Welsh/, 'wal'], [/^Chinese/, 'chn'], [/^South African/, 'rsa'], [/^Czech/, 'cze'], [/^(Yugoslav|Serbian)/, 'yug'], [/^Mexican/, 'mex'], [/^Korean/, 'kor'], [/^Austrian/, 'aut'], [/^Swiss/, 'sui'], [/^Norwegian/, 'nor'], [/^Luxembourg/, 'lux'], [/^Indonesian/, 'idn'], [/^Singapore/, 'sin'], [/^Hong Kong/, 'hkg'], [/^Indian/, 'ind'], [/^Malaysia/, 'mas'], [/^Thai/, 'tha']];
const kindOf = (name) => (/Super ?[Cc]up|Superbowl|Supercopa|Shield|Trophée|Supertaça/.test(name) ? 's' : /League Cup|Lge Cup|pokal$|Cup of the League/.test(name) ? 'l' : /Cup|Trophy|Copa|Coppa|Coupe|Ta[cç]a|Cupen/.test(name) ? 'c' : '');

// The number or letter of a lower league as its name has it: League One 1, Second Division 2, Serie C1/A C1.
const NUMBERS = [[/\b(First|One|Primera|1st|Prva|I)\b|(^|\s)1\.|\b[A-Za-z]+ 1\b/, '1'], [/\b(Second|Two|Segunda|2nd|Druga|II)\b|(^|\s)2\.|\b[A-Za-z]+ 2\b|\bJ2\b/, '2'], [/\b(Third|Tercera|3rd)\b|(^|\s)3\.|\b[A-Za-z]+ 3\b/, '3'], [/\bFourth\b|\b[A-Za-z]+ 4\b/, '4']];
function markOf(name) {
  const serie = /\bS[eé]rie ([A-D][12]?)\b/.exec(name);
  if (serie) return serie[1];
  const plain = name.replace(/ (Group|G)\s?\d.*/, ''), n = NUMBERS.find(([re]) => re.test(plain))?.[1] ?? '';
  const withLetter = /\b(?:Segunda Divis\S+|(?:First|Second) Division) ([AB])\d?\b/.exec(plain), letter = /\b(?:Lig|Category|National|Division|Primera) ([AB])\b/.exec(plain);
  return withLetter ? `${n}${withLetter[1]}` : letter && !/Third|Fourth/.test(plain) ? letter[1] : n;
}

// The picture of a competition ({ id, name }; league: it is one, won as champions): { key, mark, rank }. rank: the most
// important first, for the cabinet.
export function trophyOf({ id, name = '' }, league = false) {
  const word = WORDS.find(([re]) => re.test(name))?.[1] ?? REGION.find(([re]) => re.test(name))?.[1], own = BY_NAME.find(([re]) => re.test(name))?.[1];
  let key = typeof own === 'function' ? own(name) : own;
  if (!key) {
    const known = BY_ID[id], place = known && (HOME[known] ?? known.slice(0, 3));
    // Another country's word: this database numbers its competitions otherwise. (Northern Ireland's have Irish names too.)
    const same = known && (!word || place === word || (place === 'nir' && word === 'ire'));
    key = same ? known : `${word ?? 'wor'}:${kindOf(name) || (!league && !/Division|League|Liga|Serie/.test(name) ? 'c' : /^1?$/.test(markOf(name)) ? '1' : '2')}`;
  }
  const [place, kind] = key.split(':'), state = place === 'bra' && kind === '1' ? STATES.findIndex(([re]) => re.test(name)) : -1;
  return { key: state >= 0 ? `${key}:${state}` : key, mark: kind === '2' ? markOf(name) : '', rank: rankOf(place, kind, state >= 0) };
}
// The order of importance: the continent's top cup, the top league, the world's club title, the national cup, then the other
// cups of a continent, a state's title, the league cups, the lower leagues, the super cups.
const FIRST = ['wcp', 'ucl', 'lib', 'acl', 'euro'], WORLD = ['cwc', 'icc', 'fic'], LEAGUES = ['epl', 'scu', 'lal', 'bun', 'hex', 'ere', 'jl1'], NEXT = ['uel', 'ecw', 'sud', 'uec'], CUPS = ['fac', 'dfb', 'cit', 'cdr', 'cdf', 'knv', 'sfa'];
const REGIONS = new Set(['eur', 'sam', 'asi', 'afr', 'nca', 'oce', 'wor', 'ara', 'cis']);
function rankOf(place, kind, state) {
  if (FIRST.includes(place)) return FIRST.indexOf(place);
  if (LEAGUES.includes(place) || (kind === '1' && !state)) return 10;
  if (WORLD.includes(place)) return 20 + WORLD.indexOf(place);
  if (NEXT.includes(place) || (REGIONS.has(place) && kind === 'c')) return 30;
  if (CUPS.includes(place) || kind === 'c') return 25;
  if (state) return 35;
  if (kind === 'l' || place === 'lgc' || place === 'slc') return 40;
  return place === 'efl' ? 45 : kind === '2' ? 46 : 50;
}

// Whether a competition is a continent's or the world's (the career's timeline, web/story.js): the European Cup, the Copa Libertadores.
// Not a super cup, which is one match of last year's winners.
export function isAbroad(comp) {
  const [place, kind] = trophyOf(comp).key.split(':');
  return ['ucl', 'uel', 'uec', 'ecw', 'int', 'lib', 'sud', 'acl', ...WORLD].includes(place) || (REGIONS.has(place) && kind === 'c');
}
// How a club moved that was in league a and is in league b a year later: 'up', 'down', or null when these names and numbers don't say
// it for sure. A league counts as a country's top one only by its number or a famous name, never because its name says no more.
export function moveOf(a, b) {
  const level = (comp) => {
    const { key, mark } = trophyOf(comp, true), [place, kind, state] = key.split(':'), home = HOME[place] ?? place;
    if (state !== undefined) return null;
    if (LEAGUES.includes(place)) return { home, at: 0 };
    if (place === 'efl') return { home, at: 1 };
    if (kind === '1') return BY_ID[comp.id] === key ? { home, at: 0 } : null;
    const digit = /^\d/.exec(mark)?.[0], letter = /^([A-D])(\d?)$/.exec(mark);
    return { home, at: digit ? 1 + Number(digit) : letter ? 20 + 3 * letter[1].charCodeAt(0) + Number(letter[2] || 0) : null };
  };
  const x = level(a), y = level(b);
  if (!x || !y || x.home !== y.home || x.at === y.at) return null;
  if (x.at === 0 || y.at === 0) return x.at === 0 ? 'down' : 'up';
  if (x.at === null || y.at === null || (x.at > 20) !== (y.at > 20)) return null;
  return x.at > y.at ? 'up' : 'down';
}

const drawn = new Map();
// What to draw of a trophyOf: the list described at the top.
export function drawingOf({ key, mark = '' }) {
  const at = `${key}|${mark}`;
  if (!drawn.has(at)) {
    const [place, kind, state] = key.split(':'), colours = state ? STATES[state][1] : COLOURS[place];
    drawn.set(at, OWN[place]?.() ?? { 1: () => shield(colours, '', true), 2: () => shield(colours, mark, false), c: () => cup(colours), l: () => slim(colours), s: () => plate(colours) }[kind]());
  }
  return drawn.get(at);
}

// The picture as the text of an <svg>.
export function svgOf(trophy) {
  let clips = 0;
  const text = (items) => items.map((it) => {
    if (it.clip) { const id = `trophy-${++clips}`; return `<clipPath id="${id}"><path d="${it.clip}"/></clipPath><g clip-path="url(#${id})">${text(it.in)}</g>`; }
    const [colour, d, width] = it;
    return width ? `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${d}" fill="${colour}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48">${text(drawingOf(trophy))}</svg>`;
}
const urls = new Map();
// The same as an address for an <img>: a list of careers shows one picture many times, and the browser draws it once.
export function urlOf(trophy) {
  const at = `${trophy.key}|${trophy.mark}`;
  if (!urls.has(at)) urls.set(at, `data:image/svg+xml,${encodeURIComponent(svgOf(trophy))}`);
  return urls.get(at);
}

// On a canvas (the shared picture, web/diarycard.js): the drawing `size` high and wide, its top left corner at x, y.
export function paint(c, trophy, x, y, size) {
  const draw = (items) => {
    for (const it of items) {
      if (it.clip) { c.save(); c.clip(new Path2D(it.clip)); draw(it.in); c.restore(); continue; }
      const [colour, d, width] = it;
      if (width) { c.strokeStyle = colour; c.lineWidth = width; c.stroke(new Path2D(d)); } else { c.fillStyle = colour; c.fill(new Path2D(d)); }
    }
  };
  c.save(); c.translate(x, y); c.scale(size / 48, size / 48); c.lineCap = c.lineJoin = 'round';
  draw(drawingOf(trophy));
  c.restore();
}
