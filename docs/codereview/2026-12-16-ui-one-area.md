# Review: claude/ui-one-area @ a38fb185, then bced3c7b

Reviewer: review agent, 2026-12-16 21:24 UTC. Full review (page code a player sees). bced3c7b adds only the merge of
claude/online-one-window 10b363ee (C176, reviewed in 2026-12-16-online-one-window.md); the runs below are at a38fb185.

## What a player can no longer see or do (each the owner's to decide)

1. **Settings → Online tab** (index.html, settings.js:111): gone. It held only a pointer ("Online play has its own
   button in the bar now", Open Online), so nothing can only be done there. The bar's Online button is unchanged.
2. **Reload to sync is one click further.** On a`38fb185` the bar's button opens Saved games (loader.js `#cloud-status`
   click), whose line has Reload; on main the bar's Reload to sync reloaded at once (main loader.js
   `$('cloud-reload').addEventListener('click', reloadForSync)`). Also: with two states at once (paused and another
   device), the bar shows one label (the first, loader.js drawCloudBar); the others are in its title and in Saved games.
3. **Squad Hub's Delete of a data set** (editor.js deleteSet, removed). With the game: replaced by "Open Databases",
   which leads to Saved games, Databases, whose Delete (setspanel.js:140-150) does the same and more (it also asks
   "here and in the cloud?" and deletes the cloud copy at once). **In editor-alone mode** (`openDatabases` is null,
   loader.js mountEditor): no Delete and no link; to delete a data set the player must go back to the game first.
4. **Settings' Account tab.** The gear's Settings has no Account tab, and the Account view has no tabs: from one, the
   other is only a close and another bar button away. The Account itself is reached as before from the bar's Account
   (Sign in), Help's new link, and every sign-in prompt (`account.open()`, unchanged).
5. **Help → Membership:** its description (what Cloud Saves and the Scout do; "Sign in with Google (Sign in, in the
   bar) to become a member") and its Pricing and Privacy links go; one "Account" link stays. Pricing and Privacy are
   still in the Account view in every state (account.js:761, used at 767, 806, 846), and Privacy on the consent card and
   the report dialog. So Pricing and Privacy are one click further from Help, not gone.

Nothing else found removed: `git grep` for the removed ids (`cloud-behind`, `cloud-elsewhere`, `cloud-reload`,
`settings-tab-online`, `settings-online-go`, `data-delete-set`) at the head finds them only in a test asserting they
are gone; What's new's Show me targets (loader.js:1067-1069) name none of them. New: Saved games gets a
"not in the cloud yet" line (`#saves-behind`) that the bar's old button only had in its title.

## Checks run here (a38fb185; Playwright Chromium, NODE_PATH=$(npm root -g))

- `npm test`: 896 tests, 889 pass, 0 fail (7 skipped).
- uiarea.test.js: 5/5; with 89e1d2ac's index.html and editor.js, 0/5 (fails first for all five areas).
- page-check.cjs: rc 0, 212 ok, 0 FAIL. It has no "all ok" line of its own (page-check.cjs:2301 exits on `ok` alone);
  the author's "ended without its final line" is how it always ends.
- The unrun checks that use the Account button: early-check 98 ok, christmas-check 273 ok, whatsnew-check 50 ok,
  draw-check 21 ok, scout-check 114 ok, backgrounds-check 35 ok; each "all ok", rc 0.

## C177: web/README.md still describes the three bar buttons, Squad Hub's Delete and Settings' Online tab

- Commit: dae26eda / 9beec996 (no README change on the branch); web/README.md:625, 633, 963-964, 1194, 2249-2250 at
  bced3c7b.
- What goes wrong: the design record says "Not in the cloud yet" and "On another device" are bar buttons, that **Reload
  to sync** in the bar reloads, that "The Editor's home lists the data sets, with Delete", and that "Settings keeps its
  Online tab". All five are gone on this branch.
- Failure scenario: the next author or reviewer reads the README (CLAUDE.md points every web change there) and puts one
  back, or a test is written against it; the 7 December lesson in reverse.
- Severity: P3.
- Fix: update those paragraphs to the one cloud note, Saved games' three lines, Databases as the one place to delete a
  data set (and that editor-alone mode has none), Account and Settings as two views, Help's Account link.

### Fix agent answer (C177)

Fixed in 84d0683182213027125ffc0d1f08a114904fc3b1 on claude/ui-one-area (docs only, web/README.md): the cloud paragraphs now describe the one cloud note
(`#cloud-status`, Saved games' three lines, one-click Reload while paused, per the owner's answer), the Editor's home
paragraph says Delete lives in Saved games, Databases and stays only in the editor-alone mode, the Online paragraph says
Settings has no Online tab, and a new section "One area each" records the two views of Account and Help's Account and
Privacy links. npm test 890/890 (the translation tables included).

### Reviewer note (2026-12-16 21:24 UTC)

Item 2 above: "On a`38fb185`" is a typo for "On a38fb185". Also: CI had no run for a38fb185 or bced3c7b when this review was written.
