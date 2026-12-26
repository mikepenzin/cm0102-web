// The saves this browser has kept, and the ones it has not (web/README.md, "Saves the browser does not keep"; review
// C273). The page once said "Saved in this browser" before the write, whatever came of it: a browser that blocks the
// site's data, or a full disk, lost the save with the tab. createKeeper is the state, with no page in it (tests:
// test/notkept.test.js); keptHtml and the texts below it draw it (loader.js shows them).

// Why a write failed: 'full' (the disk, or the browser's room for the site), 'refused' (the browser keeps no data for
// the site: a setting, some private windows) or 'other'. Firefox names a full disk QuotaExceededError too, Chromium that or
// (its connection closing on it) FILE_ERROR_NO_SPACE. Safari's error on a full disk names nothing ("Unable to store record in
// object store", "Error preparing Blob/File data …"), nor does Chromium's for a Blob ("Failed to write blobs (IOError)"):
// 'other'; for the cloud's download saves.js outOfRoom asks further.
export function whyNot(e) {
  let s = '';
  for (let x = e, i = 0; x && i < 5; x = x.cause, i++) s += `${x.name ?? ''} ${x.message ?? x} `;     // an error may be the cause of another
  if (/quota|disk is full|not enough space|NO_(DEVICE_)?SPACE/i.test(s)) return 'full';
  if (/denied|SecurityError|Unsupported environment|insecure|not allowed/i.test(s)) return 'refused';
  return 'other';
}
// Whether a write can have failed for want of room: also Chromium's error for a Blob on a full disk.
export const noRoom = (e) => whyNot(e) === 'full' || /Failed to write blobs/.test(e?.message ?? e);
const version = (f) => `${f.size}:${+f.mtime}`;

// saves(): the saves of the user folder now ({ name, path, size, mtime } each). stored(f): this version of it is in the
// browser's storage. older(f): the storage has the version before it. inCloud(f): this version of it is in the account's Cloud Saves; null without them. onSaved(names):
// versions that have just reached the storage and stay as they are (settled), when none is left out of it. onChange(): what list() says has changed.
export function createKeeper({ saves, stored, older = () => false, inCloud = () => null, onSaved = () => {}, onChange = () => {} }) {
  const kept = new Map(), failed = new Map(), taken = new Map(), still = new Map();   // name: version (failed: { v, why })
  let fresh = [];                                      // kept since the last onSaved
  let on = false, shown = '';
  const unkept = () => (on ? saves().filter((f) => kept.get(f.name) !== version(f)) : []);
  const row = (f) => ({ name: f.name, path: f.path, why: failed.get(f.name)?.why ?? 'other', cloud: inCloud(f), older: older(f) });
  const list = () => unkept().filter((f) => failed.has(f.name)).map(row);
  const tell = () => {
    if (!fresh.length || failed.size) return;
    const now = fresh.filter((n) => still.get(n) === kept.get(n));
    fresh = fresh.filter((n) => !now.includes(n) && kept.has(n));
    if (now.length) onSaved(now);
  };
  const drawn = () => {
    const now = JSON.stringify(unkept().filter((f) => failed.has(f.name)).map((f) => [f.name, version(f), failed.get(f.name).why, inCloud(f), older(f)]));
    if (now !== shown) { shown = now; onChange(); }
  };
  return {
    // The saves of the start came from the storage (or the cloud): they count as kept.
    start() { for (const f of saves()) kept.set(f.name, version(f)); on = true; },
    // The cloud sync wrote saves into the folder: they are no saves of the game, and come back from the cloud.
    fromCloud() { for (const f of unkept()) if (!failed.has(f.name) && inCloud(f)) kept.set(f.name, version(f)); },
    // The browser deleted these from its storage, and they are still in memory: only in this tab until a write has them again (review C363).
    lost(names) { for (const n of names) kept.delete(n); },
    // After a write ended (error: null), or failed. true: a save is not in the storage, and list() names it.
    wrote(error = null) {
      if (!on) return false;
      for (const f of unkept()) {
        if (stored(f)) { kept.set(f.name, version(f)); failed.delete(f.name); if (!fresh.includes(f.name)) fresh.push(f.name); }
        else if (error !== null) failed.set(f.name, { v: version(f), why: whyNot(error) });
      }
      const here = new Set(saves().map((f) => f.name));
      for (const m of [kept, failed, taken, still]) for (const name of [...m.keys()]) if (!here.has(name)) m.delete(name);
      tell();
      drawn();
      return failed.size > 0;
    },
    // The saves have stayed as they are for a while (the watcher): the game has finished writing them.
    settled() { for (const f of saves()) still.set(f.name, version(f)); tell(); },
    // The account's cloud has moved on: the card's lines may say something else.
    refresh: drawn,
    list,
    // The versions that failed, as one text: a card the player closed comes back for a new one only.
    key: () => [...failed].map(([name, x]) => `${name}:${x.v}`).join('|'),
    // The player downloaded this save as it is now.
    downloaded(name) { const f = saves().find((x) => x.name === name); if (f) taken.set(name, version(f)); },
    // The saves that would be lost if the page went now: not in the storage, the cloud, nor downloaded.
    atRisk: () => unkept().filter((f) => !inCloud(f) && taken.get(f.name) !== version(f)).map(row),
  };
}

// Whether the browser opens a database for the page: false when it refuses. Asked once at the start, with a database of
// its own that goes at once; a browser that does not answer in ms is taken to keep its data (the writes say so later).
export function storageOpens({ idb = globalThis.indexedDB, ms = 2000 } = {}) {
  return new Promise((ok) => {
    if (!idb) { ok(false); return; }
    setTimeout(() => ok(true), ms);
    try {
      const r = idb.open('cm0102-probe', 1);
      r.onerror = (e) => { e?.preventDefault?.(); ok(whyNot(r.error) === 'full'); };       // full: it keeps data, only no more
      r.onsuccess = () => { r.result.close(); try { idb.deleteDatabase('cm0102-probe'); } catch { /* it stays, empty */ } ok(true); };
    } catch { ok(false); }
  });
}

// The browser's promise to keep the site's storage (saves and game files) when the disk runs low. Most browsers decide by
// themselves and are asked at the start. asks: Firefox puts the question to the player, and says nothing until they answer:
// so it comes with the first save of the visit, and not over a game in full screen (inFull; onLeave(f): f once, when the
// player leaves it). The start never waits longer than ms. onAnswer(kept): an answer after start() gave its own.
// Chromium deletes the storage of the sites without the promise once the disk is low (under 2 GB or 10 % free), 5 minutes after it
// starts, with the page open too. It gives the promise to a site that is installed, or among the player's 10 most important ones: used a
// lot, bookmarked, or with notifications allowed. So a no at the first visit is asked again (web/README.md, "Saves the browser deleted").
const PROMISED = 'kept', NOT_PROMISED = 'may be cleared when the disk is nearly full';
export function keepAsk({ storage = globalThis.navigator?.storage, asks = false, ms = 2000, inFull = () => false, onLeave = () => {}, onAnswer = () => {}, now = Date.now } = {}) {
  let kept = 'unknown', asked = false, begun = false, last = 0;
  const answer = (yes) => { kept = yes ? PROMISED : NOT_PROMISED; if (begun) onAnswer(kept); };
  const ask = async () => { last = now(); try { answer(await storage.persist()); } catch { /* as it was */ } };
  const read = async () => {
    try {
      if (!storage?.persist) return;
      const had = await storage.persisted();
      if (had || asks) answer(had); else await ask();
    } catch { /* unknown */ }
  };
  // Once more, unless the browser asks the player or was asked in the last ms; true: it promises.
  const again = async (since = 0) => {
    if (begun && !asks && storage?.persist && kept !== PROMISED && now() - last >= since) {
      last = now();
      try { if (await storage.persist()) answer(true); } catch { /* as it was */ }
    }
    return kept === PROMISED;
  };
  return {
    again,
    kept: () => kept === PROMISED,
    // 'kept', 'may be cleared when the disk is nearly full' or 'unknown'.
    async start() {
      await Promise.race([read(), new Promise((r) => { setTimeout(r, ms); })]);
      begun = true;
      return kept;
    },
    // A save of the player's has reached the storage.
    saved() {
      if (!asks) { void again(10 * 60000); return; }
      if (asked || !storage?.persist || kept === PROMISED) return;
      asked = true;
      if (inFull()) onLeave(ask); else void ask();
    },
  };
}

// The reason and a line with Download for each save. t: the page's translation; esc: escapes HTML.
export const WHY = {
  full: { key: 'The disk, or the room the browser gives this site, is full.' },
  refused: { key: 'The browser refuses to keep data for this site: a setting that blocks it, or a private window.' },
  other: { key: 'The browser\'s storage did not take it.' },
};
export function keptHtml(rows, { t, esc }) {
  const why = ['refused', 'full', 'other'].find((w) => rows.some((r) => r.why === w)) ?? 'other';
  const lost = rows.some((r) => !r.cloud);
  return `<p><b>${esc(t('NOT saved in this browser'))}</b> ${esc(t(WHY[why].key))}${
    lost ? ` ${esc(t('Download the save now: it is only in this tab, and is lost when the tab closes or loads again.'))}` : ''}</p>
    <ul class="notkept-list">${rows.map((r) => `<li><span class="notkept-name"><span data-raw>${esc(r.name)}</span>${r.cloud === null ? ''
    : ` <span class="small">${esc(r.cloud ? t('In Cloud Saves: it comes back at the next start.') : t('Not in Cloud Saves yet.'))}</span>`}${
      r.older ? ` <span class="small">${esc(t('The version before it is still in this browser.'))}</span>` : ''}</span>
      <button${r.cloud ? '' : ' class="primary"'} data-notkept-download="${esc(r.name)}">${esc(t('Download'))}</button></li>`).join('')}</ul>`;
}
