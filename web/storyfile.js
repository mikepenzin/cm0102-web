// The story of a career as files to keep and share: a PDF (storypdf.js, laid out by storydraw.js) and one picture (storypicture.js), made
// here, in the browser: nothing is sent to our server. Fetched at the first press of one of its buttons, with the fonts.
import { language, t } from './i18n.js';
import { layPages } from './storydraw.js';
import { lettersOf, readFont, writePdf } from './storypdf.js';
import { layPicture } from './storypicture.js';
import { titleText } from './story.js';

const FAMILY = 'CM Story';
let fonts = null;
// The two fonts, for measuring, for the PDF and for the canvas. After a failure the next press asks again.
function getFonts() {
  fonts ??= Promise.all([['Regular', '400'], ['Bold', '700']].map(async ([name, weight]) => {
    const r = await fetch(`/fonts/Inter-${name}.ttf`);
    if (!r.ok) throw new Error(`the font gave ${r.status}`);
    const bytes = new Uint8Array(await r.arrayBuffer()), face = new FontFace(FAMILY, bytes, { weight });
    document.fonts.add(await face.load());
    return readFont(bytes);
  })).catch((err) => { fonts = null; throw err; });
  return fonts;
}
const kitOf = ([regular, bold], art) => ({ ...lettersOf(regular, bold), art });

export function paintOps(c, ops, art) {
  for (const op of ops) {
    const [what, x, y] = op;
    if (what === 'rect') { c.fillStyle = op[6]; c.beginPath(); if (op[5]) c.roundRect(x, y, op[3], op[4], op[5]); else c.rect(x, y, op[3], op[4]); c.fill(); }
    else if (what === 'line') { c.strokeStyle = op[6]; c.lineWidth = op[5]; c.setLineDash(op[7] ?? []); c.beginPath(); c.moveTo(x, y); c.lineTo(op[3], op[4]); c.stroke(); c.setLineDash([]); }
    else if (what === 'ring') { c.strokeStyle = op[5]; c.lineWidth = op[4]; c.beginPath(); c.arc(x, y, op[3], 0, 2 * Math.PI); c.stroke(); }
    else if (what === 'dot') { c.fillStyle = op[4]; c.beginPath(); c.arc(x, y, op[3], 0, 2 * Math.PI); c.fill(); }
    else if (what === 'ground') { const [, , , w, h, from, to] = op, g = c.createRadialGradient(x, y, 0, x, y, Math.max(w, h)); g.addColorStop(0, from); g.addColorStop(1, to); c.fillStyle = g; c.fillRect(x, y, w, h); }
    else if (what === 'text') { c.fillStyle = op[6]; c.font = `${op[5] ? 700 : 400} ${op[4]}px "${FAMILY}"`; c.fillText(op[3], x, y); }
    else if (what === 'trophy') art.paint(c, x, op[2], op[3], op[4]);
    else if (what === 'clip') { c.save(); c.beginPath(); c.rect(x, y, op[3], op[4]); c.clip(); paintOps(c, op[5], art); c.restore(); }
  }
}
const canvasOf = ({ width, height, ops }, art) => {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d');
  c.lineCap = 'round';
  paintOps(c, ops, art);
  return canvas;
};

const nameOf = (story, end) => `${titleText(story).replace(/\u2013/g, '-').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')}.${end}`;
// kind: 'pdf' or 'picture'. art: trophyart.js, or null. A File.
/** @param {'pdf' | 'picture'} kind @param {any} story @param {{ art?: any, signal?: AbortSignal }} [how] signal: nobody waits for it any more, so it throws before the next piece of work @returns {Promise<File>} */
export async function makeFile(kind, story, { art = null, signal } = {}) {
  const both = await getFonts(), kit = kitOf(both, art);
  signal?.throwIfAborted();
  if (kind === 'pdf') {
    const [regular, bold] = both, bytes = await writePdf(layPages(story, kit), { regular, bold, drawingOf: art?.drawingOf, title: titleText(story), lang: language() });
    signal?.throwIfAborted();
    return new File([bytes], nameOf(story, 'pdf'), { type: 'application/pdf' });
  }
  const canvas = canvasOf(layPicture(story, kit), art);
  try {
    const blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('no picture'))), 'image/png'));
    signal?.throwIfAborted();
    return new File([blob], nameOf(story, 'png'), { type: 'image/png' });
  } finally { canvas.width = canvas.height = 0; }            // an iPhone keeps a canvas's memory for a while after it is gone
}

export function saveFile(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
// true: shared, or the player closed the sheet; false: the browser no longer counts the press (making the file took too long): the
// same file at the next press.
export async function shareFile(file) {
  try { await navigator.share({ files: [file], title: t('My career in Championship Manager 01/02') }); return true; } catch (err) {
    if (err?.name === 'AbortError') return true;
    if (err?.name === 'NotAllowedError') return false;
    throw err;
  }
}
