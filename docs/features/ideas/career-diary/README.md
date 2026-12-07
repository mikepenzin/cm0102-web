# Career diary

Feature · Season review and the career · size L (more) · folder `career-diary`

## What it gives

A diary of the player's careers, built by the page from the save with no typing: a manager page (name, nation,
favourite club, motto), and for each career its clubs, its seasons and its trophies. A season page has the league
finish with the 2nd and 3rd, each cup final and its opponent, the manager and player awards, money spent and taken in,
the players bought and sold (the highest fee marked), the squad on a pitch (new and left marked) and a note the player
writes. A player page has his career stats by season, his awards and his transfers. Over the careers: rankings by
points, a manager of the month, themed rankings (one-club man, journeyman, zero to hero) and a hall of fame of careers
the player has closed. Pictures to share for a career and a season.

## Why

A community member showed a site of this kind for CM 01/02 in the CM 01/02 World Facebook group (29 November 2026):
"a social platform that works as a proper career diary for our favorite game, so your best saves stop disappearing on
your hard drive every time you hit New Game ... you upload your save file, and the system automatically pulls the data
and lays out your entire history season by season, club by club, and trophy by trophy. Rankings, challenges, and
competitive features are on the way too". He was looking for two or three testers. Mike sent the post and its
screenshots as a feature candidate. Here the saves are
already on the page and in Cloud Saves, so the diary can fill itself after every save, with no upload. Long careers are
what players are proudest of, and a diary keeps them after a new game.

## What it builds on

- Season review and its readers (`web/review.js`, `web/career.js`: `openCareer` reads every season), share pictures
  and links (`web/shares.mjs`), Cloud Saves (the server keeps the saves).
- `docs/research/2026-12-03-season-review-in-save.md`: what a save keeps of past seasons.
- This takes in three smaller ideas: Career review, Hall of fame and Milestones (below), and links to Save of the week.

## How it would work

To discuss first. A guess at the parts: what the save holds (finals and opponents, awards, transfers with fees, a
player's stats by season: research, M); the diary's store on the server, one record per save and season (M); manager,
career, season and player pages (L); rankings, manager of the month, themed rankings and the hall of fame (M);
pictures (S); the checks (M). No engine change expected.

## Where to start

Discuss with Mike. Then research what the save holds for each part of the season page and the player page, reading the
original's functions and citing their addresses (CLAUDE.md).

## Checks

- Unit tests of the readers on saves of several seasons (a manager who changed clubs, a player who left and came back);
  a page check of each page; the rankings from faked careers.

Every feature goes to Club Legends first: skill `early-access` (its line in `web/features.js`, the gate with
`earlyState` at its entry point, the 14 days). A game option is a feature too: skill `add-option`, its own key in
`web/features.js` and its row in `web/settings.js` GROUPS (the fifth field). Every text a player reads in ten
languages: skill `web-languages`. Before pushing: skill `web-checks`. A change of game code: skill `same-save-check`
(the option off changes nothing). GLOSSARY words; `GLOSSARY.md` gets a new term.

## Open questions

- When: next after "Create your own club", not in parallel (Mike, 7 December 2026). The questions below are settled
  with Mike before the build starts.
- Our own diary in the page and on the server, or work with the community member's site (an export to it)? It is
  someone else's work: no copy of its name or look either way.
- Public pages (anyone can open a manager's diary) or private to the player, or the player chooses?
- Points for the rankings: how a title, a cup and a finish count.
- Only seasons played on this site, or also a save brought in from the PC game?
- Club Legends first (skill `early-access`), like every feature.
