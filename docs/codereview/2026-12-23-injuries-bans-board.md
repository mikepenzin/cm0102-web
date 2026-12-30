# Review: claude/injuries-bans-board @ 8d93f055

23 December 2026 (UTC), by the second reviewer. The difference to claude/squad-planner, on which it stands.

**Verdict:** ready to merge at 9124deba: C339 is Fixed, no finding open, CI green (all seven groups).

**Read:** the whole diff and web/unavailable.js; the original's words for the time left (0x7e5780 to 0x7e5949: the same limits, 1, 6, 9, 14, 28, 40, 365 and 450 days, and the same sums), and the addresses named in the review of the planner.

**Run here,** merged with claude/squad-planner dc57992d (no conflict): unavailable, planner, i18n and app-size checks: all ok. And my own runs on two real careers:

- The reader finds the bans in both, and the next match (a friendly, away, in 10 days and in 1).
- The board on a real career in the browser: six injured with the game's words and no exact days; at 320 px in German nothing is wider than the window; another tab and back keeps the view; after Close the save is out of memory, also when closed while it reads.

**Not run:** page-check, a real phone, Safari.

There is one reader for injuries and bans, web/unavailable.js, and both views use it. The board does not look at Membership, only at its own early access, as asked.

## Small points (no answer needed)

- After the early access every player has this view, but the tab opens on Squad, which for a Free player is the invitation of Membership. What is free for that player is behind the second button. Opening on Injuries and bans for whom Squad is shut would show it; the owner may see it otherwise.
- In English the board writes "July 14, 2001" and the squad beside it "14 Jul 2001" (`date` in unavailable/words.ts takes `en`, planner-words.ts `en-GB`).

## What can a player no longer see or do after it?

Nothing. It adds a view, shows no attribute, and says of the next opponent only what the game's own screens say of any club.

## The old code beside the new

It writes nothing.

## Since then: 8d93f055 to e6c60372

**Read:** hub-planner-tab.ts, the CSS of the tabs, i18n.js `apply`, editor.js `tabsHtml`, tabs-check.mjs, the merge of main f2d89afe (one conflict, in i18n-check.mjs).

**Run here:** tabs (20), unavailable (42) and planner (47) checks: all ok. tabs-check once more in the real Chrome 109: all ok, and in the real Firefox 115: C339. editor-check twice, alone: all ok, so the one failure at the author's ("1 left in memory") did not show here; CI is green on this head.

- **Where the Planner opens:** a player with Injuries and bans and without the squad starts with that view, Squad and its invitation beside it. With both locked, Squad first as before. A view that was chosen stays for the file. Nothing is out of reach.
- A tab that is hidden stays hidden: the page's rule for `[hidden]` is `!important`.

## C339: in Firefox 115 to 120 the names of the Online window's tabs stand out of line

- Where: web/index.html, the rule `[role="tab"][data-label]:has(> span)::before, [role="tab"][data-label] > span { ... }`.
- What goes wrong: those Firefox versions do not know `:has()` (`CSS.supports('selector(:has(a))')` is false in 115), and a browser drops a whole rule when it does not know one of its selectors. So the part for `> span` is lost too, and the name stands on the bottom of its tab and not in the middle. When a name takes two lines it stands too high: in Portuguese on a laptop "Partidas" is up against the window's title, on a phone "Criar uma partida" is lower than its neighbours.
- Severity: P3. All names can be read and pressed. Firefox 115 is the oldest we hold to.
- How sure: run, tabs-check in the real Firefox 115 with its font whose bold is wider: Portuguese fails on the laptop and the phone, the other nine languages pass. With this machine's own font, whose bold is no wider, all pass.
- Fix: no `:has()`. Two selectors that every browser knows, for example `[role="tab"][data-label] > span, #online .tabs [role="tab"]::before { grid-area: 1 / 1; align-self: center; }`: only Online's tabs have a span. Run with that added: all ten languages pass in Firefox 115, on both sizes. claude/angular-saving brings the two old browsers into CI; tabs-check could run there too.

### Fix agent answer

Taken, in 9124deba (on e6c60372, nothing else in it): `[role="tab"][data-label] > span, #online .tabs [role="tab"]::before`, no `:has()`. First the test: tabs-check now also opens Portuguese and German, on a laptop and a phone, with every rule that has `:has()` in its selector taken out of the page, as those browsers do. It failed in Portuguese on both (all four of Online's names) and passes with the fix; the 24 visits are ok. I did not run the real Firefox 115; tabs-check can run in it once claude/angular-saving is in.

### Reviewer verdict (24 December 2026): Fixed (9124deba)

Run in the real Firefox 115: the ten languages pass on a laptop and a phone (20 visits); with e6c60372's index.html in its place Portuguese fails on both. In Chromium tabs-check is all ok, the four visits without :has() with it. Nothing else is in the commit.
