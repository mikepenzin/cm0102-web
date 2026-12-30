// What the pictures to share have in common: Season review's (review.js) and a career's (diarycard.js). The picture's
// ground, letters and foot, and what Share, Save picture and the copied text do, with a link from shares.mjs.
import { language, t } from './i18n.js';

export const SITE = 'cm0102.app';
export const SITE_URL = `https://${SITE}`;
export const PICTURE = { width: 1200, height: 675 };          // the size Reddit, Discord and X show whole
export const MARGIN = 60;

export const font = (size, weight = 400) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
// The canvas at its size with the dark green ground: { c, fit }. fit(text, size, weight, max): the largest size up to
// size at which text fits in max.
export function pictureGround(canvas) {
  const W = PICTURE.width, H = PICTURE.height;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(0, 0, 0, 0, 0, W * 1.2);
  g.addColorStop(0, '#1f3d2e'); g.addColorStop(0.45, '#0d1a14'); g.addColorStop(1, '#070b09');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.textBaseline = 'alphabetic';
  return { c, fit(text, size, weight, max) {
    let s = size;
    for (; s > 12; s -= 2) { c.font = font(s, weight); if (c.measureText(text).width <= max) break; }
    return s;
  } };
}
// The trophies in a gold pill at y; gives where it ends: { x, y }.
export function pictureTrophies({ c, fit }, text, y) {
  const size = fit(text, 30, 700, PICTURE.width - 2 * MARGIN - 48);
  c.font = font(size, 700);
  const w = c.measureText(text).width + 44, h = size + 22;
  c.fillStyle = '#e3b341'; c.beginPath(); c.roundRect(MARGIN, y, w, h, h / 2); c.fill();
  c.fillStyle = '#1a1300'; c.fillText(text, MARGIN + 22, y + h - 13 - size * 0.12);
  return { x: MARGIN + w, y: y + h };
}
// The foot: what the game is, and the site.
export function pictureFoot(c) {
  const W = PICTURE.width, H = PICTURE.height;
  c.fillStyle = '#a9bdb2'; c.font = font(26, 400); c.fillText(t('Championship Manager 01/02, played in the browser'), MARGIN, H - 50);
  c.fillStyle = '#35b673'; c.font = font(34, 700); c.textAlign = 'right'; c.fillText(SITE, W - MARGIN, H - 50); c.textAlign = 'left';
}

const blobOf = (canvas, type, quality) => new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), type, quality));

// Share, as a song from Spotify: a text with a link (shares.mjs) whose preview in the app is the picture. On a phone the
// share sheet takes them; on a computer they go to the clipboard, to paste into a post. The link is made once for a key
// and a language; one that comes after the player left that picture is not used (the next press of Share there takes it).
// Without one (signed out, or the server did not take it), a phone shares the picture file with the text, and a computer
// saves the picture and copies the text.
// what: the log's word for it ('season review'). kind: shares.mjs's ('' or 'career'). linkInLog: whether the log may hold
// the link. The functions take an item, { key, canvas(), title(), text(url?), file(), fileTitle(), label (the log's),
// still() (the player still sees this picture: its screen is there and its window open), onLink(url) (show the text with
// it) }. account: account.js, or none. Whatever is waited for, nothing goes out (sheet, download, copied text, link,
// message) once the player left the picture, the language or the account is another one, there and back too.
export function createSharer({ log, toast, what, kind = '', linkInLog = true, account = null }) {
  // turn(): another number for each change of account. A link, or a picture kept for a second press, is its turn's alone.
  const who = () => account?.me?.user?.id ?? null;
  let id = who(), turns = 0;
  const turn = () => { if (who() !== id) { id = who(); turns++; } return turns; };
  account?.onAccountChange(turn);
  const links = new Map(), ready = new Set(), keyOf = (it) => `${it.key}|${language()}|${turn()}`;
  // As it is now: true while the same thing is shown to the same account.
  const stays = (it) => { const key = keyOf(it); return () => it.still() && keyOf(it) === key; };
  function linkFor(it, here) {
    const key = keyOf(it);
    let link = links.get(key);
    if (!link || (!link.posted && !link.here())) {         // one left before its upload began never comes: another
      link = { here, posted: false };
      const mine = link;
      link.made = (async () => {
        const jpeg = await blobOf(it.canvas(), 'image/jpeg', 0.9);
        if (!here()) throw new Error('left before it was made');
        mine.posted = true;
        const q = new URLSearchParams({ title: it.title(), text: it.text(), lang: language(), ...(kind ? { kind } : {}) });
        const answer = await fetch(`/api/shares?${q}`, { method: 'POST', body: jpeg, headers: { 'Content-Type': 'image/jpeg', 'x-cm': '1' } });
        const got = await answer.json().catch(() => ({}));
        if (!answer.ok || !got.url) throw new Error(got.error ?? `HTTP ${answer.status}`);
        log(`page: ${what} link ${linkInLog ? `${got.url} ` : ''}(${it.label})`);
        return got.url;
      })();
      link.made.catch((err) => { if (links.get(key) === mine) links.delete(key); log(`page: share link: ${err.message}`); });
      links.set(key, link);
    }
    return link.made;
  }
  const phone = () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches;

  // false: left while the picture was made, nothing was downloaded.
  async function save(it, here = stays(it)) {
    const picture = await blobOf(it.canvas(), 'image/png');
    if (!here()) return false;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(picture); a.download = it.file();
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    return true;
  }

  // The upload may take the press's moment: a browser opens the share sheet only for some seconds after a press, then it wants another one.
  // ready: the pictures without a link whose sheet was refused so. The next press opens it at once, with no upload to wait for again.
  const again = (url) => toast(url ? t('Your link is ready: press Share again.') : t('Your picture is ready: press Share again.'));
  const refused = (err) => err?.name === 'NotAllowedError';

  async function send(it) {
    const here = stays(it), key = keyOf(it), link = ready.delete(key) ? Promise.resolve(null) : linkFor(it, here), left = () => log(`page: share of ${it.label} left before its link came`);
    if (phone()) {
      let url = null;
      try { url = await link; } catch { /* no link: the picture itself */ }
      if (!here()) { left(); return; }
      if (url) {
        it.onLink(url);
        try { await navigator.share({ title: it.title(), text: it.text(url) }); log(`page: ${what} link shared (${it.label})`); }
        catch (err) {
          if (refused(err)) { if (here()) again(url); }
          else if (err?.name !== 'AbortError') log(`page: share: ${err.message}`);
        }
        return;
      }
      const picture = await blobOf(it.canvas(), 'image/png');
      if (!here()) { left(); return; }
      const data = { files: [new File([picture], it.file(), { type: 'image/png' })], text: it.text(), title: it.fileTitle() };
      if (navigator.canShare?.(data)) {
        try { await navigator.share(data); log(`page: ${what} shared (${it.label})`); }
        catch (err) { if (refused(err)) { if (here()) { ready.add(key); again(null); } } else if (err?.name !== 'AbortError') log(`page: share: ${err.message}`); }
        return;
      }
    }
    // A computer: the text with its link to the clipboard at the press (Safari wants that), the link as it comes. A link
    // that comes after the player left fails the write: the clipboard keeps what it had.
    const text = link.then((url) => it.text(url), () => null)
      .then((v) => { if (!here()) throw new Error('left before its link came'); return v; });
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((v) => new Blob([v ?? it.text()], { type: 'text/plain' })) })]);
      const url = await link.catch(() => null);
      if (!here()) { left(); return; }
      if (url) {
        it.onLink(url);
        toast(t('Text and link copied: paste them into your post on Discord, Reddit or X, and the picture shows with the link.'), { ms: 7000 });
        log(`page: ${what} link copied (${it.label})`);
        return;
      }
    } catch (err) { log(`page: share: the clipboard took nothing: ${err?.message}`); }
    if (!here() || !await save(it, here) || !here()) return;
    let copied = true;
    try { await navigator.clipboard.writeText(it.text()); } catch { copied = false; }
    if (!here()) return;
    toast(copied ? t('Picture saved and text copied: add both to your post.') : t('Picture saved, but the text was not copied: press Copy text, then add both to your post.'), { ms: 6000 });
  }

  // made(it): the promise of a link made before for this item, or undefined.
  return { send, save, turn, made: (it) => links.get(keyOf(it))?.made };
}
