---
name: early-access
description: Every new feature of CM01/02 Web goes to Club Legends first, for a set period, and only then to every player. Use when building or planning any new feature, page control, Squad Hub tab, game option, Library database or setting players will see; for "new feature", "add a button", "add a tab", "early access", "Club Legends first", "features.js", "locked line", "Early access badge", "when does everyone get it", "open it now", or a spec or plan that adds something players can use.
---

# Club Legends first

Every new feature is for **Club Legends** (and admins) first. Everyone else sees it **locked** where it would be, with
the day it opens to them. On that day it opens to every player under its usual rules (Free, Squad Player, and so on).
The design is web/README.md, "Levels and early access"; the code is `web/features.js`, `web/early.js` (page) and
`web/early.mjs` (server).

## What counts as a new feature

- **Yes:** anything a player can newly use or see: a button, a tab, a filter, a Squad Hub editor field, a page option, a
  game option shown on the page, a new kind of Scout or Cloud Saves ability, a new Library database.
- **No:** a bug fix, a wording or translation change, a speed-up, a layout change, moving existing controls to a new
  place (the Settings screen moved Language, Colours and Statistics: not early), the legal pages, the server's own
  admin tools, the game's version line in Help ("Game version: Bosman Edition 0.8.1": every player tells support which
  version they are on; the owner's decision of 7 December 2026: to everyone at once, no features.js key).
- **Everyone's from the first day** (the owner's call only, e.g. the year story at Christmas): its line in
  `features.js` with `everyone: true` (no day, no gate; `early.mjs` leaves it out), and step 6's "it is there" check
  and README row as for any key. Not a way to skip early access on your own.
- **In doubt:** ask Mike before building. Don't decide silently that a feature is "too small" for early access.

## The period

- **Default: 14 days.** The server gives a key it sees for the first time today + 14 days (`EARLY_DAYS`, early.mjs) and
  writes it to `early/features.json`, so the clock starts when the first build with the key runs on the live site.
  **The preview never starts it** (both sites share the store): there a new key is early, the day shown is only what it
  would be from today, and the admin page says that its days start on the main site. A day saved on the preview's admin
  page does count, on both sites: set it there only on purpose.
- A day opens at **00:00 UTC**.
- **Mike changes the day** on the admin page, Early access tab (a later or earlier day, or **Open now**). Never change
  `EARLY_DAYS` or write `early/features.json` by hand for one feature. If a spec names a different period, tell Mike to
  set that day on the admin page after the deploy.
- **Library databases:** the admin page's library form, "Club Legends only until": 14 days ahead by default.

## Building a feature: the steps

1. **Its line in `web/features.js`:** `{ key, name }`, with a short comment saying where it lives.
   - `key`: a-z, 0-9 and `-`; never reuse or rename a key that has shipped.
   - `name`: English, as the admin page shows it.
2. **Gate its entry point** with `earlyState(account.me, key)` (`web/early.js`). In loader.js the helper is
   `featureAccess(key)`, which gives `{ state, badge, locked }`. Follow a neighbour (gamecolours.js, editor.js
   `coloursAccess`, setspanel.js). The three states:
   - `open`: as usual.
   - `early` (a Club Legend, before the day): the feature, with `badgeHtml()` beside it.
   - `locked` (everyone else, before the day): `lockedHtml(day, { signedIn, offer })` in its place. That is the
     dimmed line "Club Legends have it now · everyone from {date}", with Sign in when signed out and Become a Club
     Legend. The feature itself is **not** drawn and does nothing.
   - Redraw on `account.onAccountChange` (a player who joins or signs out sees the change at once).
3. **A route of its own on the server:** check there too: `(await cloud.planOf(user)).level === 'legend'` while `isEarly(day)`
   (early.mjs), else 403 with the day. A feature that lives only in the page is gated in the page only (early access is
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
   - **It is there:** the check opens the screen where the feature shows, with it on, and finds it (the column, the
     button, the line), so that a later change that removes it (a Bosman update, a refactor) fails. Every key of
     `web/features.js` has one; the list of keys and their checks is in `web/README.md` (Features and their checks).
7. **README:** the feature's own section names its key ("features.js `game-colours`, Club Legends first").
8. **Tell Mike** in the final message: the key, that it opens to everyone 14 days after the deploy, and that the admin
   page's Early access tab changes the day. It is also news for the supporters: offer a Buy Me a Coffee post or email
   line ("new for Club Legends: …, everyone from {date}").

## Don'ts

- Don't skip the gate because the feature is "only a setting".
- Don't give the feature to Squad Players early: early access is Club Legends (and admins) only.
- Don't hide a locked feature without a trace. The locked line in its place is how players learn it exists.
- Don't list a feature in features.js after it has opened. Its line may stay; a key whose day has passed is open.
