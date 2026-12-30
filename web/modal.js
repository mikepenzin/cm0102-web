// Opening a dialog without an initial focus (the owner, 12 December 2026): showModal() puts the focus on the first button
// or field inside, which is outlined (and, on a phone, a field opens the keyboard) before the player has done anything.
// The dialog itself takes the focus instead: the keys still reach it (Escape closes it, Tab goes to its first control), and
// nothing shows. No imports: saves.js, which the server also loads, uses it.
let count = 0;
export function openModal(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  dialog.dataset.over = ++count;                       // the one with the greatest is on top (web/app/src/in-screen.ts)
  dialog.tabIndex = -1;
  dialog.focus({ preventScroll: true });
  dialog.dispatchEvent(new Event(OPENED));
}
// What a part inside a dialog does when it opens and when it closes. Not by the dialog's toggle event: Safari and iOS have
// it only from 26, Chrome from 132 (review C260). The dialog must be opened with openModal.
const OPENED = 'cm-opened';
export function onModal(dialog, opened, closed = () => {}) {
  dialog.addEventListener(OPENED, opened);
  dialog.addEventListener('close', closed);
}
