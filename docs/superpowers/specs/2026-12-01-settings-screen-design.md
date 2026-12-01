# Settings screen: Account and Options in one place (design)

Date: 1 December 2026. Asked by Mike.

## Why

Help has become a mix of how-to text and settings (Language, Colours, Statistics). The game's own options, among
them the new Attributes above 20 and School: wonderkids only, live only in the game's options box, where players do
not find them. Mike wants one Settings screen: the player's account on one tab, the options on the other, and Help
back to being help.

## Goals

- A Settings screen with two tabs: **Account** (what the Account screen shows today) and **Options** (every setting
  a player can change: the page's own and the game's).
- Help keeps only help: how to play, touch, saves, Squad Hub, Membership, the app, videos, coffee.
- The game's options can be changed from the page while the game runs, with the same effect as the game's options
  box, and the two stay in step.

## Non-goals

- No new options and no change to what any option does.
- The game's options box stays in the game, as it is (the desktop builds need it; players who know it keep it).
- No settings for the server or the account itself beyond what Account already offers.

## Anti-goals (a failure even if it works)

- Two places that disagree: an option changed on the page that the game's box shows differently, or the reverse.
- An option that seems changed on the page but does nothing until some unexplained moment: every row keeps the note
  the game's box gives it ("When a profile opens next", "From the next game day", "Applies at the next start").
- A settings.txt written in a way that loses a player's lines or comments, or that the browser's storage does not
  keep. settings.txt stays on each device (web/README.md, "settings.txt stays on each device"; tacticsync.js): it does
  not go to Cloud Saves, and this design does not change that.
- Help or Settings that is harder to find than before: Account stays one tap away, as today.

## Constraints

- The game keeps its options in settings.txt in the user folder (src/recomp_rt/win/options.c). `options_set`
  writes the file through a temporary file and a rename and keeps the player's lines (add-option skill rules); the
  page must change the file only through that, never by writing it itself.
- The page can reach the game only while the engine runs (window.Module). Today it sets one option that way:
  `rt_web_attribute_scheme` (columns.c), for the running game only.
- Every text a player reads is in ten languages (web-languages skill); the game's own box stays English.
- web/ changes go through the web-checks skill before a push; CLAUDE.md rules on early access apply to a new page
  feature (see "Left to the builder", early access).
- Same-save rule: changing an option from the page must do exactly what changing it in the game's box does.

## Approaches considered

- **A. Settings for the page's settings only** (Account; Language, Colours, Statistics), the game's options left in
  the game's box with a pointer. Small, no game change; but the new game options stay hidden, half the reason.
- **B. Settings with the game's options too (picked by Mike).** Account and Options tabs; Options lists the page's
  settings and the game's options with the same rows and notes as the game's box, written through the game's own
  `options_set` while the game runs.
- **C. Like B, with Account folded in and the Account button removed.** Rejected: the Account button and its dot show
  a player is signed in, and sign-in links and the draw open it.

## The design (B)

### Opening it

- A Settings button (a gear) in the top bar, next to Help, opens Settings on the **Options** tab.
- The Account button stays where it is, with its dot, and opens Settings on the **Account** tab. Every place that
  opens Account today (sign-in links, the draw, Membership, the early-access lines) opens that tab.
- Help gets one line near the top: "Language, colours and the game's options are in Settings" (a link that opens it).

### Account tab

Everything the Account screen shows today, as it is (account.js renders into the tab instead of its own dialog):
sign-in, level, Cloud Saves, the draw, statistics of the account, and so on. Its own Close goes; the Settings
screen has one Close.

### Options tab

Two groups:

1. **This page** (the page's own, kept in this browser as today): Language; Statistics (the choice now in Help,
   Statistics, with its text); Colours (green or red for the best, the choice now in Help, early access
   'game-colours' as now).
2. **The game** (the game's options, from settings.txt): the rows of the game's options box that the browser build
   shows, in its order and groups (Screen, Game, Network, Squads), with its labels and notes, translated. Each
   switch is On or Off; the few that are not switches (Display mode, Save folder) follow the box: Display mode as
   two choices; Save folder is left out of the page (a browser has no folders to choose; the box keeps it).
   - Rows that do nothing in a browser are left out (my call): Remember window (a desktop window's place) and Save
     folder. Display mode stays, its note "When the page loads again"; Sharp picture, All sound and Online play stay
     (the browser has them: online rooms, room.js).
   - While the game runs: the rows show the game's current values and a change goes to the game (`rt_web_option`,
     below); the row's note says when it takes effect.
   - Before the game has started (the start box), the group says "Start the game to change its options" and shows
     no rows.
   - After a change in the game's options box, the page shows the new value the next time Settings opens (it asks
     the game each time it opens).

### The link to the game

Two new functions of the engine, next to `rt_web_attribute_scheme` (src/recomp_rt/win/options.c or a small
web_options.c):

- `rt_web_options()`: the options the page shows, as text the page parses: one line per option,
  `name=value`. Only the options of the browser's box rows.
- `rt_web_option(name, value)`: `options_set` for that option (writes settings.txt as the box does) and the same
  follow-up the box does after a change, if any. Returns 1 when taken, 0 when the name or value does not fit.

The page calls them with ccall, as it calls `rt_web_attribute_scheme`. After a write the page's usual sync of the
user folder to the browser's storage keeps settings.txt, as after a change in the box.

**When a change takes effect (builder check, my call).** The game's box can only be used while the game waits for the
player; the page's top bar works at any moment, also while days pass or a match plays, and some options are read in
the middle of that work (squad_numbers_99 at each new number, full_player_search for the day, faster_days on
holiday). So `rt_web_option` checks and keeps the change, and the runtime applies it (options_set) the next time the
game waits for the player, the moment the box's own change would happen. The page shows the row's new value at once
with "Applies when the game next waits for you" while it is held. A change from the page then does exactly what the
same change in the box does (same-save rule); a same-save run checks it.

**The game's box open at the same moment (my call).** The box draws its values when it is built; a change from the
page shows in it at its next click or when it opens again. Acceptable: both read the same settings.txt, and the page
asks the game again each time Settings opens.

### Texts

New texts: the tab names, the group names, the Settings button and its tooltip, the Help line, "Start the game to
change its options", and each game option's label and note as the page shows them. Texts that say "Help,
Statistics" today say "Settings" (two in index.html). All in ten languages.

## Checks

- C: tests/options/test_options.c, `rt_web_option` sets and writes as options_set does, refuses an unknown name or a
  bad value; `rt_web_options` lists the box's rows with their values.
- Browser (stand-in engine, a new web/test/settings-check.mjs): the gear opens Options, the Account button opens
  Account; Language, Statistics and Colours work from Settings and are gone from Help; before the start the game
  group says start the game; while the game runs a switch calls the engine and shows its note; the Account tab does
  what Account did (the existing cloud-check and draw-check pass, changed only where they open Account).
- Real engine (once, before release): a switch changed in Settings shows the same value in the game's box, and the
  reverse; a change made while days pass (holiday) is held and applies when the game waits; a same-save run with an
  option changed from the page equals the same change in the box.
- web-checks skill before the push; i18n checks (web-languages skill).

## Left to the builder

- The exact top-bar layout of the gear on narrow phones (the bar's existing rules for hiding labels apply).
- Whether the rows reuse Squad Hub's switch style or the Help select style: follow the page's existing controls.
- How account.js moves into the tab with the least change.
- Early access: the Settings screen is a new place for existing settings, not a new feature, so it is for everyone;
  the Colours row keeps its own early access. (Builder's call, marked: confirm with Mike if in doubt.)
