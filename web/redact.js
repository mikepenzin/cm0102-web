// What an automatic error report may say of the player's files (stats.js report): no name of a saved game or of a data
// set. privacy.html: "Without an account, no saved game and no name of one is sent"; an account's report names only the
// save in play, in a field of its own. The log of the page and of the engine names them in many places (the vault, Play,
// the cloud sync, Season review, the editor), so the lines of an automatic report go through withoutNames: the names the
// page knows (namesIn: the user folder) and any other "….sav" or data set name become "[a save]" or "[a data set]";
// counts, sizes and the rest of each line stay. A report the player sends from Help or the error box keeps the log as
// it is: they see it and choose to send it (report.js). Pure: the server and the tests import it too.

const SAVE = '[a save]', SET = '[a data set]', FILE = '[a file]';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isSave = (n) => /\.sav(\.\d+)?$/i.test(n) || /\.sav\b/i.test(n);
// A name as a whole word: not inside a longer word.
const word = (n) => new RegExp(`(?<![\\p{L}\\p{N}_])${esc(n)}(?![\\p{L}\\p{N}_])`, 'gu');

// The names of the user folder: its saves, the older copies in backups/, and the data set folders in Databases/.
export function namesIn(FS, dir = '/user') {
  if (!FS) return [];
  const list = (d) => { try { return FS.readdir(d).filter((n) => n !== '.' && n !== '..'); } catch { return []; } };
  return [...list(dir).filter((n) => /\.sav$/i.test(n)), ...list(`${dir}/backups`), ...list(`${dir}/Databases`)];
}

// What an automatic report may hold before it is scrubbed: the last 60 log lines cut to 400 characters each and the
// message to 500 (the server cuts to the same, stats.mjs), so the scrub never works on a very long line.
export const cutReport = (message, lines = []) => [String(message).slice(0, 500), ...lines.slice(-60).map((l) => String(l).slice(0, 400))];

export function withoutNames(lines, names = []) {
  const known = [];
  for (const n of new Set(names.map(String))) {
    const save = isSave(n);
    if (n.length >= 3) known.push([n, save ? SAVE : SET]);
    const base = save ? n.replace(/\.sav(\.\d+)?$/i, '') : '';
    if (base.length >= 3 && base !== n) known.push([base, SAVE]);
  }
  known.sort((a, b) => b[0].length - a[0].length);   // the longest first: "Leeds 2003.sav" before "Leeds 2003"
  return lines.map((line) => {
    let s = String(line);
    for (const [n, as] of known) s = s.replace(word(n), as);
    // Names the page does not know (a save gone, one in the cloud only): any "….sav" after a separator.
    // A name may hold brackets ("X (before edit).sav"): it runs from the last separator before ".sav".
    s = s.replace(/([/\\:]\s?|^)([^/\\:\n]*?\.sav(?:\.\d+)?)(?=$|[\s:),'"\]])/gi, (_, sep) => `${sep}${SAVE}`);
    // The names of the other files a player brings (training schedules, searches, tactics, a zip): the page's log lines
    // carry none of them now (userfiles.js fileLine); this is a second net, the same shape as the save names above.
    s = s.replace(/(\b(?:from|as)\s|[/\\:]\s?|^)((?:(?!\b(?:from|as)\s)[^/\\:\n])*?\.(?:tsh|pls|tct|zip))(?=$|[\s:),'"\]])/gi, (_, sep) => `${sep}${FILE}`);
    s = s.replace(/(?:[^\s/\\:[\]()]|\s?\[[^\]\n]*\]|\s?\([^)\n]*\))+\.(?:tsh|pls|tct|zip)(?![\p{L}\p{N}_])/giu, FILE);
    s = s.replace(/Databases\/(?!\[a data set\])[^/:\n]+/g, `Databases/${SET}`);
    s = s.replace(/\bdata set (?!\[a data set\])(.+?)(?= is in the cloud| came from the cloud| opened in the editor| chosen for| was not| in the place|: |$)/g, `data set ${SET}`);
    s = s.replace(/\bbackground set (?!\[a set\])(.+?)(?=\)|, |: |$)/g, 'background set [a set]');
    return s;
  });
}
