// The news of each release of the site, for What's new (whatsnew.js; web/README.md, "What's new"). Newest first.
//   id:    the release's id, a day YYYY-MM-DD (a second release on one day: YYYY-MM-DDb); ids sort as the releases came.
//   date:  the day it went live (UTC).
//   game:  a Bosman Edition release in it, in one line, or none.
//   fixed: short lines a player notices, or none.
//   title: the heading of its note (default: A word from us).
//   note:  a word from the site to every player, or none; notePaying: its words for a player who pays, if other; show: where its button takes the player (whatsnew.js showMe).
//   note may be a list: a paragraph each. noteSoon: a last paragraph with {day}, the day the features of `with` open to everyone, until then.
//   with:  features (features.js) that came with it, several, so that one the admin moves changes nothing: the release's day is then the day the main site first ran it, from the server's
//          days (whatsnew.js dated), and date stands only where those are not known. Its id must still sort after the one before.
//   until: the day it is no longer shown (a note of its days), or none. An entry shows from its date (the page's clock,
//          christmas.js pageDay: an admin's pretend day on the preview).
// Each text is English and translated in the tables (web-languages skill). The features that opened to a player come
// from features.js and the server's days (early.mjs), not from here.
// A new release adds its entry at the top: a returning player sees the panel once for it.
export const NEWS = [
  {
    // The big version after Christmas 2026 (docs/live-readiness.md). Its texts wait for the owner's yes. No day is written here: with.
    id: '2026-12-24b',
    date: '2026-12-24',
    with: ['career-diary', 'squad-planner', 'injuries-bans', 'squad-progress', 'install-app', 'substitutes', 'attribute-display'],
    title: 'Your careers now have a home',
    note: [
      'Careers, a new tab in Saved games, remembers every career you play here: the seasons, the trophies and your own notes. It stays even when the save is gone.',
      'Squad Hub has two new tabs for a saved game. Planner shows your squad by position, with the gaps, the injuries and the bans. Progress shows who grew between two saves.',
      'There are 18 new game options too, from more substitutes to attributes as stars. All are off until you turn them on.',
      'Saving is safer: your last save stays until the new one is stored, and the page tells you when your browser is full.',
    ],
    noteSoon: 'Club Legends have the new features now. Everyone gets them on {day}.',
  },
  {
    // Christmas 2026 (christmas.js; the note approved by the owner, 7 December 2026).
    id: '2026-12-24',
    date: '2026-12-24',
    until: '2027-01-02',
    title: 'Merry Christmas',
    note: 'Merry Christmas! Thank you for playing CM 01/02 with us this year. From today until 1 January everything is yours: every signed-in player is a Club Legend, with Cloud Saves, the full Scout and every new feature early. And have a look at your 2026 in CM. Enjoy the holidays, and may your title race go to the last day. Mike',
    // For a player who pays for Membership (/api/me user.paying): no words about everything being free this week.
    notePaying: 'Merry Christmas! Thank you for playing CM 01/02 with us this year, and for supporting it. Have a look at your 2026 in CM. Enjoy the holidays, and may your title race go to the last day. Mike',
    show: 'yearcard',
  },
  {
    // Online play (the post of 18 or 19 December 2026; days checked against /api/me on 17 December: hosting for members from 28 December).
    id: '2026-12-18',
    date: '2026-12-18',
    title: 'Online play',
    note: 'Online play is here! One of you hosts a network game, and friends join free in their browser with the link or the code, no account needed. Open games lists games you can join: Club Legends first, everyone from 30 December. Hosting is for Club Legends first, and for every member from 28 December. See you online! Mike',
    show: 'online',
    fixed: [
      '14 fixes since 7 December. The ones you may have noticed:',
      'Joining an online game no longer breaks after a site update.',
      'Firefox runs the game reliably.',
      'A crash after the Coaches screen is fixed.',
      'A big save upload on an iPhone no longer closes the tab.',
      'A damaged save file gives a clear reason, and so do a game file that cannot be read and a browser with no room left.',
      'Saves of a renamed database load, and a database that is too different gets one clear message.',
      'A save you removed on one device no longer comes back from an older copy on another.',
      'Account export: each Cloud Saves list comes on its own, and one that failed says so, with Try again.',
      'The start box no longer says "0.0 MB of game files" when a few small files are missing.',
    ],
  },
  {
    id: '2026-12-07',
    date: '2026-12-07',
    game: 'Bosman Edition 0.8.1: real new players join over the seasons, a Rules tab with 37 rules for a new game, faster days. Every rule is off by default: Off means the original game.',
    fixed: [
      'The 4th column of hidden attributes is back on the player profile.',
      'Attribute groups Off shows the profile without groups again, also with the hidden attributes on.',
    ],
  },
];
