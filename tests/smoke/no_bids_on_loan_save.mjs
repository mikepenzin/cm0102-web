// The save tool of no_bids_on_loan_run.py, over the page's own reader of saves (web/savedit.js).
//   node no_bids_on_loan_save.mjs loans <save>
//     a JSON line for each player out on loan: his row, name, the club that has him and the club he belongs to.
//   node no_bids_on_loan_save.mjs write <save> <new save> <changes.json>
//     changes: { row: { contract: {...}, loan: {...}, more: {...}, player: {...} } }: the fields of SaveGame.readMore (its
//     contract, its loan, itself) and of SaveGame.read.
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveGame, contractClubs } from '../../web/savedit.js';

const [cmd, path, ...rest] = process.argv.slice(2);
const game = await SaveGame.open(new Blob([readFileSync(path)]));
await game.loadMore();
if (cmd === 'loans') {
  for (const p of game.players()) {
    const { main, loan } = contractClubs(game, p.row);
    if (loan) console.log(JSON.stringify({ row: p.row, name: p.name, at: game.clubs.get(loan.club), of: main ? game.clubs.get(main.club) : '' }));
  }
} else {
  const [out, changes] = rest;
  for (const [row, c] of Object.entries(JSON.parse(readFileSync(changes, 'utf8')))) {
    const player = game.read(Number(row)), m = player.more;
    if (c.contract) Object.assign(m.contract, c.contract);
    if (c.loan) Object.assign(m.loan, c.loan);
    Object.assign(m, c.more);
    Object.assign(player, c.player);
    game.write(Number(row), player);
  }
  writeFileSync(out, Buffer.from(await game.file.toBlob().arrayBuffer()));
}
