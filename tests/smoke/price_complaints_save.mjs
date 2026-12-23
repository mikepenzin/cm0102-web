// The save tool of price_complaints_run.py, over the page's own reader of saves (web/savedit.js).
//   node price_complaints_save.mjs read <save> <club>
//     a JSON line for each player of the club with a contract: his row, name, value (or asking price: the same field,
//     staff +0x52) and what the game's rule at 0x5d0e27 reads of him.
//   node price_complaints_save.mjs write <save> <new save> <changes.json>
//     changes: { row: { price, happiness, grievances, clubGrievances } }, each optional. A price set here stays, as one
//     set on Set Transfer Status: the bit "the price follows the value" (contract +0x4e, 4) is cleared (0x4c7f9e).
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveGame } from '../../web/savedit.js';

const [cmd, path, ...rest] = process.argv.slice(2);
const game = await SaveGame.open(new Blob([readFileSync(path)]));
await game.loadMore();
const staff = game.staff.dv, STAFF = 0x6e;
const bytes = game.file.read('contract.dat'), dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
// contract.dat (0x4dc3a0): n talks of 21 bytes, then n contracts of 80; the one with the player's club is his.
const start = 4 + dv.getInt32(0, true) * 21 + 4, count = dv.getInt32(start - 4, true), at = new Map();
for (let o = start; o < start + count * 80; o += 80) {
  const id = dv.getInt32(o, true);
  if (id >= 0 && id < game.staff.count && dv.getInt32(o + 4, true) === staff.getInt32(id * STAFF + 0x39, true)) at.set(id, o);
}
if (cmd === 'read') {
  for (const p of game.players().filter((x) => x.club === rest[0] && at.has(x.row))) {
    const s = p.row * STAFF, q = at.get(p.row), v = (off) => staff.getInt8(s + off);
    console.log(JSON.stringify({ row: p.row, name: p.name, price: staff.getInt32(s + 0x52, true), age: staff.getUint16(s + 0x18, true),
      ambition: v(0x57), loyalty: v(0x59), professionalism: v(0x5b), temperament: v(0x5d), reputation: game.readMore(p.row).currentRep,
      happiness: dv.getInt8(q + 0x44), morale: dv.getInt8(q + 0x3d), grievances: dv.getUint32(q + 0x45, true),
      clubGrievances: dv.getUint32(q + 0x40, true), bits: dv.getUint8(q + 0x4e), status: dv.getUint8(q + 0x4f) >> 4 }));
  }
} else {
  const [out, changes] = rest;
  for (const [row, c] of Object.entries(JSON.parse(readFileSync(changes, 'utf8')))) {
    const q = at.get(Number(row));
    if (c.price !== undefined) { staff.setInt32(row * STAFF + 0x52, c.price, true); dv.setUint8(q + 0x4e, dv.getUint8(q + 0x4e) & ~4); }
    if (c.happiness !== undefined) dv.setInt8(q + 0x44, c.happiness);
    if (c.grievances !== undefined) dv.setUint32(q + 0x45, c.grievances, true);
    if (c.clubGrievances !== undefined) dv.setUint32(q + 0x40, c.clubGrievances, true);
  }
  game.file.changed('contract.dat');
  game.file.changed(game.staff.name);
  writeFileSync(out, Buffer.from(await game.file.toBlob().arrayBuffer()));
}
