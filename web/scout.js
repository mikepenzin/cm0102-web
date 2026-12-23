// The Scout (web/README.md, "The Scout"; docs/superpowers/specs/2026-11-22-scout-and-membership-design.md): a saved
// game's players by age, position, potential (PA), ability (CA) and attributes, the best first. It uses no DOM and
// no i18n.js (the Editor shows what it finds). The values are what the Editor shows: savedit.js's read(), whose
// attributes are the game's own ratings (0x543540, cited in savedit.js), and the age at staff +0x18, which the game
// rewrites each day (0x53ab90, called at 0x5cc850; docs/research/2026-10-17-season-date-shifts.md).
import { writeZip } from './zip.js';
import { ATTRIBUTES } from './savedit.js';

const NAMES = ATTRIBUTES.map((a) => a.name);
const A = NAMES.length;
export const SCOUT_LIMIT = 100;                 // the rows a search gives at most
export const FREE_ROWS = 3;                     // the rows a free player sees in full
const RATED = 15;                               // a position counts from this rating (as the Editor's position text)

// One player's numbers into the index at i.
function fill(index, i, f) {
  index.age[i] = f.age; index.ca[i] = f.ca; index.pa[i] = f.pa;
  index.pos.set(f.positions.slice(0, 12), i * 12);
  for (let k = 0; k < A; k++) index.values[i * A + k] = f.attrs[NAMES[k]] ?? 0;
}

// Every player of a saved game, read once: what a search filters on, in typed arrays. at: staff row -> place.
export function scoutIndex(game) {
  const list = [...game.players()], n = list.length;
  const index = { list, at: new Map(), age: new Int16Array(n), ca: new Int16Array(n), pa: new Int16Array(n),
    pos: new Uint8Array(n * 12), values: new Uint8Array(n * A) };
  list.forEach((p, i) => { index.at.set(p.row, i); fill(index, i, game.read(p.row)); });
  return index;
}

// A player changed in the Editor (Apply): only his place in the index read again, not the whole save.
export function scoutUpdate(index, game, row) {
  const i = index.at.get(row);
  if (i === undefined) return;
  index.list[i] = game.players().find((p) => p.row === row) ?? index.list[i];
  fill(index, i, game.read(row));
  if (index.value) { price(index, i, game.readMore(row)); index.usual = usualCosts(index); }
}

// ---- Value for money ----
// What a player costs is the game's own value of him and a year of his wage. Without a contract his wage is not known (NaN
// here, null in a row), and his value alone counts. A player who has retired is in no part of this. He is good value
// when that is less than players of his ability usually cost in this save. saves: how much less, in pounds. So a poor
// player never leads for being cheap: the usual cost of his ability is low too.

const YEAR = 52, LIKE_HIM = 25;                 // weeks; players the usual cost of an ability is taken from, at least
function price(index, i, more) {
  index.value[i] = Math.max(0, more.value ?? 0);
  index.wage[i] = more.contract ? Math.max(0, more.contract.wage) : NaN;
  index.retired[i] = more.retiring === 2 ? 1 : 0;
}
const costOf = (index, i) => index.value[i] + YEAR * (index.wage[i] || 0);

// The middle cost of the players at a club, by ability 0 to 200: of those with an ability near it, further away until there
// are enough of them. A higher ability never costs less.
function usualCosts(index) {
  const by = Array.from({ length: 201 }, () => []), out = new Float64Array(201), at = (ca) => Math.min(200, Math.max(0, ca));
  index.list.forEach((p, i) => { if (p.club && !index.retired[i]) by[at(index.ca[i])].push(costOf(index, i)); });
  for (let ca = 0; ca <= 200; ca++) {
    let near = [];
    for (let w = 2; near.length < LIKE_HIM && w <= 200; w += 2) near = by.slice(Math.max(0, ca - w), ca + w + 1).flat();
    near.sort((a, b) => a - b);
    out[ca] = Math.max(near[near.length >> 1] ?? 0, out[ca - 1] ?? 0);
  }
  return out;
}

// The values and wages of an index's players, read once, for the filter valueMax and the order 'worth'. The save's contracts
// must be loaded (game.loadMore()).
export function scoutPrices(index, game) {
  if (index.value) return index;
  index.value = new Float64Array(index.list.length); index.wage = new Float64Array(index.list.length);
  index.retired = new Uint8Array(index.list.length);
  index.list.forEach((p, i) => price(index, i, game.readMore(p.row)));
  index.usual = usualCosts(index);
  return index;
}

const set = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));

// The players that match: { rows (at most SCOUT_LIMIT, sorted), total }. filters: { ageMin, ageMax, position (0..11
// into savedit's POSITIONS), paMin, caMin, nation (a nation's name, savedit's nationNames()), attrs: [{ name, min }], valueMax, order: 'worth' }; a
// blank one leaves that out. valueMax and order need scoutPrices first; with it each row has value, wage and saves too.
export function scout(index, filters = {}) {
  const { list, age, ca, pa, pos, values } = index;
  const ageMin = set(filters.ageMin) ? Number(filters.ageMin) : null, ageMax = set(filters.ageMax) ? Number(filters.ageMax) : null;
  const paMin = set(filters.paMin) ? Number(filters.paMin) : null, caMin = set(filters.caMin) ? Number(filters.caMin) : null;
  const position = set(filters.position) ? Number(filters.position) : null, nation = filters.nation || null;
  const attrs = (filters.attrs ?? []).filter((a) => a && NAMES.includes(a.name)).slice(0, 3)
    .map((a) => ({ name: a.name, k: NAMES.indexOf(a.name), min: set(a.min) ? Number(a.min) : null }));
  const worth = Boolean(index.value) && filters.order === 'worth';
  const valueMax = index.value && set(filters.valueMax) ? Number(filters.valueMax) : null;
  const hit = [];
  for (let i = 0; i < list.length; i++) {
    if (ageMin !== null && age[i] < ageMin) continue;
    if (ageMax !== null && age[i] > ageMax) continue;
    if (paMin !== null && pa[i] < paMin) continue;
    if (caMin !== null && ca[i] < caMin) continue;
    if (position !== null && pos[i * 12 + position] < RATED) continue;
    if (worth && index.retired[i]) continue;
    if (valueMax !== null && index.value[i] > valueMax) continue;
    if (nation !== null && list[i].nation !== nation) continue;
    if (attrs.some((a) => a.min !== null && values[i * A + a.k] < a.min)) continue;
    hit.push(i);
  }
  const best = (x, y) => pa[y] - pa[x] || ca[y] - ca[x] || list[x].name.localeCompare(list[y].name);
  const saves = (i) => index.usual[Math.min(200, Math.max(0, ca[i]))] - costOf(index, i);
  if (worth) {
    const cheap = new Map(hit.map((i) => [i, saves(i)]));
    hit.sort((x, y) => cheap.get(y) - cheap.get(x) || best(x, y));
  } else hit.sort(best);
  const rows = hit.slice(0, SCOUT_LIMIT).map((i) => ({ row: list[i].row, name: list[i].name, club: list[i].club ?? '', pos: list[i].pos,
    age: age[i], ca: ca[i], pa: pa[i], values: Object.fromEntries(attrs.map((a) => [a.name, values[i * A + a.k]])),
    ...(index.value ? { value: index.value[i], wage: Number.isNaN(index.wage[i]) ? null : index.wage[i], saves: saves(i) } : {}) }));
  return { rows, total: hit.length };
}

// The Wonderkids preset (John Locke's "School search" patch of CM 01/02): players aged 19 or younger with potential
// ability 180 or more. presetFilters(name): the Scout's filters for a preset, the others cleared; null for no such preset.
export const WONDERKIDS = Object.freeze({ ageMax: 19, paMin: 180 });
export function presetFilters(name) {
  if (name !== 'wonderkids') return null;
  return { ageMin: '', ageMax: String(WONDERKIDS.ageMax), position: '', nation: '', paMin: String(WONDERKIDS.paMin), caMin: '',
    attrs: [0, 1, 2].map(() => ({ name: '', min: '' })) };
}

// Whether anything can be bought here: an offer free with an account, or one sold (Buy Me a Coffee, a link).
const buyable = (offer) => Boolean(offer && (offer.free || offer.coffee || offer.url));

// Who sees the Scout whole: a member (me.user.cloud), and everyone where no one could pay (no accounts, or nothing to
// buy). me null (offline, not answered yet): the last answer kept (keptAccess), else free.
export function scoutAccess(me, kept) {
  if (!me) return kept === '1' ? 'full' : 'free';
  if (!me.auth) return 'full';
  if (me.user?.cloud) return 'full';
  return buyable(me.offer) ? 'free' : 'full';
}

// What to keep in localStorage (cm0102-member) from an answer of /api/me: '1' whole, '0' not, null nothing known.
export const keptAccess = (me) => (me ? (scoutAccess(me, null) === 'full' ? '1' : '0') : null);

// The rows a player sees: all of them for 'full', the first FREE_ROWS for 'free'; held: the matches not shown.
export function freeCut(result, access) {
  const rows = access === 'full' ? result.rows : result.rows.slice(0, FREE_ROWS);
  return { rows, held: result.total - rows.length };
}

// The invitation's button, the Account dialog's own for the account as it is: 'signin' (signed out), 'member'
// (signed in, not a member: Become a member), 'free' (free with an account: Sign in with Google, free), 'none' (the
// account not known, offline at a first visit: the Account dialog would be empty, so no button).
export function inviteKind(me) {
  if (!me) return 'none';
  if (me.offer?.free && !me.user) return 'free';
  return me.user ? 'member' : 'signin';
}

// ---- Export to a spreadsheet: the rows on the screen as an .xlsx file ----

// rows: arrays of numbers, texts and null (a cell left empty), the first one the heads. An .xlsx (a zip of small XML files) and
// no CSV: a CSV opens in one column where Excel's region splits at another sign than the file (review C438), and a name of a
// save, which can be anybody's, could be read as a formula. Here a text is a text.
export async function sheetFile(rows) {
  const xml = (v) => String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cell = (v, at) => (v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${at}"><v>${v}</v></c>`
    : `<c r="${at}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`);
  const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const links = 'http://schemas.openxmlformats.org/package/2006/relationships', kind = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const files = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${kind}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${kind}.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${links}"><Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${main}" xmlns:r="${office}"><sheets><sheet name="Scout" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${links}"><Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${main}"><cols><col min="1" max="${rows[0].length}" width="18" customWidth="1"/></cols><sheetData>${
      rows.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => cell(v, String.fromCharCode(65 + x) + (y + 1))).join('')}</row>`).join('')}</sheetData></worksheet>`,
  };
  const utf8 = new TextEncoder();
  return writeZip(Object.entries(files).map(([name, text]) => ({ name, data: utf8.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${text}`) })));
}
