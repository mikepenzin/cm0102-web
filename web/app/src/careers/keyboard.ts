// The on-screen keyboard of a phone covers the lower part of the page and does not make it smaller, so the button under a
// text being typed would lie below it. While the keyboard is open for `box`, its dialog keeps to what is left above it, and
// `below` (the row with the button) is scrolled into view. Gives the function that ends it: not at the box's blur, which
// comes with the tap on the button, and the button must not move away under the finger.
export function aboveKeyboard(box: HTMLElement, below: () => HTMLElement | null | undefined): () => void {
  const view = window.visualViewport, dialog = box.closest('dialog');
  if (!view || !dialog) return () => {};
  const fit = (e?: Event): void => {
    // Zoomed in by the player, the view is smaller too; that is no keyboard.
    const open = view.scale < 1.05 && window.innerHeight - view.height > 120;
    dialog.style.maxHeight = open ? `${Math.round(view.height - 16)}px` : '';
    dialog.style.marginTop = open ? `${Math.round(view.offsetTop + 8)}px` : '';
    dialog.toggleAttribute('data-typing', open);
    if (open && e?.type !== 'scroll' && document.activeElement === box) below()?.scrollIntoView({ block: 'nearest' });
  };
  view.addEventListener('resize', fit);
  view.addEventListener('scroll', fit);
  fit();
  return () => {
    view.removeEventListener('resize', fit);
    view.removeEventListener('scroll', fit);
    dialog.style.maxHeight = dialog.style.marginTop = '';
    dialog.removeAttribute('data-typing');
  };
}
