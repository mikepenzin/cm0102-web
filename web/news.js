// The news of each release of the site, for What's new (whatsnew.js; web/README.md, "What's new"). Newest first.
//   id:    the release's id, a day YYYY-MM-DD (a second release on one day: YYYY-MM-DDb); ids sort as the releases came.
//   date:  the day it went live (UTC).
//   game:  a Bosman Edition release in it, in one line, or none.
//   fixed: short lines a player notices, or none.
// Each text is English and translated in the tables (web-languages skill). The features that opened to a player come
// from features.js and the server's days (early.mjs), not from here.
// A new release adds its entry at the top: a returning player sees the panel once for it.
export const NEWS = [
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
