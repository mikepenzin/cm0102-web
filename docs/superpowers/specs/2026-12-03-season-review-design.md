# Season review — design

3 December 2026. Chosen by Mike from the feature ideas of 2 December ("Season review first"), before Achievements,
which will read the same career summary.

## Why

A season of CM 01/02 ends on a news item and a history row. Players want to look back at it, and they post their
seasons on Reddit and Discord as screenshots of several game screens. A one-page review of a finished season, with a
picture made to be shared, gives them that, and each shared picture names the site.

## Goals

- For a saved game and one of its finished seasons, a review of the human manager's club: the final league table
  (the club's row highlighted, with the rows around it), the trophies won and the finals lost, the top scorer and the
  best player, the best signing, the biggest win and the worst defeat, and the record (played, won, drawn, lost, goals).
- A share picture (PNG, 1200 x 675, the size Reddit, Discord and X show whole) with the club, the season, the
  position, the trophies and two or three lines, and the site's address. Save it, or share it where the browser can
  (the Web Share API on a phone).
- Every season the save still holds, not only the last one: a season list for the career.
- Ten languages (skill web-languages). The players', clubs' and competitions' names are the save's own (`data-raw`).
- Read only: the review never changes the save.

## Non-goals

- Achievements and badges (the next feature, on the same reader).
- A public page of a whole review on the site (the share link's page has the picture and its text only: Decisions,
  "Share as a link").
- Seasons the save no longer holds (the game trims its history: docs/research/2026-10-19-club-records.md and
  history_trim.c); a season whose data is gone is left out, never guessed.
- Network games with several human managers: the review takes one manager, the one chosen (as the Scout's Manager).

## Anti-goals

- A number the game does not show or would not agree with (a table recomputed from fixtures that differs from the
  game's own, a top scorer of the wrong club).
- Hidden values in the review or the picture (current or potential ability).

## Design

- **Career reader** (`web/career.js`, page and server alike: no i18n import, as savedit.js). From a SaveGame: the
  human managers and their clubs, and for a club and a season: its league and final table, its results (fixtures:
  0x4f-byte records in `fixtures_<year>.tmp`; +0x43 and +0x44 the home and away goals, +0x45 and +0x46 the half-time
  score, -1 not played; read against the Leeds save of 25 November 2026), its trophies and finals lost (the
  competition history rows of `club_comp_history.dat`, as tests/seasons/future/history_check.py reads them), its
  players' season stats and its transfers. Every layout, with the original's addresses and the Leeds save's numbers:
  docs/research/2026-12-03-season-review-in-save.md. In short: an ended season's table from `club league history.tmp`
  (the game's own rows), the running one from the league's part; players from `player stats history.tmp` (ended) and
  `player stats.dat` (running); transfers from `transfer.dat` and `transfers_<year>.tmp`; the manager's clubs from
  `staff history.tmp`. A season runs from day 170 of its year to day 169 of the next, as the game counts it. Every
  season of a long save is there (Leeds 2001/02 to 2007/08).
- **Saved games row:** Play, Season review, Download and a ⋯ menu with Edit (Squad Hub) and Delete (last, red), all one
  height on one line; on a phone the buttons go under the save's name. A save with no finished season yet (a new game
  before its first summer) shows Season review dimmed (aria-disabled), and a tap says "No finished season yet: the
  first review comes at the end of the season". The Databases tab takes the same ⋯ menu. Mockup, approved by Mike on
  3 December 2026: https://claude.ai/artifact/Y3DWEj3AA87iGQDDE8tcKY
- **Page:** a button "Season review" on each save in Saved games and in Squad Hub's head, opening a dialog: the
  manager (when more than one), the season (newest first), then the review; "Save picture" and, where the browser can,
  "Share". The picture is drawn on a canvas in the page, in the page's language.
- **Who:** everyone, signed in or not (the picture advertises the site); a feature of `web/features.js`, key
  `season-review`, Club Legends first (CLAUDE.md; web/README.md, "Levels and early access").
- **Proof:** unit tests of `career.js` on fake saves (fakes.mjs) and on numbers read from the Leeds save; a browser
  check (review shown, picture made, its size, the locked line for a player who has it not yet); screens in de, nl, fr.

## Decisions (3 December 2026)

- The best signing: the signing of the season with the highest fee (Mike).
- The player of the season: the highest average league rating with at least ten league appearances (Mike).
- Trophies: a row of `club_comp_history.dat` names a calendar year; the club's matches of that competition are cut into
  runs at breaks of more than 60 days, and the row goes to the season that holds the last match of the run that ended in
  that year (a league title in May, a Club World Cup in December, a Community Shield in August). Leeds: the League Cup
  final lost in 2001/02, the league and FA Cup in 2005/06, six trophies in 2006/07.

### Share as a link (4 December 2026)

The owner's call: Share works as a song shared from Spotify, the text with a link whose preview in the app is the season's
picture. A file and a text shared together lose one of them in many apps, and a picture pasted from the clipboard comes
without its text. The server keeps each shared picture (shares.mjs: `shares/<id>.jpg` and `.json` in the bucket) and
serves `/s/<id>` with the Open Graph and Twitter tags. Signed in only, so the link is not a free picture host: at most
30 a day and 100 kept for an account, deleted with it. The privacy page names it.
