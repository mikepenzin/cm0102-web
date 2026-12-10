// The page at Christmas (Christmas 2026: christmas.js CHRISTMAS.snow, 20 December to 1 January; the spec
// docs/superpowers/specs/2026-12-07-christmas-design.md, part 5; web/README.md, "Christmas 2026"): light snow on the
// start screen and a Santa hat on the badge. Never during a match or over the game: the snow stops for good once the
// game runs. With prefers-reduced-motion no snow falls (the hat stays). Settings, Options has a switch to turn both off
// (this browser: localStorage cm0102-christmas-off). For every player: a gift, no early access, no features.js key.
import { snowOn } from './christmas.js';

export const OFF_KEY = 'cm0102-christmas-off';
const get = () => { try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } };
const put = (off) => { try { if (off) localStorage.setItem(OFF_KEY, '1'); else localStorage.removeItem(OFF_KEY); } catch { /* this visit only */ } };

// The hat: a small SVG over the badge's top left corner, tipped as a hat sits.
const HAT = '<svg viewBox="0 0 32 28" aria-hidden="true"><path d="M3 21c3-11 10-17 20-16 4 .4 6 3 6 7l-4-1c-1-2-2-2-4-2-5 0-9 5-11 12Z" fill="#d22f3a"/>'
  + '<rect x="1" y="19" width="22" height="6" rx="3" fill="#f4f4f4"/><circle cx="27.5" cy="13" r="3.5" fill="#f4f4f4"/></svg>';

// stage: the element the snow falls over (#stage); brand: the badge (.brand); option: Settings' row (#snow-option, with
// #snow-on); isRunning(): whether the game runs (no snow then, ever again this visit).
export function mountSnow({ stage, brand, option = null, isRunning = () => false, log = () => {}, win = window }) {
  let canvas = null, frame = 0, flakes = [], stopped = false, hat = null;
  const reduced = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const wanted = () => snowOn() && !get();

  function stopSnow() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    canvas?.remove();
    canvas = null;
  }
  function startSnow() {
    if (canvas || stopped || isRunning() || reduced() || !wanted() || !stage) return;
    canvas = document.createElement('canvas');
    canvas.id = 'snow';
    canvas.setAttribute('aria-hidden', 'true');
    stage.append(canvas);
    const c = canvas.getContext('2d');
    const size = () => { canvas.width = stage.clientWidth; canvas.height = stage.clientHeight; };
    size();
    const n = Math.min(90, Math.round((canvas.width * canvas.height) / 14000));
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.2, v: 0.3 + Math.random() * 0.7, d: Math.random() * Math.PI * 2 }));
    const step = () => {
      if (!canvas) return;
      if (isRunning()) { stopped = true; stopSnow(); log('page: christmas: the game runs, the snow stops'); return; }
      if (canvas.width !== stage.clientWidth || canvas.height !== stage.clientHeight) size();
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (const f of flakes) {
        f.y += f.v; f.d += 0.01; f.x += Math.sin(f.d) * 0.3;
        if (f.y > canvas.height + 4) { f.y = -4; f.x = Math.random() * canvas.width; }
        c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fill();
      }
      frame = win.requestAnimationFrame(step);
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
    redraw: draw,                                 // the page's clock changed (an admin's pretend day), or the game started
    gameRuns() { stopped = true; stopSnow(); },
    get falling() { return Boolean(canvas); },
  };
}
