// What the server sends, in bytes a day, by kind and by the Fly region the request came in at: for the admin page's Overview
// (web/README.md, "Data sent"). Totals only: no address, account, file name or time of a request is kept. stats.mjs adds them up
// (bytesSent) and keeps them with the counts of its days.
//
// Counted at the connection, so what a cut-off download did not take is not in it, nor what the browser had already (304). What
// it sends is what leaves this process: the headers and the packed bytes, without TLS.
const GAME_SOUND = /\.wav$/i, GAME_PICTURE = /\.(rgn|hsr|mbr)$/i;      // hsr: the pictures of History; mbr: the side bar's
export const KINDS = ['sounds', 'pictures', 'game', 'engine', 'page', 'saves', 'other'];

export function kindOf(path) {
  if (path.startsWith('/game/')) return GAME_SOUND.test(path) ? 'sounds' : GAME_PICTURE.test(path) ? 'pictures' : 'game';
  if (path.startsWith('/engine/')) return 'engine';
  if (path.startsWith('/api/saves/')) return 'saves';
  return /^\/(api|auth|oauth|mcp|admin|download|y|s|hop)([/.-]|$)|^\/\.well-known\//.test(path) ? 'other' : 'page';
}

// Fly's edge names its region in the request (three letters, "fra"). Anything else counts as 'none'.
export const regionOf = (req) => (/^[a-z]{3}$/.test(req.headers['fly-region'] ?? '') ? req.headers['fly-region'] : 'none');

// The bytes of this answer, once it is over, to add(region, kind, bytes). Fly's own health check does not count: it
// reaches no player, and it would keep a quiet machine's statistics changing.
const counted = new WeakMap();                     // the connection -> its bytes counted so far
export function countSent(req, res, add) {
  const path = req.url.split('?')[0], { socket } = req;
  if (path === '/healthz') { res.once('close', () => counted.set(socket, socket.bytesWritten)); return; }
  res.once('close', () => {
    const all = socket.bytesWritten, n = all - (counted.get(socket) ?? 0);
    counted.set(socket, all);
    if (n > 0) add(regionOf(req), kindOf(path), n);
  });
}
