// The saves the browser deleted (web/README.md, "Saves the browser deleted"). Chromium deletes the whole storage of a site
// that it promised nothing (notkept.js keepAsk) once the disk is low, the page open or not, and tells the page nothing: the
// next visit looked like a new player's. localStorage is left alone (measured, 24 December 2026), so the page keeps a list
// there of the saves this browser has, and says what is gone. The list never leaves the browser: names of saves are not for
// the log, the report or the statistics.
import { savesInStorage } from './vault.js';
import { whyNot } from './notkept.js';

const KEY = 'cm0102-saves-here';
const isRow = (x) => x && typeof x.name === 'string';
const rowOf = ({ name, size, mtime, cloud }) => ({ name, size, mtime: +mtime, cloud: Boolean(cloud) });

// A save is { name, size, mtime, cloud }; cloud: the account's Cloud Saves had it. One of gone() that the cloud gave back has back: true.
export function createSavesNote({ storage } = {}) {
  let saves = [], gone = [], written = '';
  try {
    written = storage.getItem(KEY) ?? '';
    const x = JSON.parse(written);
    if (Array.isArray(x?.saves)) saves = x.saves.filter(isRow);
    if (Array.isArray(x?.gone)) gone = x.gone.filter(isRow);
  } catch { /* none yet, or no storage */ }
  const write = () => {
    const text = JSON.stringify(gone.length ? { saves, gone } : { saves });
    if (text === written) return;
    written = text;
    try { storage.setItem(KEY, text); } catch { /* not kept: nothing is said later */ }
  };
  const lose = (rows) => {
    const names = new Set(rows.map((x) => x.name));
    gone = [...gone.filter((x) => !names.has(x.name)), ...rows];
    saves = saves.filter((x) => !names.has(x.name));
    write();
    return rows.length > 0;
  };
  return {
    list: () => saves,
    // The saves this browser keeps now. cloud: null when this visit cannot say (signed out, no connection): as it was known of the same
    // version. A save that is here again is gone no more (review C361); one that the cloud gave back is told so while it is here. True
    // when gone() has changed.
    note(now) {
      const before = new Map(saves.map((x) => [x.name, x]));
      saves = now.map((f) => {
        const r = rowOf(f), was = before.get(f.name);
        return f.cloud == null && was?.size === r.size && was.mtime === r.mtime ? { ...r, cloud: was.cloud } : r;
      });
      const here = new Map(saves.map((x) => [x.name, x])), was = gone;
      gone = gone.filter((x) => (x.back ? here.has(x.name) : !here.has(x.name) || (x.cloud && here.get(x.name).cloud)))
        .map((x) => (!x.back && here.has(x.name) ? { ...x, back: true } : x));
      write();
      return gone.length !== was.length || gone.some((x, i) => x !== was[i]);
    },
    // The start: the names in the storage. The browser deletes all of a site or nothing: gone only when none is there. What is there
    // again, or was already told as back, is gone no more.
    atStart(names) {
      gone = gone.filter((x) => !x.back && !names.includes(x.name));
      return lose(names.length ? [] : saves);
    },
    // The storage lost these while the page was open.
    lost: (names) => lose(saves.filter((x) => names.includes(x.name))),
    gone: () => gone,
    // The player has read it.
    close() { gone = []; write(); },
  };
}

// What the browser's storage has before the game runs: { names }; { full: true } when the disk is too full for the browser to
// open it (the saves are most likely still in it); null when it does not say, or one of its databases does not open. Makes nothing that is not there.
export function storageNow({ idb = globalThis.indexedDB, saves = (from) => savesInStorage(from, { whole: true }), ms = 3000 } = {}) {
  return new Promise((ok) => {
    setTimeout(() => ok(null), ms);
    const read = () => Promise.resolve(saves(idb)).then((l) => ok({ names: l.map((x) => x.name) })).catch((e) => ok(whyNot(e) === 'full' ? { full: true } : null));
    try {
      const r = idb.open('cm0102-vault');
      r.onupgradeneeded = () => r.transaction.abort();
      r.onsuccess = () => { r.result.close(); read(); };
      r.onerror = (e) => {
        e?.preventDefault?.();
        if (whyNot(r.error) === 'full') ok({ full: true });
        else if (r.error?.name === 'AbortError') read();
        else ok(null);
      };
    } catch { ok(null); }
  });
}

export const DELETED = { key: "Your browser deleted this site's saves, probably because the disk was almost full." };
export const DISK_FULL = { key: "The disk is full, so the browser cannot open its storage: saves kept in this browser cannot be read now. Free some room on the disk, then load the page again." };

// '' when none is missing. gone: createSavesNote's. cloud: this account has Cloud Saves now. plays: a game runs.
export function goneHtml({ gone, cloud, plays, t, esc }) {
  const back = gone.filter((x) => x.back), away = gone.filter((x) => !x.back);
  const names = (l) => l.map((x) => x.name).join(', ');
  const inCloud = away.filter((x) => x.cloud), lost = away.filter((x) => !x.cloud);
  return !gone.length ? '' : `<p><b>${esc(t(DELETED.key))}</b></p><div class="notkept-list">${[
    inCloud.length ? (cloud ? t('Still in your cloud, coming back: {names}', { names: names(inCloud) }) : t('In your cloud, see Account: {names}', { names: names(inCloud) })) : '',
    back.length ? t('Back from your cloud: {names}', { names: names(back) }) : '',
    lost.length ? t('Gone from this browser: {names}', { names: names(lost) }) : '',
    plays ? t('Your game still runs: save it now in the game, then download the save.') : '',
  ].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
}

// Chromium (Chrome, Edge) gives its promise by how the site is used, and never asks: an installed site always has it, a
// bookmarked one unless five bookmarked sites are used more. On an iPhone or iPad every browser is WebKit.
export const decidesByUse = (ua = globalThis.navigator?.userAgent ?? '') => /Chrome\//.test(ua);
// Safari, and every browser of an iPhone or iPad: it deletes a site's storage after 7 days without a visit.
export const isWebKit = (ua = globalThis.navigator?.userAgent ?? '') => /AppleWebKit\//.test(ua) && !/Chrome\//.test(ua);
export const keepTip = (t) => t("Install this site as an app, and your browser won't delete its saves when the disk runs low. A bookmark makes it less likely.");
