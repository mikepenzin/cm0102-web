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

// The last 60 log lines, each cut to `line` characters, and the message cut to `message` (the server's own limits are
// 400 and 500, stats.mjs). A report is cut twice (stats.js): to a wide bound before the scrub, so it never works on a very
// long line, then to 400 and 500 after it: a name cut in two at 400 would leave its stem, but one the scrub has replaced
// is whole.
export const cutReport = (message, lines = [], { line = 400, message: m = 500 } = {}) =>
  [String(message).slice(0, m), ...lines.slice(-60).map((l) => String(l).slice(0, line))];

// The engine's own lines that name an online game, its host, its human managers or a save with no ".sav" to know it by
// (src/recomp_rt/win: net_lobby.c, invite.c, options_screen.c, savename.c, play.c; review C403, C404, C411). A name may
// hold quotes and ": ", so each runs to the last one of its line; a line cut in the name goes to its end. The walk's fixed
// rows ("0.0.0.3", why a join ends) stay.
const GAME = '"[an online game]"', MANAGER = '[a manager]', TIMES = String.raw`(?= \(\d+ times in a row\)$|$)`;
const ENGINE = [
  [/(recomp: lobby: (?:this game hosts|list (?:row|leaves)) )"(?:.*"|.*)/, `$1${GAME}`],
  [/(recomp: invite: \S+ is )"(?:.*(?=, version )|.*)/, `$1${GAME}`],
  [/(recomp: invite: Join )(?!"\d+\.\d+\.\d+\.\d+"(?: \(|$))"(?:.*"|.*)/, `$1${GAME}`],
  [new RegExp(`(recomp: save name suggested: ).*?${TIMES}`), `$1${SAVE}`],
  [/(recomp: play: the game's file name is )(?:.*(?= again; Exit Game)|.*)/, `$1${SAVE}`],
  [/(recomp: play: )(?!the game's file name is )(?:(.*)(?=: [^:]*$)|.*)/, (_, before, name = '') => `${before}${SAVE}${/\(Restore Network Game\b/.test(name) ? ' (Restore Network Game)' : ''}`],
  // The host's Options box, Network (options_screen.c; review C411): the human managers.
  [/(recomp: options box: )(?!New manager ping |Kick )\S.*(?= ping (?:\d+ ms|\.\.\.))/, `$1${MANAGER}`],
  [/(recomp: options box: Kick )(?!this new human manager\?)(?:.*(?=\? Their clubs? go)|.*(?=: (?:yes|no|gone already)(?: \(|$))|.*)/, `$1${MANAGER}`],
];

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
    if (s.includes('recomp: ')) for (const [re, as] of ENGINE) s = s.replace(re, as);
    for (const [n, as] of known) s = s.replace(word(n), as);
    s = s.replace(/\bgetting (?!\[a save\])[^/\\:\n]*?\.sav(?= from the cloud)/gi, `getting ${SAVE}`);   // loader.js, a visit's step
    // Names the page does not know (a save gone, one in the cloud only): any "….sav" after a separator.
    // A name may hold brackets ("X (before edit).sav"): it runs from the last separator before ".sav".
    s = s.replace(/([/\\:]\s?|^)([^/\\:\n]*?\.sav(?:\.\d+)?)(?=$|[\s:),'"\]])/gi, (_, sep) => `${sep}${SAVE}`);
    // More saves after it in the same line, with no separator before them: a list ("no longer has A.sav, B.sav"), or the
    // name it was downloaded under ("A.sav for the PC game as B.sav").
    for (let was = ''; was !== s;) {
      was = s;
      s = s.replace(/(\[a save\](?: for the PC game as|,)?\s?)(?!\[a save\])[^/\\:\n[]*(?:\[(?!a save\])[^/\\:\n[]*)*?\.sav(?:\.\d+)?(?=$|[\s:),'"\]])/i, (_, before) => `${before}${SAVE}`);
    }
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
