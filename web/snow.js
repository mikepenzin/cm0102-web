// The page at Christmas (Christmas 2026: christmas.js CHRISTMAS.snow, 20 December to 1 January; the spec
// docs/superpowers/specs/2026-12-07-christmas-design.md, part 5; web/README.md, "Christmas 2026"): light snow on the
// start screen and a Santa hat on the badge. Never over the game picture: while the game runs the snow keeps falling
// around it (the margins and letterbox of #stage, the owner's choice of 10 December 2026) and the game canvas's box is
// cleared from every frame, measured each frame (resize, full screen, pinch zoom). When the picture fills the whole
// stage there is no margin, and so no snow, once the game runs. Once per visit, when the game first shows (on its
// menus), a lighter snow falls over the picture too for 20 seconds and fades out over 2 (the owner, 10 December 2026);
// the first long job of the game (the engine's progress line, "Loading game data" and the like: loader.js log) stops it
// at once, so it is never over a loading save or a match. About 30 frames a second, at most 120 flakes, none while
// the tab is hidden (the browser stops the frames). With prefers-reduced-motion no snow falls (the hat stays). Settings,
// Options has a switch to turn both off (this browser: localStorage cm0102-christmas-off). For every player: a gift, no
// early access, no features.js key.
import { snowOn } from './christmas.js';

export const OFF_KEY = 'cm0102-christmas-off';
const get = () => { try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } };
const put = (off) => { try { if (off) localStorage.setItem(OFF_KEY, '1'); else localStorage.removeItem(OFF_KEY); } catch { /* this visit only */ } };

// The hat: a small SVG over the badge's top left corner, tipped as a hat sits.
const HAT = '<svg viewBox="0 0 32 28" aria-hidden="true"><path d="M3 21c3-11 10-17 20-16 4 .4 6 3 6 7l-4-1c-1-2-2-2-4-2-5 0-9 5-11 12Z" fill="#d22f3a"/>'
  + '<rect x="1" y="19" width="22" height="6" rx="3" fill="#f4f4f4"/><circle cx="27.5" cy="13" r="3.5" fill="#f4f4f4"/></svg>';

// stage: the element the snow falls over (#stage); game: the game's canvas (#canvas), whose box is never snowed on;
// brand: the badge (.brand); option: Settings' row (#snow-option, with #snow-on).
// isRunning(): whether the game runs: only then is the picture's box kept clear (before it, the start screen snows
// everywhere, though the game canvas is laid out already: review C85).
export function mountSnow({ stage, game = null, brand, option = null, isRunning = () => false, log = () => {}, win = window }) {
  let canvas = null, frame = 0, flakes = [], hat = null, last = 0;
  const OVER_MS = 20000, FADE_MS = 2000;
  let over = null, overDone = false;                    // the snow over the picture: { from, flakes }, once a visit
  const reduced = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const wanted = () => snowOn() && !get();

  function stopSnow() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    canvas?.remove();
    canvas = null;
  }
  function startSnow() {
    if (canvas || reduced() || !wanted() || !stage) return;
    canvas = document.createElement('canvas');
    canvas.id = 'snow';
    canvas.setAttribute('aria-hidden', 'true');
    stage.append(canvas);
    const c = canvas.getContext('2d');
    const size = () => { canvas.width = stage.clientWidth; canvas.height = stage.clientHeight; };
    size();
    const n = Math.min(120, Math.round((canvas.width * canvas.height) / 9000));
    // Most flakes small and quick, one in eight large and slow; bright, a little transparent.
    flakes = Array.from({ length: n }, (_, i) => {
      const big = i % 8 === 0;
      return { x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: big ? 3.5 + Math.random() * 1.5 : 1.5 + Math.random() * 2,
        v: big ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 1.2, d: Math.random() * Math.PI * 2, a: big ? 0.75 : 0.9 };
    });
    const step = (now) => {
      if (!canvas) return;
      frame = win.requestAnimationFrame(step);
      if (now - last < 32) return;                               // about 30 frames a second
      last = now;
      if (canvas.width !== stage.clientWidth || canvas.height !== stage.clientHeight) size();
      c.clearRect(0, 0, canvas.width, canvas.height);
      for (const f of flakes) {
        f.y += f.v; f.d += 0.02; f.x += Math.sin(f.d) * 0.5;
        if (f.y > canvas.height + 6) { f.y = -6; f.x = Math.random() * canvas.width; }
        c.fillStyle = `rgba(255,255,255,${f.a})`;
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fill();
      }
      // Never over the game picture: its box (as shown now: resized, full screen, pinch-zoomed) is cleared; only the
      // light snow of the first 20 seconds falls there.
      if (game && isRunning() && game.offsetParent !== null) {
        const g = game.getBoundingClientRect(), s0 = stage.getBoundingClientRect();
        const bx = Math.floor(g.left - s0.left) - 1, by = Math.floor(g.top - s0.top) - 1, bw = Math.ceil(g.width) + 2, bh = Math.ceil(g.height) + 2;
        c.clearRect(bx, by, bw, bh);
        if (over) {
          const age = now - over.from, fade = age < OVER_MS ? 1 : 1 - (age - OVER_MS) / FADE_MS;
          if (fade <= 0) { over = null; overDone = true; log('page: christmas: the snow over the picture ended'); }
          else {
            c.save(); c.beginPath(); c.rect(bx, by, bw, bh); c.clip();
            for (const f of over.flakes) {
              f.y += f.v; f.d += 0.02; f.x += Math.sin(f.d) * 0.4;
              if (f.y > bh + 4) { f.y = -4; f.x = Math.random() * bw; }
              c.fillStyle = `rgba(255,255,255,${0.45 * fade})`;
              c.beginPath(); c.arc(bx + f.x, by + f.y, f.r, 0, Math.PI * 2); c.fill();
            }
            c.restore();
          }
        }
      }
    };
    frame = win.requestAnimationFrame(step);
  }
  function drawHat() {
    const on = wanted();
    if (on && !hat && brand) {
      hat = document.createElement('span');
      hat.className = 'santa-hat';
      hat.innerHTML = HAT;
      brand.prepend(hat);
    } else if (!on && hat) { hat.remove(); hat = null; }
  }
  function draw() {
    drawHat();
    if (wanted()) startSnow(); else stopSnow();
    if (option) {
      option.hidden = !snowOn();
      const box = option.querySelector('#snow-on');
      if (box) box.checked = !get();
    }
  }
  option?.querySelector('#snow-on')?.addEventListener('change', (e) => {
    put(!e.target.checked);
    log(`page: christmas decorations ${e.target.checked ? 'on' : 'off'}`);
    draw();
  });
  win.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', () => { if (reduced()) stopSnow(); else draw(); });
  draw();
  return {
    redraw: draw,                                 // the page's clock changed (an admin's pretend day)
    // The game shows (loader.js, the engine ready): the light snow over the picture, once a visit.
    gameShows() {
      if (overDone || over || !canvas) return;
      const g = game?.getBoundingClientRect() ?? { width: 0, height: 0 };
      const n = Math.min(40, Math.max(12, Math.round((g.width * g.height) / 30000)));
      over = { from: win.performance.now(), flakes: Array.from({ length: n }, () => ({ x: Math.random() * g.width, y: Math.random() * g.height,
        r: 1 + Math.random() * 1.6, v: 0.5 + Math.random() * 0.8, d: Math.random() * Math.PI * 2 })) };
      log('page: christmas: a light snow over the picture, 20 seconds');
    },
    // The game's first long job (loading a save, making a new game): no snow over the picture from now on.
    gameBusy() { if (over) log('page: christmas: the game is busy, the snow over the picture stops'); over = null; overDone = true; },
    get overPicture() { return Boolean(over); },
    get falling() { return Boolean(canvas); },
  };
}
