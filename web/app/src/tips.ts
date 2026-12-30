// Names in a bubble, for the pictures of the trophies: Season review and Careers.

// The texts of a parent's many elements, made only when one is shown: their data-tip is empty (careers/strip.ts,
// the clubs in review/season.ts). '': nothing to show.
export const tipsOf = new WeakMap<Element, (host: Element) => string>();
// The small bubble with a name over a picture: every element under `root` with data-tip shows it while the mouse is over
// it, when the keyboard comes to it, and at a tap; the next tap, Escape or scrolling closes it. One at a time. A screen
// reader has the name from the element itself, so the bubble is hidden from it. Gives the function that ends it.
export function tips(root: HTMLElement): () => void {
  let at: HTMLElement | null = null, bubble: HTMLElement | null = null, place = { x: 0, y: 0 };
  // The last press: a finger or the mouse, and whose name was shown then. Only the press tells them apart: on an iPhone the
  // click after a tap calls itself the mouse's (WebKit bug 282988), and so do hover events that come with it (214609).
  let press: { finger: boolean; when: number; shown: HTMLElement | null } = { finger: false, when: -Infinity, shown: null };
  const mouse = (e: PointerEvent): boolean => e.pointerType === 'mouse' && !(press.finger && e.timeStamp - press.when < 1000);
  const of = (e: Event): HTMLElement | null => (e.target as Element | null)?.closest?.<HTMLElement>('[data-tip]') ?? null;
  const close = (): void => {
    bubble?.parentElement?.removeEventListener('cancel', cancel);
    bubble?.remove();
    at = bubble = null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('scroll', moved, true);
    document.removeEventListener('keydown', escape, true);
  };
  const outside = (e: Event): void => { if (of(e) !== at) close(); };
  // Scrolled away from its picture; a scroll that moves nothing (a phone's own at a tap) leaves it.
  const moved = (): void => { if (!at) return; const box = at.getBoundingClientRect(); if (Math.abs(box.left - place.x) + Math.abs(box.top - place.y) > 4) close(); };
  // The first Escape is the bubble's: the window it is in stays open. Outside an Angular screen keyboard.js keeps the key from
  // here, and the window's cancel says it.
  const cancel = (e: Event): void => { e.preventDefault(); close(); };
  const escape = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const open = (host: HTMLElement): void => {
    if (at === host) return;
    close();
    const text = host.dataset.tip || (host.parentElement && tipsOf.get(host.parentElement)?.(host)) || '';
    if (!text) return;
    at = host;
    bubble = document.createElement('div');
    bubble.className = 'cd-tip';
    bubble.ariaHidden = 'true';
    bubble.dataset.raw = '';
    bubble.textContent = text;
    bubble.style.cssText = 'position:fixed;left:0;top:0;z-index:5;max-width:min(260px,calc(100vw - 16px));padding:5px 9px;border-radius:6px;background:var(--text);color:var(--bg);font-size:13px;line-height:1.35;overflow-wrap:anywhere;pointer-events:none';
    const within = root.closest('dialog') ?? document.body;
    within.append(bubble);
    within.addEventListener('cancel', cancel);
    // Under the middle of the picture, so that the line above it stays readable, or over it where there is no room (panel's
    // foot, the window's edge); never past the panel's edge.
    const box = host.getBoundingClientRect(); place = { x: box.left, y: box.top };
    const own = bubble.getBoundingClientRect(), panel = within.getBoundingClientRect();
    const x = Math.max(panel.left + 8, Math.min(panel.right - own.width - 8, box.left + box.width / 2 - own.width / 2)), y = box.bottom + 6;
    bubble.style.left = `${Math.round(x - own.left)}px`;
    bubble.style.top = `${Math.round((y + own.height > Math.min(panel.bottom, innerHeight) - 8 ? box.top - own.height - 6 : y) - own.top)}px`;
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', moved, true);
    document.addEventListener('keydown', escape, true);
  };
  const heard = {
    pointerdown: (e: PointerEvent) => { press = { finger: e.pointerType !== 'mouse', when: e.timeStamp, shown: at }; },
    pointerover: (e: PointerEvent) => { const host = of(e); if (host && mouse(e)) open(host); },
    pointerout: (e: PointerEvent) => { const host = of(e); if (host && mouse(e) && !host.contains(e.relatedTarget as Node | null) && !host.matches(':focus-visible')) close(); },
    focusin: (e: Event) => { const host = of(e); if (host?.matches(':focus-visible')) open(host); },
    focusout: close,
    // A tap, Enter or Space turns it on and off (Enter and Space press nothing: detail 0); a click of the mouse only on.
    click: (e: MouseEvent) => {
      const host = of(e), key = !e.detail;
      if (!host) return;
      if ((key ? at : press.finger ? press.shown : null) === host) close(); else open(host);
    },
  };
  for (const [what, fn] of Object.entries(heard)) root.addEventListener(what, fn as EventListener);
  return () => { close(); for (const [what, fn] of Object.entries(heard)) root.removeEventListener(what, fn as EventListener); };
}
