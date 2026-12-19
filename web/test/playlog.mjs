// How a Play of the page ended, from the page's log (#log): the lines play.js writes, "page: play <name>: …".
// 'ok' once the game pressed Ok for that save (it then loads it), the reason when it did not open, null while the play
// goes on. log: the log since the Play click. The how-to films (make-videos.mjs) wait on it: the game types the save's
// name into its File entry one key per input poll, and a click or a key of the film's next step in that time ends the
// typing or runs the dialog's Ok on part of the name ("File Doesn't Exist", 19 December 2026).
const GOING = ['the game opens it from its start screen', 'the game in play closes first'];

export function playEnd(log, name) {
  const head = `page: play ${name}: `;
  const lines = String(log).split('\n').filter((l) => l.startsWith(head));
  if (!lines.length) return null;
  const what = lines[lines.length - 1].slice(head.length).trim();
  if (GOING.includes(what)) return null;
  return what.startsWith('Ok pressed') ? 'ok' : what;
}
