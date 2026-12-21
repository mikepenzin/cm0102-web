// A film in chapters, as a HyperFrames project (the online overview, web/test/make-videos.mjs "online-overview"; the plan
// is docs/videos/online-overview.md). videos-compose.mjs makes a film of ONE recording; this makes a film of several parts of
// several recordings (and cards of words), one after the other:
//   title card → for each chapter: its chapter card, then its parts → slogan → end card.
// A part is a stretch of a recording ({ file, from, to, steps }: the capture's clock, its steps as the recorder logged them)
// with the steps' words under it, or a card of words ({ card: { title, lines, note }, seconds }: what could not be recorded,
// said so on the card). Wide is 1920x1080 (16:9, the capture in a frame, the words under it); tall is 1080x1920 (9:16, the
// phone's version: the page's window large, the words big under it). K (4K) is videos-compose.mjs's: CM_VIDEO_4K=0 for 1080p.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { COLORS, K, LOGO, MUSIC_FADE_IN, MUSIC_FADE_OUT, MUSIC_VOLUME, SLOGAN_TEXT, esc, focusOf, r2 } from './videos-compose.mjs';

export const INTRO = 3.8, CHAPTER = 2.4, SLOGAN = 3.6, OUTRO = 3.6, ENTER = 0.45;
const VW = 1280, VH = 800;

export const LAYOUTS = {
  wide: { LW: 1920, LH: 1080, frame: { left: 320, top: 60, w: VW, h: VH }, capTop: 60 + VH + 26, capB: 38, capS: 28, capMax: 1500 },
  tall: { LW: 1080, LH: 1920, frame: { left: 0, top: 250, w: 1080, h: 940 }, capTop: 250 + 940 + 60, capB: 56, capS: 40, capMax: 940 },
};

const COMMON = (L) => `#root { position: absolute; inset: 0; }
    #z { position: absolute; left: 0; top: 0; width: ${L.LW}px; height: ${L.LH}px; zoom: ${K}; font-family: Inter, sans-serif; }`;
const BIG = (L) => (L.LW > 1500 ? { h1: 84, h2: 40, small: 34 } : { h1: 84, h2: 46, small: 40 });

// The camera of a screen part. Wide: the capture 1:1, a zoom on a small target. Tall: the page's window large (a dialog is
// narrow: its columns, 320 to 960), a game's screen whole, and a zoom on each step's target.
function camera(L, steps) {
  const tall = L.LW < 1500, f = L.frame;
  const base = (dialog) => {
    if (!tall) return { scale: 1, x: 0, y: 0 };
    const s = dialog ? 1.2 : f.w / VW;          // a dialog: 1.2 (its 660 px are 790 of the 1080); a game: its whole width
    return { scale: r2(s), x: r2(f.w / 2 - (VW / 2) * s), y: r2(dialog ? 0 : (f.h - VH * s) / 2) };
  };
  const moves = [];
  let cur = JSON.stringify(base(false));
  const first = base(steps[0]?.dialog);
  const set = (m, at, d = 0.7) => { const k = JSON.stringify(m); if (k === cur) return; cur = k; moves.push(`tl.to('#cam', { scale: ${m.scale}, x: ${m.x}, y: ${m.y}, duration: ${d}, ease: 'power2.inOut' }, ${r2(Math.max(0, at))});`); };
  steps.forEach((c) => {
    let m = base(c.dialog);
    if (c.focus) {
      const b = c.focus;
      const s = tall ? Math.min(2.4, (f.w * 0.78) / b.w, (f.h * 0.6) / b.h) : null;
      if (tall && s >= 1.3) {
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        m = { scale: r2(s), x: r2(Math.min(0, Math.max(f.w - VW * s, f.w / 2 - cx * s))), y: r2(Math.min(0, Math.max(f.h - VH * s, f.h / 2 - cy * s))) };
      } else if (!tall) {
        const z = focusOf(b);
        if (z) m = { scale: z.scale, x: z.x, y: z.y };
      }
    }
    set(m, c.start - 0.1);
  });
  return { first, moves };
}

function screenComp({ id, file, from, length, steps, L }) {
  const f = L.frame, cam = camera(L, steps);
  return `<template>
  <style>
    ${COMMON(L)}
    #frame { position: absolute; left: ${f.left}px; top: ${f.top}px; width: ${f.w}px; height: ${f.h}px; overflow: hidden;
      border-radius: 14px; border: 1px solid ${COLORS.line}; box-shadow: 0 30px 80px rgba(0, 0, 0, .55), 0 0 0 6px rgba(255, 255, 255, .02); background: #000; }
    #cam { position: absolute; left: 0; top: 0; width: ${VW}px; height: ${VH}px; transform-origin: 0 0; }
    #capture { position: absolute; left: 0; top: 0; width: ${VW}px; height: ${VH}px; object-fit: contain; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${L.LW * K}" data-height="${L.LH * K}"><div id="z">
    <div id="frame">
      <div id="cam" data-layout-allow-overflow>
        <video id="capture" class="clip" src="assets/${file}" data-start="0" data-duration="${r2(length)}" data-media-start="${r2(from)}" data-track-index="0" muted playsinline></video>
      </div>
    </div>
  </div></div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set('#cam', { scale: ${cam.first.scale}, x: ${cam.first.x}, y: ${cam.first.y} }, 0);
    tl.fromTo('#frame', { opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1, duration: ${ENTER}, ease: 'power3.out' }, 0);
    ${cam.moves.join('\n    ')}
    tl.to('#frame', { opacity: 0, duration: 0.3, ease: 'power2.in' }, ${r2(length - 0.3)});
    window.__timelines['${id}'] = tl;
  </script>
</template>
`;
}

function captionsComp({ id, steps, L }) {
  const groups = steps.map((c, i) => `    <div id="${id}-${i}" class="clip cap" data-start="${c.start}" data-duration="${r2(c.end - c.start)}" data-track-index="0">
      <div class="cap-in" id="${id}-in-${i}"><b>${esc(c.text)}</b>${c.sub ? `<span>${esc(c.sub)}</span>` : ''}</div>
    </div>`).join('\n');
  const tweens = steps.map((c, i) => `tl.fromTo('#${id}-in-${i}', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, ${c.start});
    tl.to('#${id}-in-${i}', { opacity: 0, duration: 0.15, ease: 'power2.in' }, ${r2(c.end - 0.16)});`).join('\n    ');
  return `<template>
  <style>
    ${COMMON(L)}
    .cap { position: absolute; left: 0; right: 0; top: ${L.capTop}px; text-align: center; overflow: visible; }
    .cap-in { display: flex; flex-direction: column; align-items: center; gap: 8px; margin: 0 auto; max-width: ${L.capMax}px; }
    .cap b { color: ${COLORS.text}; font-size: ${L.capB}px; font-weight: 700; line-height: 1.2; letter-spacing: -.01em; }
    .cap span { color: ${COLORS.muted}; font-size: ${L.capS}px; font-weight: 400; line-height: 1.25; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${L.LW * K}" data-height="${L.LH * K}"><div id="z">
${groups}
  </div></div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${tweens}
    window.__timelines['${id}'] = tl;
  </script>
</template>
`;
}

// A card: the title card (title, line), a chapter card (its number, its name), a card of words (the PC game's steps).
function cardComp({ id, label, title, sub, lines = [], note = '', seconds, logo = false, L }) {
  const b = BIG(L);
  return `<template>
  <style>
    ${COMMON(L)}
    #z { display: grid; place-items: center; text-align: center; }
    #box { display: flex; flex-direction: column; align-items: center; gap: 22px; max-width: ${L.LW - 220}px; }
    #label { color: ${COLORS.accent}; font-size: 28px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
    #title { color: ${COLORS.text}; font-size: ${b.h1}px; font-weight: 900; letter-spacing: -.025em; line-height: 1.08; text-wrap: balance; }
    #rule { width: 96px; height: 4px; border-radius: 2px; background: ${COLORS.accent}; }
    #sub { color: ${COLORS.muted}; font-size: ${b.small}px; line-height: 1.3; text-wrap: balance; }
    ol { list-style: none; counter-reset: s; display: flex; flex-direction: column; gap: 18px; text-align: left; margin-top: 8px; }
    li { counter-increment: s; color: ${COLORS.text}; font-size: ${b.h2}px; font-weight: 600; display: flex; gap: 22px; align-items: baseline; }
    li::before { content: counter(s); flex: none; width: 54px; height: 54px; border-radius: 50%; border: 3px solid ${COLORS.accent}; color: ${COLORS.accent};
      display: inline-flex; align-items: center; justify-content: center; font-size: 30px; font-weight: 800; }
    li b { color: ${COLORS.accent}; font-weight: 800; }
    #note { color: ${COLORS.muted}; font-size: 26px; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${L.LW * K}" data-height="${L.LH * K}"><div id="z">
    <div id="box">
      ${logo ? LOGO : ''}
      ${label ? `<div id="label">${esc(label)}</div>` : ''}
      <h1 id="title">${esc(title)}</h1>
      <div id="rule"></div>
      ${sub ? `<div id="sub">${esc(sub)}</div>` : ''}
      ${lines.length ? `<ol id="lines">${lines.map((l) => `<li>${l}</li>`).join('')}</ol>` : ''}
      ${note ? `<div id="note">${esc(note)}</div>` : ''}
    </div>
  </div></div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#title', { scale: 1.02 }, { scale: 1, duration: 1.2, ease: 'power2.out' }, 0);
    tl.fromTo('#rule', { scaleX: 0 }, { scaleX: 1, duration: 0.5, ease: 'power2.out' }, 0.2);
    ${logo ? "tl.fromTo('#logo', { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)' }, 0);" : ''}
    tl.fromTo('#sub', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.4);
    ${lines.length ? `tl.fromTo('#lines li', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.45, stagger: ${r2(Math.min(1.1, (seconds - 2) / lines.length))}, ease: 'power3.out' }, 0.5);` : ''}
    tl.to('#box', { opacity: 0, y: -10, duration: 0.3, ease: 'power2.in' }, ${r2(seconds - 0.35)});
    window.__timelines['${id}'] = tl;
  </script>
</template>
`;
}

function outroComp({ id, sub, L }) {
  return `<template>
  <style>
    ${COMMON(L)}
    #z { display: grid; place-items: center; text-align: center; }
    #box { display: flex; flex-direction: column; align-items: center; gap: 22px; }
    #t { color: ${COLORS.text}; font-size: 84px; font-weight: 900; letter-spacing: -.03em; }
    #s { color: ${COLORS.accent}; font-size: 44px; font-weight: 700; }
    #n { color: ${COLORS.muted}; font-size: 24px; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="${L.LW * K}" data-height="${L.LH * K}"><div id="z">
    <div id="box">${LOGO}<div id="t">CM 01/02 in the Browser</div><div id="s">${esc(sub)}</div><div id="n">Unofficial fan project</div></div>
  </div></div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#logo', { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)' }, 0.1);
    tl.fromTo('#t', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0.3);
    tl.fromTo('#s', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }, 0.55);
    tl.fromTo('#n', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0.8);
    window.__timelines['${id}'] = tl;
  </script>
</template>
`;
}

// A part's steps on the part's own clock, each held to the next one's start when the gap is under 5 s (as videos-compose.mjs plan).
function stepsOf({ from, to, steps }) {
  const inside = steps.filter((c) => c.start >= from - 0.01 && c.start < to).map((c) => ({ ...c, start: r2(Math.max(0, c.start - from)), end: r2(Math.min(to, c.end) - from) }));
  inside.forEach((c, i) => {
    const next = inside[i + 1]?.start ?? r2(to - from);
    c.end = r2(Math.min(next - c.end < 5 ? next - 0.05 : c.end + 1.2, to - from - 0.05));
  });
  return inside;
}

const clean = (n) => n.replace(/[^\w-]/g, '');

// chapters: [{ title, sub, parts: [{ file, from, to, steps } | { card, seconds }] }]; captures: { file name: path }.
// opts: { title, sub, endSub, layout: 'wide' | 'tall', chapterCards: true | false, music }.
// Writes the project into dir; returns { total, chapters: [{ title, at }] } (at: seconds on the film's clock).
export function composeChapters({ dir, chapters, captures, title, sub, endSub, layout = 'wide', chapterCards = true, music = null }) {
  const L = LAYOUTS[layout];
  mkdirSync(join(dir, 'compositions'), { recursive: true });
  mkdirSync(join(dir, 'assets'), { recursive: true });
  for (const [name, path] of Object.entries(captures)) copyFileSync(path, join(dir, 'assets', name));
  const musicFile = music ? `music${extname(music).toLowerCase() || '.mp3'}` : null;
  if (music) copyFileSync(music, join(dir, 'assets', musicFile));
  const W = L.LW * K, H = L.LH * K;
  const hosts = [], files = {};
  let t = 0, n = 0;
  const host = (id, start, duration, kind = 'graphics', lane = 0) => hosts.push(`  <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${r2(start)}" data-duration="${r2(duration)}" data-track-index="${lane}" data-track-kind="${kind}" data-width="${W}" data-height="${H}"></div>`);
  const add = (id, html) => { files[`${id}.html`] = html; };
  const marks = [];

  add('intro', cardComp({ id: 'intro', label: 'CM 01/02 in the Browser', title, sub, seconds: INTRO, logo: true, L }));
  host('intro', 0, INTRO);
  t = INTRO;
  chapters.forEach((ch, ci) => {
    marks.push({ title: ch.title, at: r2(t) });
    if (chapterCards) {
      const id = `chapter${ci + 1}`;
      add(id, cardComp({ id, label: `${ci + 1} of ${chapters.length}`, title: ch.title, sub: ch.sub, seconds: CHAPTER, L }));
      host(id, t, CHAPTER);
      t += CHAPTER;
    }
    for (const part of ch.parts) {
      n += 1;
      if (part.card) {
        const id = `card${n}`;
        add(id, cardComp({ id, ...part.card, seconds: part.seconds, L }));
        host(id, t, part.seconds);
        t += part.seconds;
      } else {
        const length = r2(part.to - part.from), sid = `screen${n}`, cid = `words${n}`;
        const steps = stepsOf(part);
        add(sid, screenComp({ id: sid, file: part.file, from: part.from, length, steps, L }));
        add(cid, captionsComp({ id: cid, steps, L }));
        host(sid, t, length);
        host(cid, t, length, 'captions', 1);
        t += length;
      }
    }
  });
  add('slogan', cardComp({ id: 'slogan', title: SLOGAN_TEXT, seconds: SLOGAN, L }));
  host('slogan', t, SLOGAN);
  t += SLOGAN;
  add('outro', outroComp({ id: 'outro', sub: endSub, L }));
  host('outro', t, OUTRO);
  t = r2(t + OUTRO);

  const vars = JSON.stringify([{ id: 'title', type: 'string', label: 'Title', default: title }, { id: 'sub', type: 'string', label: 'Line under the title', default: sub ?? '' }]);
  writeFileSync(join(dir, 'index.html'), `<!doctype html>
<html lang="en" data-composition-variables='${vars.replace(/'/g, '&#39;')}'>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=${W}, height=${H}">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: ${COLORS.ground}; }
  #bg { position: absolute; inset: 0; background: radial-gradient(ellipse 70% 60% at 50% 38%, #142029 0%, ${COLORS.ground} 72%); }
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${t}" data-width="${W}" data-height="${H}" data-fps="30">
  <div id="bg"></div>
${hosts.join('\n')}
${musicFile ? `  <audio id="music" class="clip" src="assets/${musicFile}" data-start="0" data-duration="${t}" data-track-index="2" data-volume="${MUSIC_VOLUME}" data-fade-in="${MUSIC_FADE_IN}" data-fade-out="${MUSIC_FADE_OUT}"></audio>` : ''}
</div>
<script>
window.__timelines['main'] = gsap.timeline({ paused: true });
</script>
</body>
</html>
`);
  for (const [name, html] of Object.entries(files)) writeFileSync(join(dir, 'compositions', name), html);
  writeFileSync(join(dir, 'hyperframes.json'), JSON.stringify({ paths: { blocks: 'compositions', assets: 'assets' }, media: { autoProxy: true } }, null, 2));
  return { total: t, chapters: marks };
}

// 0:00-style time for a YouTube description.
export const clock = (s) => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };
export { clean, basename };
