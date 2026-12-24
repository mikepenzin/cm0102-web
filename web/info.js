// The ⓘ of the page (web/README.md, "The info button"): a small button, only the icon, whose lines open in one bubble over the page.
// A mouse opens it over the button, the keyboard with the focus, a finger with a tap; a press keeps it open. A second press, a press
// outside, Escape, or the window closing shuts it. A screen reader has the button's name and its lines (aria-describedby).
// The bubble is one element, moved to the open window: a window's scroll boxes never cut it off. No imports: saves.js, which
// the server also loads, uses it.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The button's HTML with its lines. id: one of its own on the page; a list drawn again finds the open one by it.
export function infoTag(id, label, lines) {
  const of = `info-${encodeURIComponent(id)}`;
  return `<button type="button" class="info-tag" data-info="${esc(id)}" aria-label="${esc(label)}" aria-expanded="false" aria-describedby="${of}"><span aria-hidden="true" data-raw>ⓘ</span></button>`
    + `<span class="info-lines" id="${of}" hidden>${lines.map((l) => `<span>${esc(l)}</span>`).join(' ')}</span>`;
}

// Where a bubble of size (w, h) goes for a button at r in a window of win (w, h): under it, over it where only there is room for all of
// it, else on the side with more room, and as high as that side (it scrolls). box: the page's window it belongs to, whose sides it keeps to
// where it fits.
export function placeOf(r, { w, h }, win, { edge = 8, gap = 6, box = null } = {}) {
  const under = win.h - edge - (r.bottom + gap), over = r.top - gap - edge;
  const below = h <= under || (h > over && under >= over), height = Math.min(h, Math.max(below ? under : over, 0));
  const [from, to] = box && box.right - box.left >= w + 2 * edge ? [Math.max(edge, box.left + edge), Math.min(win.w - edge, box.right - edge)] : [edge, win.w - edge];
  return { left: Math.max(from, Math.min((r.left + r.right) / 2 - w / 2, to - w)), top: below ? r.bottom + gap : r.top - gap - height, height };
}

let bubble = null, open = null;                          // open: { button, by: 'hover' | 'focus' | 'press' }
let later = 0;

function place() {
  const r = open.button.getBoundingClientRect();
  bubble.style.maxHeight = 'none';
  const p = placeOf(r, { w: bubble.offsetWidth, h: bubble.offsetHeight }, { w: innerWidth, h: innerHeight },
    { box: open.button.closest('dialog')?.getBoundingClientRect() });
  bubble.style.left = `${p.left}px`;
  bubble.style.top = `${p.top}px`;
  bubble.style.maxHeight = `${p.height}px`;
}
function shut() {
  clearTimeout(later);
  if (!open) return;
  open.button.setAttribute('aria-expanded', 'false');
  open = null;
  bubble.hidden = true;
}
function show(button, by) {
  clearTimeout(later);
  if (open?.button !== button) shut();
  open = { button, by };
  if (!bubble) {
    bubble = document.createElement('div');
    bubble.id = 'info-bubble';
    bubble.setAttribute('role', 'tooltip');
  }
  const root = button.closest('dialog') ?? document.body;
  if (bubble.parentNode !== root) root.append(bubble);
  bubble.innerHTML = document.getElementById(button.getAttribute('aria-describedby'))?.innerHTML ?? '';
  bubble.hidden = false;
  bubble.scrollTop = 0;
  button.setAttribute('aria-expanded', 'true');
  place();
}
// For a field that takes Escape itself: whether a bubble was open, and is closed now.
export function closeInfo() { const was = Boolean(open); shut(); return was; }
// A list was drawn again: the open bubble goes on at the new button with the new lines, or closes when there is none.
export function infoRedrawn() {
  if (!open || open.button.isConnected) return;
  const button = [...document.querySelectorAll('button.info-tag')].find((b) => b.dataset.info === open.button.dataset.info), { by } = open;
  if (button) show(button, by); else shut();
}

export function mountInfo() {
  const tagOf = (e) => (e.target instanceof Element ? e.target.closest('button.info-tag') : null);
  const inside = (n) => n instanceof Node && Boolean(open?.button.contains(n) || bubble?.contains(n));
  // Capture: a window's own handlers may end an event.
  const on = (type, f) => document.addEventListener(type, f, true);
  on('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;               // a finger's tap is the click
    const b = tagOf(e);
    if (b && open?.button !== b) show(b, 'hover');
    else if (inside(e.target)) clearTimeout(later);
  });
  on('pointerout', (e) => {
    if (open?.by !== 'hover' || inside(e.relatedTarget)) return;
    clearTimeout(later);
    later = setTimeout(shut, 200);                       // time to go over to the bubble, to read or copy it
  });
  on('focusin', (e) => { const b = tagOf(e); if (b && open?.button !== b && b.matches(':focus-visible')) show(b, 'focus'); });
  on('focusout', (e) => { if (open?.by === 'focus' && !inside(e.relatedTarget)) shut(); });
  on('click', (e) => {
    const b = tagOf(e);
    if (!b) return;
    if (open?.button === b && (open.by === 'press' || e.detail === 0)) shut(); else show(b, 'press');
  });
  on('pointerdown', (e) => { if (open && !inside(e.target)) shut(); });
  on('scroll', (e) => {
    if (!open || bubble.contains(e.target)) return;
    const r = open.button.getBoundingClientRect(), box = e.target instanceof Element ? e.target.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    if (!r.width || r.bottom <= box.top || r.top >= box.bottom) shut(); else place();
  });
  addEventListener('resize', () => { if (open) place(); });
  on('close', (e) => { if (open && e.target.contains?.(open.button)) shut(); });
  // Escape closes the bubble, not the window under it (its cancel: keyboard.js keeps the page's keys from other listeners).
  on('cancel', (e) => { if (open) { e.preventDefault(); e.stopPropagation(); shut(); } });
}
