// The game's data for the checks of Create club: clubs of two leagues, and names enough for a squad. FORMAT '1': the game's own
// layout; '2': the Update Team databases'; 'unknown': one the page does not know.
import { ATTRIBUTES, DataSet } from '../dataset.js';
import { KEY_CLUB_NAME_ADDRESSES } from '../keyclubs.js';
import { fakeDataSet, fakeExe } from './fakes.mjs';

// The game's program, which looks for Juventus by name.
export const clubExe = () => fakeExe({ Juventus: KEY_CLUB_NAME_ADDRESSES.at(-1) });

// The game's data: Juventus with 40 more players (Serie A), names of Italy and Argentina; Milan (Serie B) empty.
export function clubData(FORMAT = '1') {
  const fmt = FORMAT === '1' ? 1 : 2;
  const ds = new DataSet(fakeDataSet({ mixed: true, format: fmt }));
  for (let k = 0; k < 40; k++) {
    ds.add({ first: `F${k}`, second: `S${k}`, common: '', born: { year: 1970 + (k % 14), month: 3, day: 1 + (k % 28) }, nation: k % 4 === 0 ? 1 : 0,
      nation2: -2, club: 0, contractEnd: null, ca: 52 + 2 * k, pa: 82 + 2 * k, positions: [k % 8 === 0 ? 20 : 1, 1, k % 8 === 0 ? 1 : 20, 1, 1, 1, 1, 1, 1, 1, 20, 1],
      attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 8 + (k % 10)])) });
  }
  const nameRow = (table, text, nation) => {
    const r = new Uint8Array(60), dv = new DataView(r.buffer);
    for (let k = 0; k < text.length; k++) r[k] = text.charCodeAt(k);
    dv.setInt32(0x33, ds.count(table), true); dv.setInt32(0x37, nation, true); r[0x3b] = 1;
    ds.append(table, r);
  };
  const IT = ['Marco', 'Luca', 'Paolo', 'Andrea', 'Stefano', 'Davide', 'Matteo', 'Simone', 'Fabio', 'Roberto', 'Giorgio', 'Enrico'];
  const SUR = ['Bianchi', 'Ferrari', 'Esposito', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti', 'Costa'];
  for (const n of IT) nameRow(13, n, 0);
  for (const n of SUR) nameRow(14, n, 0);
  for (const n of ['Diego', 'Pablo', 'Javier']) nameRow(13, n, 1);
  for (const n of ['Gomez', 'Lopez', 'Diaz']) nameRow(14, n, 1);
  // colour.dat (table 2): colours for the kits.
  for (const [id, text] of ['Black', 'Blue', 'White'].entries()) {
    const r = new Uint8Array(58);
    for (let k = 0; k < text.length; k++) r[4 + k] = text.charCodeAt(k);
    new DataView(r.buffer).setInt32(0, id, true);
    ds.append(2, r);
  }
  const out = { ...fakeDataSet({ mixed: true, format: fmt }), ...ds.output() };
  if (FORMAT === 'unknown') {                                    // the preferences table one row short
    const ix = out['index.dat'], dv = new DataView(ix.buffer, ix.byteOffset);
    for (let k = 0; k < 22; k++) if (dv.getInt32(8 + k * 0x43 + 0x33, true) === 22) dv.setInt32(8 + k * 0x43 + 0x37, dv.getInt32(8 + k * 0x43 + 0x37, true) - 1, true);
  }
  return out;
}
