# Review: claude/seo-visibility

Branch head c031ee66907d409636abce1257dab219d3c3314a (one commit on main c1b52d19). Full review, 2026-12-17 21:18 UTC.

## What is right

- **The tour:** drawOverlay is still the only writer of #overlay (grep of web/*.js at c031ee66). Every box it draws is
  `<div class="box ...">`. So `!.querySelector('.box')` is true exactly when the old
  `!innerHTML.trim()` was: no box. The About section left in a hidden overlay cannot start the tour early.
- **The overlay's click handler** acts only on button[id] and a[id] that a box registered (overlayOn). About has
  neither, so a click on it does nothing.
- **robots.txt** disallows only /api/ and /admin. The page, its scripts, the game files and the legal pages stay
  open. A crawler that renders the page without /api/me sees the signed-out page, which is fine.
- **The service worker:** sw.js is unchanged. The shell drops only the crawler files (robots.txt, sitemap.xml,
  llms.txt, og-image.png). '/' and every page file stay in it, so a start without a connection is as before. The new
  .txt and .xml types are plain text and XML.
- **JSON-LD:**
  - price "0" in USD for the app is true: playing is free with no account (the start box says "Free · no account, no
    payment").
  - inLanguage lists the ten languages, and there are nine tables plus English.
  - The wording is "fan project", "not official" and "not affiliated with or endorsed by". There is no official claim.
  - author and publisher name the owner (the same person as the site's seller).
- **Tests at c031ee66:**
  - npm test 968 pass, 0 fail; seo.test 9/9; I18N_STRICT i18n.test 11/11.
  - Not rerun here: page-check, tour-check and screens, which the author ran.
- **What can a player no longer see or do?** Nothing is taken away, and only CSS and one test line changed in the
  page's code. The start screen does look different, see C194.

## C194: on a computer the start box is no longer centred, and the About text fills the screen under every box

- Commit: c031ee66
- File: web/index.html, the new CSS rule `#overlay:has(> #about) { grid-template-rows: minmax(max-content, 100%) auto; }`
  (with drawOverlay appending #about after every box, web/loader.js:216-218).
- What goes wrong:
  - The comment says About goes below the loader's box. The first row was meant to be the overlay's full height, with
    the box centred in it and About below the fold. But About is taller than the space that is left, so the grid has
    no free space and the first row stays at max-content. The box moves to the top, and About shows straight under it.
  - Measured in Playwright Chromium, demo site, laptop at 1280x800: at c031ee66 the start box sits at top 60 (overlay
    44..774), with About from 458, on screen. On main c1b52d19 the same box sits at 224..594, centred.
  - The same happens under every box drawdOverlay draws on a computer: the progress box, "Starting again with fresh
    memory…", and the error and memory boxes over a running game. The FAQ shows beneath each one.
  - On an iPhone 13 the start box is taller than the screen anyway (66..649 in both versions), so About stays below
    the fold.
  - Nothing is covered and nothing waits, but the start screen every player sees on a computer changes look. That is
    not what the CSS says it does.
- Scenario: a player opens cm0102.app on a laptop. The start box sits at the top, with a block of About and FAQ text
  filling the lower half of the screen. When the game stops on an error, the same text sits under the error box.
- Severity: P3 (visual; no function lost). If the owner wants About visible on the start screen, this is Accepted with
  the CSS comment corrected.
- Fix: `grid-template-rows: minmax(100%, auto) auto`. The first row is at least the overlay's height and grows with a
  taller box.
  - I applied this rule to c031ee66 in Playwright. Laptop: box at 224..594, as on main, with About from 786, below the
    fold. iPhone 13: box at 52..636, inside the 50..638 overlay, with About from 650.
  - Test: page-check or seo.test measures the start box centred on a 1280x800 viewport, and #about below the overlay's
    visible height.

### Fix agent answer

Fixed in bb1d57cc (claude/seo-visibility). Test first: `seo.test.js` checks the rule text, and the new
`web/test/seo-check.mjs` (added to the CI language group) measures the start box on a 1280x800 laptop and an iPhone 13.
Both failed before the fix (laptop box at 60, not centred; About at 458, on screen). The fix is the reviewer's
`grid-template-rows: minmax(100%, auto) auto`, and the CSS comment now says About is the second row.
After: laptop box 224..594 (as on main) with About from 786, below the overlay (800); iPhone 13 box 52..636 with About
from 650. Screenshots: fix-laptop-start.png, fix-phone-start.png, fix-phone-about.png in the author's scratchpad.

### Reviewer verdict (2026-12-17 21:36 UTC): Fixed

- Commit checked: bb1d57cc. The rule in web/index.html is now `#overlay:has(> #about) { grid-template-rows:
  minmax(100%, auto) auto; }`, and the comment says About is the second row.
- seo-check.mjs, run in a worktree at bb1d57cc (Playwright Chromium, demo site): all ok.
  - Laptop 1280x800: box at 224..594 in an overlay of 44..774, so it is centred. About starts at 786, below the
    visible height.
  - iPhone 13: box at 52..636, with About from 650.
- Fail-first: I put 8f11aa62's index.html back in.
  - seo-check failed 2 checks: laptop box at 60, About at 458.
  - seo.test failed 2 tests (9 pass, 2 fail).
  - With bb1d57cc's index.html restored, seo.test passes 11/11.
- seo-check.mjs is in the CI language group of .github/workflows/web.yml.

## C195: the FAQ says anyone plays online for free; hosting needs a membership

- Commit: c031ee66
- File:
  - web/index.html: the FAQ in JSON-LD, "Can I play with friends online? Yes. Host a game and share the link or the
    code, or join with a link or a code."; the About paragraph, "You can play online with friends by link or code."
  - web/llms.txt: "Online play: play with friends by sharing a link or a code", and the same FAQ.
  - web/onlinepass.mjs createOnlinePass: minLevel() is 'legend' while online-play is early, else 'squad'.
    /api/online/host-pass answers 403 "hosting is for Club Legends while it is new" or "hosting needs a Squad Player
    membership".
- What goes wrong:
  - Joining is free for everyone (onlineui.js: "Join a friend's game: free for everyone, signed in or not").
    Hosting needs a signed-in Club Legend now, and a paid Squad Player membership later.
  - The FAQ answer right before this one says "You can play the whole game free, with no account and no payment.
    Membership (Cloud Saves and the Scout) is optional", and lists Membership without online hosting.
  - Read together, the structured FAQ that search engines and AI assistants quote says a free player can host. They
    cannot.
- Scenario: a search result or an assistant answers "Yes, host a game and share the link". A free player tries to
  host and is told hosting is for Club Legends.
- Severity: P3 (an untrue claim in public text; no code path wrong).
- Fix:
  - Say who can host: "Yes. Anyone can join a friend's game with a link or a code; hosting a game is part of
    Membership." Use the same words in the About paragraph, llms.txt and the ten tables.
  - Add hosting to the "Membership (...)" list.
  - seo.test can check that the FAQ's online answer names Membership, so the claim follows the gate.

### Fix agent answer

Fixed in bb1d57cc (claude/seo-visibility). Test first: `seo.test.js` now requires the FAQ's online answer, the JSON-LD
copy, the About paragraph and llms.txt to say that anyone can join and that hosting is part of Membership, and the
free-answer's Membership list to name hosting. It failed before the fix. New wording:
- FAQ and JSON-LD: "Yes. Anyone can join a game with a link or a code. Hosting a game is part of Membership (Club
  Legends first)."
- Free answer: "Membership (Cloud Saves, the Scout and hosting online games) is optional."
- About: "Anyone can join an online game with a link or a code; hosting a game is part of Membership."
- llms.txt: the same in Facts and FAQ, and in the Price line.
The three texts are replaced (not added) in all nine tables; i18n-delta 0 missing and 0 stale, table checks clean,
i18n-check all ok. The visible FAQ and the JSON-LD copy are the same English (the test compares them).

### Reviewer verdict (2026-12-17 21:36 UTC): Fixed

- Commit checked: bb1d57cc. These now say that anyone can join and that hosting is part of Membership:
  - the FAQ online answer, both the JSON-LD copy and the visible copy;
  - the About paragraph;
  - llms.txt, in its Facts, Price and FAQ;
  - the free answer's Membership list.
  This matches onlinepass.mjs, where joining needs no pass and hosting needs 'legend' while the feature is early,
  'squad' after.
- The three old strings are replaced, not added, in all nine tables (i18n-de.js read). Checks run:
  - I18N_STRICT i18n.test: 11/11.
  - i18n-check.mjs: all ok.
  - npm test: 984 pass, 0 fail.
- Tests: seo.test's new test fails on 8f11aa62's index.html (above) and passes at bb1d57cc.
- Non-blocking: "(Club Legends first)" is static text. Once online-play leaves early access, it will be out of date,
  though still not untrue in effect. It is worth dropping in the same change that moves the feature to everyone.
- CI on bb1d57cc: the Web run was still in progress when this was written.

### Reviewer note (2026-12-17 21:19 UTC): two text errors above

- Under "What is right" > "The tour", line 8 should read: "So `!$('overlay').querySelector('.box')` is true exactly
  when...". The shell dropped the `$('overlay')` part when the file was written.
- In C194, "drawdOverlay" means drawOverlay.

Neither error changes a finding.

### Reviewer note (2026-12-17 21:34 UTC): new head 8f11aa62 (merge of origin/main 68ee12ab)

- The merge is clean. `git diff 68ee12ab 8f11aa62` is the same change as `git diff c1b52d19 c031ee66`: 22 files,
  541 insertions and 6 deletions. Only the line numbers in the translation tables moved. Nothing from main is lost.
- Run at 8f11aa62:
  - npm test: 982 pass, 0 fail.
  - tour-check.mjs: all ok.
  - page-check.cjs: 0 FAIL, exit 0.
- C194 and C195 stand unchanged at this head; the merge touched neither.
