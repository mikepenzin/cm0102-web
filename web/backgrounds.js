// Backgrounds (docs/superpowers/specs/2026-12-03-own-backgrounds-design.md): the player chooses the game's background
// pictures in Settings, Backgrounds (a tab of its own): the game's own, one of the sets that the admin offers every player (backgrounds.mjs,
// GET /api/backgrounds), or, for a Club Legend, pictures of their own, kept in this browser (IndexedDB) and in their
// Cloud Saves (/api/backgrounds/mine). At each start, before the game reads Pictures/pics.cfg, the page writes the
// chosen pictures into the engine's file system as RGN files of the screen's size and a pics.cfg whose pool names them
// (bgpics.js). A feature of features.js ('backgrounds'): Club Legends first; own pictures stay a Club Legend's.
import { onLanguage, t } from './i18n.js';
import { waitingHtml } from './ui.js';
import { DIM, coverCrop, pictureFrame, picsCfgWith, rgnOf, startShares } from './bgpics.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHOICE = 'cm0102-backgrounds';            // localStorage: { pick: 'game' | 'set' | 'mine' | 'mine+game' | 'mine+set', set }
const GONE = 'cm0102-backgrounds-gone:';        // + the account: its own pictures deleted here, not yet in the cloud: [id]
const DB = 'cm0102-backgrounds', STORE = 'pics';
const MAX_OWN = 12;                             // own pictures kept (a set's are the admin's: all of them at each start)
const OWN_W = 1600, OWN_H = 1000, OWN_QUALITY = 0.85;
const CACHE = 'cm0102-backgrounds';             // the sets' pictures, by URL (Cache API)
const DEADLINE = 5000;                          // ms a start waits for a set (its list and pictures), then the game's

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* this visit only */ } };
const shuffled = (l) => [...l].sort(() => Math.random() - 0.5);
const hexId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- This browser's own pictures (IndexedDB): { id, blob (JPEG), added, owner } ----
// One store for every account signed in on this browser: each picture names its account (owner: the email), and only
// that account's are listed, shown, used or sent to the cloud. One kept without an owner (before 4 December 2026) is
// no one's.
function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  try {
    return await new Promise((resolve, reject) => {
      const s = d.transaction(STORE, mode).objectStore(STORE), r = fn(s);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  } finally { d.close(); }
}
export const ownPictures = (owner) => (owner ? tx('readonly', (s) => s.getAll()) : Promise.resolve([]))
  .then((l) => l.filter((p) => p.owner === owner).sort((a, b) => a.added - b.added)).catch(() => []);
const putOwn = (p) => tx('readwrite', (s) => s.put(p));
const dropOwn = (id) => tx('readwrite', (s) => s.delete(id));

// A picture (Blob) drawn into w x h, the middle of it in the shape of box (all of the canvas when none; the rest of the
// canvas then has the picture too, for the edges the runtime cuts). Returns the canvas.
async function drawn(blob, w, h, box = { x: 0, y: 0, w, h }) {
  const img = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (const b of box.w === w && box.h === h ? [box] : [{ x: 0, y: 0, w, h }, box]) {
    const { sx, sy, sw, sh } = coverCrop(img.width, img.height, b.w, b.h);
    g.drawImage(img, sx, sy, sw, sh, b.x, b.y, b.w, b.h);
  }
  img.close?.();
  return c;
}
// A phone or tablet: its pictures are smaller and fewer (bgpics.js pictureFrame).
const small = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
const jpegOf = (canvas, q) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));

// me(): the account as /api/me says it (account.js); access(): features.js 'backgrounds' ({ state, badge, locked });
// signIn(), joining(): as Membership's (account.js); log.
// onApplied(): Apply kept a new choice (loader.js: with a game running, it offers to restart it to show the pictures).
export function mountBackgrounds({ me, access, signIn = () => {}, joining = () => {}, onApplied = () => {}, log = () => {} }) {
  const box = $('settings-backgrounds');
  let sets = null, pending = null;                // the admin's sets (null: not asked yet); a picture to add, cropped
  // The choice in the tab, not applied yet ({ pick, set }, null: the one kept); applied: Apply was just pressed.
  let draft = null, applied = false;
  const legend = () => { const u = me()?.user; return Boolean(u && (u.level === 'legend' || u.admin)); };
  const owner = () => (legend() ? String(me().user.email ?? '').toLowerCase() || null : null);
  const gone = (o) => read(GONE + o, []), setGone = (o, ids) => write(GONE + o, ids);
  const choice = () => {
    const c = read(CHOICE, { pick: 'game' });
    const own = c.pick.startsWith('mine') && !legend() ? 'game' : c.pick;   // no longer a Club Legend: own pictures go
    const set = (sets ?? []).find((s) => s.id === c.set);
    if ((own === 'set' || own === 'mine+set') && sets && !set) return { pick: own === 'set' ? 'game' : 'mine', set: null };
    return { pick: own, set: c.set ?? null };
  };

  // The admin's sets, kept once had; not reached (or not in time): none this time, asked again next time.
  async function loadSets(signal) {
    try {
      const r = await fetch('/api/backgrounds', { signal });
      if (r.ok) sets = (await r.json()).sets ?? [];
    } catch { /* none this time */ }
    return sets ?? [];
  }
  const picUrl = (set, pic, thumb = false) => `/api/backgrounds/sets/${set}/${pic}${thumb ? '.thumb' : ''}.jpg`;

  // ---- The cloud of a Club Legend: one round, both ways (ids are random: a picture is never changed, only added or
  // deleted). Deletions made here go first; then what the cloud lists as deleted (on another device) goes from here,
  // what the cloud lacks goes up and what this browser lacks comes down. A round is for one account: another signed
  // in stops it (its requests are cancelled, and it changes nothing after), so no picture goes to another account.
  // Each request names that account (X-CM-Account): when another tab has signed in to another one since (the cookie
  // is the browser's, not this tab's), the server refuses it (409) before this tab hears of the change, and the round ends.
  let run = null;                                 // { owner, ctrl, done }
  function sync() {
    const o = owner();
    if (run && run.owner === o) return run.done;
    run?.ctrl.abort();
    if (!o) { run = null; return Promise.resolve(); }
    const ctrl = new AbortController(), signal = ctrl.signal, mine = { owner: o, ctrl };
    const live = () => !signal.aborted && owner() === o;
    const call = (path, opts = {}) => {
      if (!live()) throw new Error('account changed');
      return fetch(`/api/backgrounds/mine${path}`, { credentials: 'same-origin', signal, ...opts,
        headers: { ...(opts.method && opts.method !== 'GET' ? { 'x-cm': '1' } : {}), 'x-cm-account': encodeURIComponent(o), ...opts.headers } })
        .then((r) => {
          if (r.status !== 409) return r;
          log('page: backgrounds: cloud: another account is signed in in this browser now: this round stops');
          ctrl.abort();
          throw new Error('another account');
        });
    };
    mine.done = (async () => {
      try {
        for (const id of gone(o)) {
          const r = await call(`/${id}`, { method: 'DELETE' });
          if (r.ok || r.status === 404) setGone(o, gone(o).filter((x) => x !== id));
        }
        const r = await call('');
        if (!r.ok) return;
        const list = await r.json();
        const cloud = new Map((list.pictures ?? []).map((p) => [p.id, p])), deleted = new Set(list.deleted ?? []);
        if (!live()) return;
        for (const p of await ownPictures(o)) if (deleted.has(p.id)) await dropOwn(p.id);
        const local = await ownPictures(o);
        for (const p of local) {
          if (cloud.has(p.id)) continue;
          const up = await call(`/${p.id}`, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: p.blob });
          if (up.status === 410 && live()) await dropOwn(p.id);   // deleted on another device
          else if (!up.ok) log(`page: backgrounds: ${p.id} not sent to the cloud (${up.status})`);
        }
        const here = new Set(local.map((p) => p.id));
        for (const [id, p] of cloud) {
          if (here.has(id) || deleted.has(id) || gone(o).includes(id)) continue;
          const g = await call(`/${id}`);
          const blob = g.ok ? await g.blob() : null;
          if (blob && live()) await putOwn({ id, blob, added: Date.parse(p.added) || Date.now(), owner: o });
        }
      } catch (e) { if (live()) log(`page: backgrounds: cloud: ${e?.message ?? e}`); }
      finally { if (run === mine) run = null; }
    })();
    run = mine;
    return mine.done;
  }

  // ---- Settings, Backgrounds: the tab ----
  // Each draw reads the state after its waits, and only the latest one writes the tab: an older draw that ends later
  // (a slow IndexedDB, the cloud's round) would show an older choice.
  let draws = 0;
  async function draw() {
    if (!box) return;
    const mine = ++draws;
    const a = access();
    if (a.state === 'locked') { box.innerHTML = a.locked; return; }
    if (!sets && !box.childElementCount) box.innerHTML = waitingHtml();
    const list = sets ?? await loadSets();
    const own = await ownPictures(owner());
    if (mine !== draws) return;
    const kept = choice(), c = draft ?? kept;
    const changed = Boolean(draft) && (draft.pick !== kept.pick || (draft.set ?? null) !== (kept.set ?? null));
    // The choice: the game's pictures, a set or (a Club Legend) My pictures only; and Use my own pictures, to add a Club
    // Legend's to the game's or the set's (ticked, and not to be changed, with My pictures).
    const opts = [['game', null, t("The game's pictures")], ...list.map((s) => ['set', s.id, s.name])];
    if (legend()) opts.push(['mine', null, t('My pictures')]);
    const value = (pick, set) => (set ? `${pick}:${set}` : pick);
    const base = c.pick === 'mine' ? 'mine' : c.pick.replace(/^mine\+/, '');
    const now = value(base, base === 'set' ? c.set : null);
    const shown = c.pick.endsWith('set') ? list.find((s) => s.id === c.set) : null;
    box.innerHTML = `<p class="row lang-row"><label for="bg-pick">${esc(t('Pictures'))}</label> <select id="bg-pick">${opts.map(([p, s, label]) =>
        `<option value="${esc(value(p, s))}"${value(p, s) === now ? ' selected' : ''}${s ? ' data-raw' : ''}>${esc(label)}</option>`).join('')}</select>
        <button id="bg-apply" class="small${changed ? ' primary' : ''}"${changed ? '' : ' disabled'}>${esc(t('Apply'))}</button>${a.badge ?? ''}</p>
      ${applied && !changed ? `<p class="small" id="bg-applied" role="status">${esc(t('Applied: the game shows these pictures from its next start.'))}</p>` : ''}
      ${legend() ? `<label class="small check bg-mine"><input type="checkbox" id="bg-mine"${c.pick.startsWith('mine') ? ' checked' : ''}${c.pick === 'mine' ? ' disabled' : ''}> <span>${esc(t('Use my own pictures'))}</span></label>` : ''}
      ${shown ? `<div class="bg-strip">${shown.pictures.map((p) => `<img src="${picUrl(shown.id, p.id, true)}" alt="" loading="lazy">`).join('')}</div>` : ''}
      ${legend() ? `<div id="bg-own"><p class="small"><b>${esc(t('Your own pictures'))}</b> (${own.length}/${MAX_OWN})</p>
        <div class="bg-strip">${own.map((p) => `<span class="bg-own"><img data-own="${esc(p.id)}" alt=""><button class="small" data-del="${esc(p.id)}" aria-label="${esc(t('Delete'))}">×</button></span>`).join('')}</div>
        ${pending ? `<div class="bg-pending"><img id="bg-preview" alt=""><p class="row"><button id="bg-ok">${esc(t('OK'))}</button> <button id="bg-cancel">${esc(t('Cancel'))}</button></p></div>`
          : own.length < MAX_OWN ? `<p><label class="button small" for="bg-file">${esc(t('Add a picture'))}</label><input id="bg-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></p>` : ''}</div>`
        : `<p class="small">${esc(t('Your own background pictures are for Club Legends.'))} ${me()?.user ? '' : `<button class="small" data-bg-signin>${esc(t('Sign in'))}</button> `}${me()?.offer?.url ? `<a class="early-join" href="${esc(me().offer.url)}" target="_blank" rel="noopener">${esc(t('Become a Club Legend'))}</a>` : ''}</p>`}
      <p class="small">${esc(t('From the next start of the game. Turn on Background Changes in the game\'s Game Settings to see a new picture on each screen.'))}</p>`;
    for (const img of box.querySelectorAll('img[data-own]')) {
      const p = own.find((x) => x.id === img.dataset.own);
      if (p) { img.src = URL.createObjectURL(p.blob); img.onload = () => URL.revokeObjectURL(img.src); }
    }
    if (pending) { const pv = $('bg-preview'); pv.src = URL.createObjectURL(pending); pv.onload = () => URL.revokeObjectURL(pv.src); }
  }

  box?.addEventListener('change', async (e) => {
    if (e.target.id === 'bg-pick' || e.target.id === 'bg-mine') {
      const [base, set = null] = $('bg-pick').value.split(':');
      // Use my own pictures adds them to the game's or the set's; coming from My pictures it starts unticked.
      // Kept only with Apply.
      const was = (draft ?? choice()).pick, tick = $('bg-mine');
      const mine = Boolean(tick?.checked) && !(e.target.id === 'bg-pick' && was === 'mine');
      const pick = base === 'mine' ? 'mine' : mine ? `mine+${base}` : base;
      draft = { pick, set };
      applied = false;
      draw();
    } else if (e.target.id === 'bg-file' && e.target.files?.[0]) {
      const f = e.target.files[0];
      if (f.size > 15 << 20) { log('page: backgrounds: a picture over 15 MB'); return; }
      try { pending = await jpegOf(await drawn(f, OWN_W, OWN_H), OWN_QUALITY); }
      catch (err) { log(`page: backgrounds: not a picture (${err?.message ?? err})`); pending = null; }
      draw();
    }
  });
  box?.addEventListener('click', async (e) => {
    if (e.target.closest('[data-bg-signin], [data-early-signin]')) { signIn(); return; }
    if (e.target.closest('.early-join')) { joining(); return; }
    if (e.target.id === 'bg-cancel') { pending = null; draw(); return; }
    if (e.target.id === 'bg-apply' && draft) {
      write(CHOICE, draft);
      log(`page: backgrounds: ${draft.pick}${draft.set ? `:${draft.set}` : ''}`);
      draft = null;
      applied = true;
      draw();
      onApplied();                                     // at once: no wait in between (the tab draws on beside it)
      return;
    }
    if (e.target.id === 'bg-ok' && pending) {
      const o = owner();
      if (o && (await ownPictures(o)).length < MAX_OWN) await putOwn({ id: hexId(), blob: pending, added: Date.now(), owner: o });
      pending = null;
      await draw();
      sync().then(draw);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      const o = owner();
      if (!o) return;
      await dropOwn(del.dataset.del);
      setGone(o, [...new Set([...gone(o), del.dataset.del])]);
      await draw();
      sync();
    }
  });
  onLanguage(() => { if (box && !box.closest('[hidden]')) draw(); });

  return {
    // Settings, Backgrounds is shown: the section, and the own pictures of the cloud.
    show() { draft = null; applied = false; draw(); sync().then(() => draw()); },
    sync,
    // Before the game starts (loader.js): the chosen pictures into /game/Pictures as RGN of the screen's size, and the
    // pool of pics.cfg. Nothing for the game's own pictures (and nothing asked of the network). The start does not wait
    // for the cloud (its round goes on beside the game): own pictures are this browser's; a set's list and pictures have
    // DEADLINE, then what came (and own pictures in the set's places), else the game's pictures.
    async prepare(FS, mode) {
      if (access().state === 'locked' || read(CHOICE, { pick: 'game' }).pick === 'game') return 0;
      sync();
      const signal = AbortSignal.timeout(DEADLINE);
      if (read(CHOICE, {}).pick?.endsWith('set') && sets === null) await loadSets(signal);
      const c = choice();
      if (c.pick === 'game') return 0;
      // A computer: every picture of the set (40 at most, backgrounds.mjs) and of the player's own (12 at most). A phone
      // or tablet: 16 at random, half each when both (pictureFrame, startShares). The set's come six at a time, what came
      // by the deadline (the browser keeps each, so the next start has them at once).
      const frame = pictureFrame(mode, small());
      const ownAll = c.pick.startsWith('mine') ? shuffled(await ownPictures(owner())).slice(0, MAX_OWN) : [];
      const set = c.pick.endsWith('set') ? (sets ?? []).find((s) => s.id === c.set) : null;
      const [nOwn, nSet] = startShares(ownAll.length, set?.pictures.length ?? 0, frame.places);
      const blobs = ownAll.slice(0, nOwn).map((p) => p.blob);
      if (set) {
        const cache = await caches.open(CACHE).catch(() => null), got = [], todo = shuffled(set.pictures).slice(0, nSet);
        const one = async (p) => {
          const url = picUrl(set.id, p.id);
          try {
            let r = await cache?.match(url);
            if (!r) { r = await fetch(url, { signal }); if (r.ok) await cache?.put(url, r.clone()).catch(() => {}); }
            if (r.ok) got.push(await r.blob());
          } catch { /* not in time, or not there */ }
        };
        await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length && !signal.aborted) await one(todo.shift()); }));
        if (got.length < nSet) log(`page: backgrounds: ${got.length} of ${nSet} pictures of the set ${signal.aborted ? 'in time' : 'reached'}`);
        blobs.push(...got, ...ownAll.slice(nOwn, nOwn + nSet - got.length).map((p) => p.blob));
      }
      const { w, h, box } = frame, names = [];
      try { FS.mkdirTree('/game/Pictures'); } catch { /* there */ }
      for (const b of blobs) {
        try {
          const canvas = await drawn(b, w, h, box);
          const name = `bg${String(names.length + 1).padStart(2, '0')}.rgn`;
          FS.writeFile(`/game/Pictures/${name}`, rgnOf(canvas.getContext('2d').getImageData(0, 0, w, h).data, w, h, { dim: DIM }));
          names.push(name);
        } catch (e) { log(`page: backgrounds: a picture not made (${e?.message ?? e})`); }
      }
      if (!names.length) return 0;
      let cfg = '';
      try { cfg = FS.readFile('/game/Pictures/pics.cfg', { encoding: 'utf8' }); } catch { /* none: the pool only */ }
      FS.writeFile('/game/Pictures/pics.cfg', picsCfgWith(cfg, names, { keepGame: c.pick === 'mine+game' }));
      log(`page: backgrounds: ${names.length} pictures (${c.pick}${set ? `, background set ${set.name}` : ''}) for the game, ${w}x${h}`);
      return names.length;
    },
  };
}
