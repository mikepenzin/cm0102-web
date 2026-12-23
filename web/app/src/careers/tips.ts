// The texts of a parent's many elements, made only when one is shown: their data-tip is empty (strip.ts).
export const tipsOf = new WeakMap<Element, (host: Element) => string>();
// The small bubble with a name over a picture: every element under `root` with data-tip shows it while the mouse is over
// it, when the keyboard comes to it, and at a tap; the next tap, Escape or scrolling closes it. One at a time. A screen
// reader has the name from the element itself, so the bubble is hidden from it. Gives the function that ends it.
export function tips(root: HTMLElement): () => void {
  let at: HTMLElement | null = null, bubble: HTMLElement | null = null;
  const of = (e: Event): HTMLElement | null => (e.target as Element | null)?.closest?.<HTMLElement>('[data-tip]') ?? null;
  const close = (): void => {
    bubble?.remove();
    at = bubble = null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('scroll', close, true);
    document.removeEventListener('keydown', escape, true);
  };
  const outside = (e: Event): void => { if (of(e) !== at) close(); };
  // The first Escape is the bubble's: the window it is in stays open.
  const escape = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  const open = (host: HTMLElement): void => {
    if (at === host) return;
    close();
    at = host;
    bubble = document.createElement('div');
    bubble.className = 'cd-tip';
    bubble.ariaHidden = 'true';
    bubble.dataset['raw'] = '';
    bubble.textContent = host.dataset['tip'] || tipsOf.get(host.parentElement!)?.(host) || '';
    bubble.style.cssText = 'position:fixed;left:0;top:0;z-index:5;max-width:min(260px,calc(100vw - 16px));padding:5px 9px;border-radius:6px;background:var(--text);color:var(--bg);font-size:13px;line-height:1.35;overflow-wrap:anywhere;pointer-events:none';
    (root.closest('dialog') ?? document.body).append(bubble);
    // Under the middle of the picture, so that the line above it stays readable, or over it where there is no room (panel's
    // foot, the window's edge); never past the panel's edge.
    const box = host.getBoundingClientRect(), own = bubble.getBoundingClientRect(), panel = bubble.parentElement!.getBoundingClientRect();
    const x = Math.max(panel.left + 8, Math.min(panel.right - own.width - 8, box.left + box.width / 2 - own.width / 2)), y = box.bottom + 6;
    bubble.style.left = `${Math.round(x - own.left)}px`;
    bubble.style.top = `${Math.round((y + own.height > Math.min(panel.bottom, innerHeight) - 8 ? box.top - own.height - 6 : y) - own.top)}px`;
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', close, true);
    document.addEventListener('keydown', escape, true);
  };
  const heard: Record<string, (e: Event) => void> = {
    pointerover: (e) => { const host = of(e); if ((e as PointerEvent).pointerType === 'mouse' && host) open(host); },
    pointerout: (e) => { const host = of(e); if ((e as PointerEvent).pointerType === 'mouse' && host && !host.contains((e as PointerEvent).relatedTarget as Node | null) && !host.matches(':focus-visible')) close(); },
    focusin: (e) => { const host = of(e); if (host?.matches(':focus-visible')) open(host); },
    focusout: close,
    // The mouse shows it already; a tap, Enter or Space turns it on and off.
    click: (e) => { const host = of(e); if (!host || (e as PointerEvent).pointerType === 'mouse') return; if (at === host) close(); else open(host); },
  };
  for (const [what, fn] of Object.entries(heard)) root.addEventListener(what, fn);
  return () => { close(); for (const [what, fn] of Object.entries(heard)) root.removeEventListener(what, fn); };
}
