// The requests the server itself makes of its store (s3.mjs), counted a day by the part that asks and by class, for the admin
// page's Overview (web/README.md, "Requests to the store"). Totals only: no key, account or name. A browser that goes
// straight to the store (presign) asks it itself, so it is not in them.
//
// writes: PUT (a copy and a move too) and each page of a list, which a store charges alike; reads: GET and HEAD. A deletion is
// neither. Each try counts.
import { AsyncLocalStorage } from 'node:async_hooks';

const part = new AsyncLocalStorage();              // the part whose job or request this is, also in its timers and after each wait
let counts = new Map();                            // day -> Map('cloudend reads' -> n)

// run() for that part: all it asks counts as the part's, whatever module asks on its way. A part within a part is the outer one's.
export const asking = (name, run) => part.run(part.getStore() ?? name, run);

// The client s3 as that part uses it, for a module made with the client that several share.
export const askedAs = (s3, name) => s3 && Object.fromEntries(Object.entries(s3).map(([k, f]) => [k, typeof f === 'function' ? (...a) => asking(name, () => f(...a)) : f]));

// One request (s3.mjs requestOnce). own: the client's part, for what no asking() is around.
export function countAsked(method, list, own) {
  const kind = list || method === 'PUT' || method === 'POST' ? 'writes' : method === 'GET' || method === 'HEAD' ? 'reads' : null;
  if (!kind) return;
  const day = new Date().toISOString().slice(0, 10), key = `${part.getStore() ?? own} ${kind}`;
  if (!counts.has(day)) counts.set(day, new Map());
  counts.get(day).set(key, (counts.get(day).get(key) ?? 0) + 1);
}

// What was counted since the last time, for stats.mjs to add to its days.
export function takeAsked() {
  const all = counts;
  counts = new Map();
  return all;
}
