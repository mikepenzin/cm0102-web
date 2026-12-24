// For the checks of a row of tabs (tabs-check.mjs, careers-check.mjs, planner-check.mjs): a font of their own whose bold is a good
// deal wider, as the machine's may have no true bold, and what moves in a row when each tab is chosen in turn.
const FACES = 'local("Inter"), local("Inter Regular"), local("Liberation Sans"), local("DejaVu Sans"), local("Arial")';
const FONT = `@font-face { font-family: Tabs; font-weight: 400; src: ${FACES}; } @font-face { font-family: Tabs; font-weight: 600; src: ${FACES}; size-adjust: 108%; }
  [role="tab"] { font-family: Tabs !important; transition: none !important; }`;

// Puts the font on the page's tabs; true if its bold is wider.
export const widerBold = async (p) => {
  await p.addStyleTag({ content: FONT });
  const [plain, bold] = await p.evaluate(async () => { await Promise.all([document.fonts.load('400 14px Tabs'), document.fonts.load('600 14px Tabs')]); const c = document.createElement('canvas').getContext('2d'); return ['400', '600'].map((w) => { c.font = `${w} 14px Tabs`; return c.measureText('Players').width; }); });
  return bold > plain * 1.05;
};

// Each tab of the row chosen in turn, as the page marks it: what moved, whose name is cut, who is out of the window.
export const look = (p, row) => p.evaluate((row) => {
  const box = document.querySelector(row), tabs = [...box.querySelectorAll('[role=tab]')].filter((b) => b.offsetParent), was = tabs.map((b) => b.getAttribute('aria-selected'));
  const dlg = box.closest('dialog').getBoundingClientRect(), scrolls = /auto|scroll/.test(getComputedStyle(box).overflowX), range = document.createRange();
  const at = () => { const a = tabs[0].getBoundingClientRect(); return tabs.map((b) => { const r = b.getBoundingClientRect(); return [r.x - a.x, r.y - a.y, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(' '); }); };
  const moved = new Set(), cut = new Set(), bold = new Set();
  let first = null;
  tabs.forEach((on, i) => {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b === on)));
    const now = at();
    first ??= now;
    now.forEach((x, k) => { if (x !== first[k]) moved.add(`${tabs[k].textContent.trim()}: ${first[k]} -> ${x}`); });
    range.selectNodeContents(on);
    const words = range.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (words.left < r.left - 0.5 || words.right > r.right + 0.5 || words.top < r.top || words.bottom > r.bottom) cut.add(on.textContent.trim());
    if (!scrolls && (r.left < dlg.left - 1 || r.right > dlg.right + 1)) cut.add(`${on.textContent.trim()} is out of the window`);
    bold.add(Number(getComputedStyle(on).fontWeight) >= 600 || parseFloat(getComputedStyle(on).webkitTextStrokeWidth) > 0);       // an outline: Saved games on a phone
  });
  // The names of one line of the row stand level, by the middle of their text.
  const middles = tabs.map((b) => { range.selectNodeContents(b); const r = range.getBoundingClientRect(), y = b.getBoundingClientRect(); return [Math.round(y.top), (r.top + r.bottom) / 2, b.textContent.trim()]; });
  const uneven = middles.filter(([top, y]) => middles.some(([t, z]) => t === top && Math.abs(y - z) > 1.5)).map((x) => x[2]);
  tabs.forEach((b, i) => b.setAttribute('aria-selected', was[i]));
  return { tabs: tabs.length, moved: [...moved].slice(0, 4), cut: [...cut], uneven, bold: bold.size === 1 && bold.has(true) };
}, row);

// A row that is wider than its window and scrolls (Squad Hub's on a phone): each tab chosen in turn, there and back. What a player
// would miss: a chosen tab not whole in the row, the tab beside it out of sight (24 px of it at least), a side with more that
// does not fade, or one without more that does.
export const scrolled = (p, row) => p.evaluate(async (row) => {
  const box = document.querySelector(row), tabs = [...box.querySelectorAll('[role=tab]')].filter((b) => b.offsetParent), wrong = [];
  const settled = async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); };
  const fades = () => { const m = getComputedStyle(box), css = m.maskImage || m.webkitMaskImage || ''; return ['--from', '--to'].map((v) => css.includes('gradient') && parseFloat(m.getPropertyValue(v)) > 0); };
  const at = (what) => {
    const r = box.getBoundingClientRect(), more = [box.scrollLeft > 1, box.scrollWidth - box.clientWidth - box.scrollLeft > 1];
    if (fades().join() !== more.join()) wrong.push(`${what}: more ${more}, fades ${fades()}`);
    return (b) => { const q = b.getBoundingClientRect(); return { px: Math.min(q.right, r.right) - Math.max(q.left, r.left), all: q.width }; };
  };
  await settled();
  at('at first');
  for (const i of [...tabs.keys(), ...[...tabs.keys()].reverse()]) {
    tabs[i].click();
    await settled();
    const name = tabs[i].textContent.trim(), part = at(name), own = part(tabs[i]);
    if (own.px < own.all - 1) wrong.push(`${name}: not whole`);
    for (const b of [tabs[i - 1], tabs[i + 1]]) if (b && part(b).px < Math.min(24, part(b).all)) wrong.push(`${name}: ${b.textContent.trim()} is out of sight`);
  }
  return { over: box.scrollWidth - box.clientWidth, wrong };
}, row);
