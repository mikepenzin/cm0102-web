# Feature ideas

5 December 2026. Ideas for what players get: in the game itself (as options) and on the page around it (Squad Hub,
Saved games, Season review, the account). System work (speed, crashes, the server, the admin page) is in
`ideas-system.md`; the patches of the CM0102Patcher community are in `patcher/`.

Each idea says what the player gets, why it is worth it, what it builds on, and a rough size (S: days, M: a week or
two, L: more). None is decided: Mike picks; a game rule needs Max. Every one that is built goes to Club Legends first
(skill `early-access`) and has its texts in ten languages (skill `web-languages`). The page ideas are checked against
the page's code (none exists today); the game ideas are not checked against the original yet: read its news and
screens first, some may be there in another form.

## In the game (options, off by default)

| Idea | What the player gets | Builds on | Size |
|---|---|---|---|
| Autosave by date | the game saves itself every month (or week) of game time, to its own slot, besides the player's own saves | `save_backups` keeps copies of a save the player makes; this makes one with no click. The page's vault and Cloud Saves take it like any save | M |
| Deadline day summary | on the last day of each transfer window, one news item listing every transfer of the player's leagues in that window | the transfer news the game already writes | M |
| Contract expiry reminder | a news item a few months before a player of the squad has six months left, so no one leaves on a free by surprise | the game's contract dates | S |
| Youth intake news | when the youth players of the player's club come in, one news item with their names, positions and the coach's view | regens are made at a known point of the season | M |
| Bigger text on phones | the game's text one size up on a small screen (see `patcher/bigger-fonts`) | HD text (0.5.1), the browser's picture fill | M |
| Challenge modes | a new game with a rule the player chooses: no transfers above a fee, youth only, blind mode (`patcher/blind-mode`), no scouting | settings read at Start new game, kept by the game as `changing_rules` is | M |

## On the page: Squad Hub and the Scout

| Idea | What the player gets | Builds on | Size |
|---|---|---|---|
| Progress between two saves | pick two saves of one career: each player's ability and attributes then and now, the biggest risers first ("who grew this season?") | the save reader (`savedit.js` `read`), the Scout's rows | M |
| Value for money | the Scout sorts by ability or potential for the asking price and wage, so a bargain shows first | the Scout's columns, the save's values and contracts | S |
| Squad planner | the player's squad by position and age, with contracts ending, loans out and the gaps (no left back under 30) | Squad Hub's Players list | M |
| Injuries and bans board | every injured or banned player of the club, with the days left | the save's injuries and bans | S |
| Club finances over seasons | the club's balance, income and wages season by season as a chart, from the saves the player kept | `club-finances`, older copies in the vault | M |
| Export to a spreadsheet | the Scout's or the Players list's rows as a CSV file | the lists already on screen | S |
| Shortlist to Squad Hub and back | the game's Short List shown in Squad Hub, kept in step both ways | `shortlist` (Scout to shortlist) | S |

## Season review and the career

| Idea | What the player gets | Builds on | Size |
|---|---|---|---|
| Career review | every season of a save on one page: trophies, finishes, the best players of each season, and one picture for the whole career | `season-review` reads each season already | M |
| Hall of fame | the players who played most, scored most and won most for the player's club across the career | the save's player histories | M |
| Milestones | a short line when the career passes a mark: 100th win, first title, ten seasons at one club; shown in the review and shareable | the review's facts | S |
| Weekly save of the week | players may enter a season review; the admin page picks one and the site shows it | Share links (`shares.mjs`) | M |

## Community

| Idea | What the player gets | Builds on | Size |
|---|---|---|---|
| Shared tactics | send a tactic as a link; the receiver adds it to the game's tactics | Share links, tactics in Cloud Saves (`tacticsync.js`) | M |
| Community databases | players send a database to the Library; the admin page approves it before others see it | the Library and its admin section | M |
| Monthly challenge | one challenge a month (e.g. promote a club from the lowest league in three seasons), checked from the saved game the player sends; the ones who made it shown on the site | the save reader, the monthly draw's page | L |
| Online play for more players | a league of friends' clubs over weeks, each playing when they can | online play (0.7.0) runs one game at a time for everyone in it | L |

## The account and the app

| Idea | What the player gets | Builds on | Size |
|---|---|---|---|
| What's new | after a new version, a short card of what changed, in the player's language | the reload prompt (`release.js`) says only that a version is new | S |
| Notifications | "your Cloud Save is in", "a new database in the Library", "Club Legends: a new feature" as phone notifications, each one the player turned on | the installed app and its service worker | M |
| Give a membership | buy a Squad Player month for a friend | the admin page's gifts (`grants/`) and Paddle | M |
| Magnifier on phones | a long press on small text shows it larger under the finger | touch input (`touch.js`); a long press is the right button today, so it needs another gesture | M |
