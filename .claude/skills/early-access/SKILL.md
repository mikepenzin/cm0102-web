---
name: early-access
description: Every new feature of CM01/02 Web goes to Club Legends first, for a set period, and only then to every player. Use when building or planning any new feature, page control, Squad Hub tab, game option, Library database or setting players will see; for "new feature", "add a button", "add a tab", "early access", "Club Legends first", "features.js", "locked line", "Early access badge", "when does everyone get it", "open it now", or a spec or plan that adds something players can use.
---

# Club Legends first

Every new feature is **released by the owner in two steps** (the owner's wish, 25 December 2026): first to **Club Legends**, then to
everyone. A new key starts **not released** on the main site: no player and no Club Legend sees anything of it, an admin sees it with a "Not
released" badge. The owner releases it to Club Legends on the admin page (now or on a day); then everyone else sees it
**locked** where it would be, with the day it opens to them, and on that day it opens to every player under its usual rules (Free, Squad Player, and so on).
The design is web/README.md, "Levels and early access"; the code is `web/features.js`, `web/early.js` (page) and
`web/early.mjs` (server).

## What counts as a new feature

- **Yes:** anything a player can newly use or see: a button, a tab, a filter, a Squad Hub editor field, a page option, a
  game option shown on the page, a new kind of Scout or Cloud Saves ability, a season of our own in the Library (a community database is everyone's at once).
- **No:** a bug fix, a wording or translation change, a speed-up, a layout change, moving existing controls to a new
  place (the Settings screen moved Language, Colours and Statistics: not early), the legal pages, the server's own
  admin tools, the game's version line in Help ("Game version: Bosman Edition 0.8.1": every player tells support which
  version they are on; the owner's decision of 7 December 2026: to everyone at once, no features.js key).
- **Everyone's from the first day** (the owner's call only, e.g. the year story at Christmas): its line in
  `features.js` with `everyone: true` (not released at first, as any key; then one day, for every player at once, never locked), and step 6's "it is there" check
  and README row as for any key. Not a way to skip early access on your own.
- **In doubt:** ask Mike before building. Don't decide silently that a feature is "too small" for early access.

## The period

- **Nothing is released by itself.** On the main site a new key waits, for as long as the owner likes. The admin page's Early access tab has two
  days per feature: for Club Legends and for everyone (filled in 14 days later, to change or to leave empty: "no day yet").
  Several can go out as one wave.
- **The preview** shows everything, whatever is released on the main site, and its admin page changes none of the main site's days.
  Until the main site has the version with the releases, days for the features it does not have yet can be planned there (README, Plans).
- A day opens at **00:00 UTC**. Everyone's day is never before the Club Legends'.
- Never write `early/release.json` or `early/features.json` by hand, never change `EARLY_DAYS` for one feature, and never add a key to `RELEASED_BEFORE`
  (features.js): that is the list of what the live site had when this began.
- **Library databases:** the admin page's library form, "Club Legends only until", empty by default. A community database (not made by us) is
  everyone's from the first day, never locked (the owner, 30 December 2026). Only a season of our own goes to Club Legends first.

## Building a feature: the steps

1. **Its line in `web/features.js`:** `{ key, name }`, with a short comment saying where it lives.
   - `key`: a-z, 0-9 and `-`; never reuse or rename a key that has shipped.
   - `name`: English, as the admin page shows it. `title`, `line`, `where`: for What's new; a key without them has `about`, one
     English line for the admin page.
   - `needs: ['other-key']` when it is half a feature without the other: the admin page then asks before releasing it alone.
     (An option of Settings, Patches needs `game-options` by itself.)
2. **Gate its entry point** with `earlyState(account.me, key)` (`web/early.js`). In loader.js the helper is
   `featureAccess(key)`, which gives `{ state, badge, locked }`. Follow a neighbour (gamecolours.js, editor.js
   `coloursAccess`, setspanel.js). The three states:
   - `open`: as usual.
   - `early` (a Club Legend, before the day): the feature, with `badgeHtml(account.me, key)` beside it (an admin
     gets this state too while it is not released, and the badge then says Not released).
   - `locked` (everyone else, before the day): `lockedHtml(day, { signedIn, offer })` in its place. That is the
     dimmed line "Club Legends have it now · everyone from {date}", with Sign in when signed out and Become a Club
     Legend. The feature itself is **not** drawn and does nothing.
   - **Not released** is `locked` too, and `lockedHtml` is then empty. So nothing around the gate may show either: put
     `data-gate="<key>"` on its tab, heading, group, line of Help or button (`data-gate="a b"`: there while one of them is), in an
     Angular template as well. Where the page chooses in code (a default tab, a sentence that names it), ask `isHidden(account.me, key)`.
   - Redraw on `account.onAccountChange` (a player who joins or signs out sees the change at once).
3. **A route of its own on the server:** check there too: `await early.allows(key, { level, admin, tester })` (early.mjs; tester: cloud.mjs `isTester`), else 403. A feature that lives only in the page is gated in the page only (early access is
   a perk, not a secret).
4. **A game option (settings.txt, the game's options box):** a new option is a feature too.
   - Its own key in `web/features.js` (under "Each new game option is a feature"; name `Option: …`).
   - The same key as the fifth field of its row in `web/settings.js` GROUPS: the row shows the locked line in place of
     its select until the day. The whole game group is also behind `game-options`.
   - The engine is locked too: the page tells it which of those options are not open to this player yet
     (`rt_web_option_lock`, `src/recomp_rt/win/web_options.c`), at the game's start and at each change of account. A
     locked option runs at its default, the game's own options box leaves its row out, and settings.txt keeps the
     player's value for when it opens. Nothing to add for a new option beyond the key on its row; the same-save run
     `locks` (`PATCH_OPTIONS` in `tests/smoke/smoke_run.py`) gets its name. Build the option itself with the add-option
     skill (its step 7 is this gate).
5. **Texts:** the badge and the locked line are already translated. The feature's own texts follow the web-languages
   skill.
6. **Checks** (web-checks skill), in the feature's own check (or early-check.mjs). Fake `/api/me` with
   `early: { legend, features: { [key]: day } }`, with day a few days ahead:
   - **Club Legend:** the feature and the **Early access** badge.
   - **Signed in, below Club Legend:** the locked line, no feature, and its action does nothing (no request, no engine
     call).
   - **Signed out:** the locked line with Sign in.
   - **No key in `early.features` (open):** the feature, no badge.
   - scout-check.mjs "colours early" is a worked example.
   - **Not released:** `web/test/release-check.mjs` goes through every key by itself. Give the new key its line in `PLACES` (feature-places.mjs)
     there (the screen and what to look for); without one it fails.
   - **It is there:** the check opens the screen where the feature shows, with it on, and finds it (the column, the
     button, the line), so that a later change that removes it (a Bosman update, a refactor) fails. Every key of
     `web/features.js` has one; the list of keys and their checks is in `web/README.md` (Features and their checks).
   - **A new check file** gets its line in `web/test/checks.mjs`, and the full set (`node web/test/run-all.mjs`) passes here
     before the handoff: GitHub runs no checks.
7. **README:** the feature's own section names its key ("features.js `game-colours`, Club Legends first").
8. **Tell Mike** in the final message: the key, that no player sees it until it is released on the admin page's Early access
   tab, and what it needs beside it. When it is released it is also news for the supporters: offer a Buy Me a Coffee post or
   email line ("new for Club Legends: …, everyone from {date}").

## Don'ts

- Don't skip the gate because the feature is "only a setting".
- Don't give the feature to Squad Players early: early access is Club Legends (and admins) only.
- Don't hide a feature that Club Legends have. The locked line in its place is how players learn it exists. (Not released is
  the other way round: no trace of it at all.)
- Don't list a feature in features.js after it has opened. Its line may stay; a key whose day has passed is open.
- Don't show a control that has no `data-gate` or `earlyState` of its own beside a gated one: it stays when the feature is not released.
