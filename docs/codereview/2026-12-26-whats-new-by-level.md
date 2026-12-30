# What's new by level: claude/whats-new-by-level @ dc8e5994, then 9313e513

26 December 2026 (UTC). Base: origin/main 2ff2b223. One commit: `whatsnew.js`, `early.mjs`, `cloud.mjs`, `loader.js`, `account.js`, tests, README.

**Verdict at 9313e513: ready** once CI's workflow Web is green on it, with one point for the owner (at the end). (At dc8e5994: C587, P3.) Nothing in it can harm a save, an account or a payment.

Read: the whole diff; `move.js`; the account record's writers in the live code (2ded988b) and here.
CI Web on this head: completed, success.

## C587: Move my saves leaves the new marker behind, so a moved player is told of the same features again

**Where:** `web/move.js:65` (`SETTINGS`), with `web/whatsnew.js` `FEATURES_KEY`.

**What goes wrong:** the move to cm0102.app takes `cm0102-news-seen` along, but not the new `cm0102-news-seen-features`. At the new address a
guest then has a release id and no marker of the features, which `seenBefore` reads as a player from before this change: every feature newer than
the 41 counts as new. The move is on now (the live site's files.json: from 29 November 2026; the old address stops on 29 November 2027).

**Run:** the author's `world()` of `whatsnewfor.test.js`, a guest told of two features at the old address, their settings passed through
`movableSetting`:

```
old address, told: [ 'one', 'two' ] | again: null
keys moved: cm0102-news-seen
new address, told: [ 'one', 'two' ]
```

**Severity:** P3. Guests only (an account has its moments on the server), once for each browser that moves; it breaks the "once" this branch is for.

**How sure:** sure; seen in the run.

**Fix:** `cm0102-news-seen-features` in `SETTINGS`, with a line in the move's test.

### Fix agent answer

Fixed. `cm0102-news-seen-features` is in `SETTINGS` (`web/move.js`). Two tests failed first and pass now: the key in `move.test.js`, "the settings
that go", and in `whatsnewfor.test.js` a guest told of a feature at the old address who moves: nothing again at the new one, and the next feature
is told there. `move-check.mjs`: all ok. An account's own key does not move, as with `cm0102-news-seen`: its marker is on the server.

### Reviewer verdict (26 December 2026, 9313e513): **Fixed.**

`move.test.js` and `whatsnewfor.test.js`: 29 of 29; with the old `move.js` put back, the two new cases fail. Nothing else of the site's code changed since dc8e5994.

## What was tried and held

- **400 random sequences** (30 steps each, 6,533 starts, 1,197 panels): the owner releases, moves a day, opens to everyone; one account changes
  between free and Club Legend; three devices. No feature told twice, none missed, none told before it was out.
- **200 more with features taken back** (3,239 starts): none told twice; 3 not told at that start, all of one kind, which the author named:
  released, taken back before this player was told, released again, and the player starts on a device that is behind the account.
  Small point below.
- **The live code on the same account record:** its `setShown`, `stats`, options and sign-in all write `{ ...had, ... }`, so `shownFeatures` stays.
  A new page that posts a release and moments to the live server keeps the release; moments alone get 400, which is only logged.
- **The live code and the early-access record:** 2ded988b reads and writes only `early/features.json`, which this branch does not change. `came` is
  written only by the main site's first run or a change there, not by the preview.
- **No name of an unreleased feature leaks:** `since` has only what this player has. `pretendDays` goes to an admin on the preview only.
- `whatsnew-check.mjs`: all ok. `whatsnewfor`, `whatsnew`, `early`, `cloud` tests: 113 of 114. The one that fails here ("no file left on disk", the
  64 MB save) fails the same on origin/main in this container, and is green in CI.

## Small points (no answer needed)

- The kind above (taken back, released again, a device behind): such a player is not told on that device. It needs three rare things together.

## What can a player no longer see or do after it?

- The panel that opens by itself no longer has **Coming soon** and **Become a Club Legend**. Both stay in Help, What's new.
- That panel no longer lists features the player was already told of.

**Needs the owner:** the first one takes the offer to join out of a screen every returning free player sees. The README calls new things only the
owner's wish of 26 December 2026; the orchestrator should make sure that the owner knows it includes the offer to join.
