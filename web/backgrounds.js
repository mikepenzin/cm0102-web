// Backgrounds (docs/superpowers/specs/2026-12-03-own-backgrounds-design.md): the player chooses the game's background
// pictures in Settings, Options: the game's own, one of the sets that the admin offers every player (backgrounds.mjs,
// GET /api/backgrounds), or, for a Club Legend, pictures of their own, kept in this browser (IndexedDB) and in their
// Cloud Saves (/api/backgrounds/mine). At each start, before the game reads Pictures/pics.cfg, the page writes the
// chosen pictures into the engine's file system as RGN files of the screen's size and a pics.cfg whose pool names them
// (bgpics.js). A feature of features.js ('backgrounds'): Club Legends first; own pictures stay a Club Legend's.
import { onLanguage, t } from './i18n.js';
import { coverCrop, picsCfgWith, rgnOf, screenOf } from './bgpics.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CHOICE = 'cm0102-backgrounds';            // localStorage: { pick: 'game' | 'set' | 'mine' | 'mine+game' | 'mine+set', set }
const GONE = 'cm0102-backgrounds-gone';         // own pictures deleted here and not yet in the cloud: [id]
const DB = 'cm0102-backgrounds', STORE = 'pics';
const MAX_OWN = 12, AT_START = 12;              // own pictures kept; pictures written at one start (each 2 MB in widescreen)
const OWN_W = 1600, OWN_H = 1000, OWN_QUALITY = 0.85;
const CACHE = 'cm0102-backgrounds';             // the sets' pictures, by URL (Cache API)

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* this visit only */ } };
const hexId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

// ---- This browser's own pictures (IndexedDB): { id, blob (JPEG), added } ----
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
export const ownPictures = () => tx('readonly', (s) => s.getAll()).then((l) => l.sort((a, b) => a.added - b.added)).catch(() => []);
const putOwn = (p) => tx('readwrite', (s) => s.put(p));
const dropOwn = (id) => tx('readwrite', (s) => s.delete(id));

// A picture (Blob) drawn into w x h, the middle of it in the screen's shape. Returns the canvas.
async function drawn(blob, w, h) {
  const img = await createImageBitmap(blob);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const { sx, sy, sw, sh } = coverCrop(img.width, img.height, w, h);
  c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  img.close?.();
  return c;
}
const jpegOf = (canvas, q) => new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));

// me(): the account as /api/me says it (account.js); access(): features.js 'backgrounds' ({ state, badge, locked });
// signIn(), joining(): as Membership's (account.js); log.
export function mountBackgrounds({ me, access, signIn = () => {}, joining = () => {}, log = () => {} }) {
  const box = $('settings-backgrounds');
  let sets = null, pending = null;                // the admin's sets (null: not asked yet); a picture to add, cropped
  const legend = () => { const u = me()?.user; return Boolean(u && (u.level === 'legend' || u.admin)); };
  const choice = () => {
    const c = read(CHOICE, { pick: 'game' });
    const own = c.pick.startsWith('mine') && !legend() ? 'game' : c.pick;   // no longer a Club Legend: own pictures go
    const set = (sets ?? []).find((s) => s.id === c.set);
    if ((own === 'set' || own === 'mine+set') && sets && !set) return { pick: own === 'set' ? 'game' : 'mine', set: null };
    return { pick: own, set: c.set ?? null };
  };

  async function loadSets() {
    try {
      const r = await fetch('/api/backgrounds');
      sets = r.ok ? (await r.json()).sets ?? [] : [];
    } catch { sets = []; }
  }
  const picUrl = (set, pic, thumb = false) => `/api/backgrounds/sets/${set}/${pic}${thumb ? '.thumb' : ''}.jpg`;

  // ---- The cloud of a Club Legend: one round, both ways (ids are random: a picture is never changed, only added or
  // deleted). Deletions made here go first, then what the cloud lacks goes up, then what this browser lacks comes down.
  let syncing = null;
  function sync() {
    if (!legend()) return Promise.resolve();
    syncing ??= (async () => {
      try {
        for (const id of read(GONE, [])) {
          const r = await fetch(`/api/backgrounds/mine/${id}`, { method: 'DELETE', credentials: 'same-origin', headers: { 'x-cm': '1' } });
          if (r.ok || r.status === 404) write(GONE, read(GONE, []).filter((x) => x !== id));
        }
        const r = await fetch('/api/backgrounds/mine', { credentials: 'same-origin' });
        if (!r.ok) return;
        const cloud = new Map(((await r.json()).pictures ?? []).map((p) => [p.id, p]));
        const local = await ownPictures();
        for (const p of local) {
          if (cloud.has(p.id)) continue;
          const up = await fetch(`/api/backgrounds/mine/${p.id}`, { method: 'PUT', credentials: 'same-origin',
            headers: { 'content-type': 'image/jpeg', 'x-cm': '1' }, body: p.blob });
          if (!up.ok) log(`page: backgrounds: ${p.id} not sent to the cloud (${up.status})`);
        }
        const here = new Set(local.map((p) => p.id));
        for (const [id, p] of cloud) {
          if (here.has(id) || read(GONE, []).includes(id)) continue;
          const g = await fetch(`/api/backgrounds/mine/${id}`, { credentials: 'same-origin' });
          if (g.ok) await putOwn({ id, blob: await g.blob(), added: Date.parse(p.added) || Date.now() });
        }
      } catch (e) { log(`page: backgrounds: cloud: ${e?.message ?? e}`); }
      finally { syncing = null; }
    })();
    return syncing;
  }

  // ---- Settings, Options: the section ----
  async function draw() {
    if (!box) return;
    const a = access();
    if (a.state === 'locked') { box.innerHTML = `<h3>${esc(t('Backgrounds'))}</h3>${a.locked}`; return; }
    if (sets === null) await loadSets();
    const c = choice(), own = legend() ? await ownPictures() : [];
    const opts = [['game', null, t("The game's pictures")], ...sets.map((s) => ['set', s.id, s.name])];
    if (legend()) {
      opts.push(['mine', null, t('My pictures')], ['mine+game', null, t("My pictures and the game's")]);
      for (const s of sets) opts.push(['mine+set', s.id, t('My pictures and {set}', { set: s.name })]);
    }
    const value = (pick, set) => (set ? `${pick}:${set}` : pick);
    const now = value(c.pick, c.pick.endsWith('set') ? c.set : null);
    const shown = c.pick.endsWith('set') ? sets.find((s) => s.id === c.set) : null;
    box.innerHTML = `<h3>${esc(t('Backgrounds'))}${a.badge ?? ''}</h3>
      <p class="row lang-row"><label for="bg-pick">${esc(t('Pictures'))}</label> <select id="bg-pick">${opts.map(([p, s, label]) =>
        `<option value="${esc(value(p, s))}"${value(p, s) === now ? ' selected' : ''}${s ? ' data-raw' : ''}>${esc(label)}</option>`).join('')}</select></p>
      ${shown ? `<div class="bg-strip">${shown.pictures.slice(0, 8).map((p) => `<img src="${picUrl(shown.id, p.id, true)}" alt="" loading="lazy">`).join('')}</div>` : ''}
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
    if (e.target.id === 'bg-pick') {
      const [pick, set = null] = e.target.value.split(':');
      write(CHOICE, { pick, set });
      log(`page: backgrounds: ${e.target.value}`);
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
    if (e.target.id === 'bg-ok' && pending) {
      if ((await ownPictures()).length < MAX_OWN) await putOwn({ id: hexId(), blob: pending, added: Date.now() });
      pending = null;
      await draw();
      sync().then(draw);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      await dropOwn(del.dataset.del);
      write(GONE, [...new Set([...read(GONE, []), del.dataset.del])]);
      await draw();
      sync();
    }
  });
  onLanguage(() => { if (box && !box.closest('[hidden]')) draw(); });

  return {
    // Settings, Options is shown: the section, and the own pictures of the cloud.
    show() { draw(); sync().then(() => draw()); },
    sync,
    // Before the game starts (loader.js): the chosen pictures into /game/Pictures as RGN of the screen's size, and the
    // pool of pics.cfg. Nothing for the game's own pictures, or when a picture cannot be had (the game's then).
    async prepare(FS, mode) {
      if (access().state === 'locked') return 0;
      if (sets === null) await loadSets();
      await sync();
      const c = choice();
      if (c.pick === 'game') return 0;
      const blobs = [];
      if (c.pick.startsWith('mine')) for (const p of await ownPictures()) blobs.push(p.blob);
      const set = c.pick.endsWith('set') ? sets.find((s) => s.id === c.set) : null;
      if (set) {
        const cache = await caches.open(CACHE).catch(() => null);
        const pics = [...set.pictures].sort(() => Math.random() - 0.5).slice(0, AT_START);
        for (const p of pics) {
          const url = picUrl(set.id, p.id);
          let r = await cache?.match(url);
          if (!r) { r = await fetch(url).catch(() => null); if (r?.ok) cache?.put(url, r.clone()); }
          if (r?.ok) blobs.push(await r.blob());
        }
      }
      const { w, h } = screenOf(mode), names = [];
      try { FS.mkdirTree('/game/Pictures'); } catch { /* there */ }
      for (const b of blobs.slice(0, AT_START)) {
        try {
          const canvas = await drawn(b, w, h);
          const name = `bg${String(names.length + 1).padStart(2, '0')}.rgn`;
          FS.writeFile(`/game/Pictures/${name}`, rgnOf(canvas.getContext('2d').getImageData(0, 0, w, h).data, w, h));
          names.push(name);
        } catch (e) { log(`page: backgrounds: a picture not made (${e?.message ?? e})`); }
      }
      if (!names.length) return 0;
      let cfg = '';
      try { cfg = FS.readFile('/game/Pictures/pics.cfg', { encoding: 'utf8' }); } catch { /* none: the pool only */ }
      FS.writeFile('/game/Pictures/pics.cfg', picsCfgWith(cfg, names, { keepGame: c.pick === 'mine+game' }));
      log(`page: backgrounds: ${names.length} pictures (${c.pick}${set ? ` ${set.name}` : ''}) for the game, ${w}x${h}`);
      return names.length;
    },
  };
}
