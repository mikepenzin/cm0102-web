# Moving the remaining screens to Angular: the plan

23 December 2026. A plan, no code. Read from the code at commit 969a984; paths are under `web/` unless they start with
`docs/` or `.github/`. It continues section 9 of the foundation's design
(`docs/superpowers/specs/2026-12-22-angular-foundation-design.md`) and changes its order; section 4 says why.

## The page for the owner

**What it is about.** Saved games > Careers is the first screen in Angular. This plan says which of the other windows
follow, in what order, and how we make sure that nothing a player has gets lost.

**What a player gains.** From a move alone: almost nothing. The window looks and works as before, and its very first
opening gets a little slower (about 0.45 s instead of 0.1 s on a slow computer; after that, no difference you would
notice). The gain is in what comes after: big new screens such as **Progress between saves** and **Squad planner** are
easier to build, and the start of the page gets a little lighter each time old code goes. So the plan moves windows where
new things are coming, and stops to look before it moves the others.

**The order.**

| | What | Size | Risk |
|---|---|---|---|
| 0 | Preparation; a player sees nothing | middle | low |
| 1 | **Season review**, as the trial | small | low |
| 2 | Squad Hub: its data separated from its drawing; a player sees nothing | middle | middle |
| 3 | Squad Hub: Clubs | small | middle |
| 4 | **New: Progress between saves** | middle | low |
| 5 | Squad Hub: Scout, with the shortlist | middle | middle |
| 6 | Squad Hub: Staff | middle | middle |
| 7 | **New: Squad planner** | middle | low |
| 8 | Squad Hub: Players and the player's form | large | high |
| 9 | Squad Hub: Create club, Create player, the home | middle | middle |
| | **Stop. You look at the figures and decide about the rest** | | |
| 10–14 | Saved games' small tabs, Databases, Settings, Online, and last the Saves tab | small to large | low to high |

Squad Hub first was the right idea for the place, and it is where the work goes. Only one small window comes before it:
Season review opens **over** Squad Hub and over Careers, and today one Angular screen closes the other. That has to be
solved first, and Season review is the cheapest place to do it.

**What stays as it is for good.** Everything that must work before the game, without a connection to our server, or when
something is broken: the start, the bar, the error and out-of-memory boxes, Account (sign-in, payments, deletion), Help,
Send to the developer, What's new, the small cards. Also the game itself, touch and keyboard.

**Older browsers.** Angular promises to work from Chrome 119, Firefox 119 and iPhone's iOS 17. Our page works in older
ones today. I tried a sample Angular screen of ours in Chrome 94 to 113, Firefox 115 and the browser engines of Safari 15
and 16: it worked in all of them. So probably nobody loses anything, but Angular does not promise it, and it has not been
tried on a real old iPhone.

**Without a connection.** Windows that moved still open, also for players who have data saving on: the page fetches their files in
the background once a game is running (about 100 kB once, then a few kB a window, beside a game of 467 MB). One small gap stays: a player who loses the
connection on their very first visit, before that is done, gets such a window only when the connection is back.

**What I need you to decide** (section 8 has the reasons):

1. **The order**, with the stop after Squad Hub. I recommend yes.
2. **The list of what stays as it is for good.** I recommend yes.
3. **Older browsers:** a window moves only after it has been shown to work in Chrome 109, Firefox 115 and Safari 15; if it
   does not, you decide with the number of players in front of you. I recommend yes.
4. **The size of the shared Angular part, 100 kB** instead of 95. It already runs so on the preview; the main site waits
   for your word. I recommend yes.

**One thing only you can do:** open Careers on your iPhone with a game running, a few times, and say whether the game
goes on.

---

## 1. What is still in plain code

583 rows of "what a player can see and do" are in four lists beside this file, each row with its place in the code:
[Saved games, Season review, the large data set box](today/saved-games.md) (129),
[Squad Hub](today/squad-hub.md) (190),
[Settings, Account, Help and the rest](today/settings-account-help-and-the-rest.md) (151),
[Online](today/online.md) (113). The files, what each part shares and its checks are at the head of each part there. In short:

| Window | Drawing (kB as sent) | Who meets it | Risk | Checks (`test/…-check`) |
|---|---|---|---|---|
| **Squad Hub** `#editor`, index.html:1439-1469 | editor.js, ownclub.js, scout.js, shortlist.js, gamecolours.js, keyclubs.js (42) | some players; from the bar, Saved games, Databases | high: writes saves and data sets | editor, ownclub, scout, early, focus |
| **Saved games** `#saves`, index.html:1340-1417 | saves.js, setspanel.js, tactics.js, userfiles.js (31) | nearly every player | high: delete, upload, restore, cloud | page, cloud, userfiles, review, notkept, early, editor |
| **Season review** `#review`, index.html:1419-1423 | review.js (7) | some; from Saves, Squad Hub, Careers | low: reads only | review, careers, early |
| **Settings** `#account`, index.html:1490-1552 | settings.js, backgrounds.js, gamecolours.js (14) | every player can, before the game too | middle: game options, statistics' answer | settings, backgrounds, christmas, cloud |
| **Account**, the same dialog | account.js, drawui.js, preview.js (26) | every player can, before the game | highest: sign-in, payments, deletion | cloud, draw, careers-account, early |
| **Online** `#online`, index.html:1327-1339 | onlineui.js, invitenote.js (23) | some; before the game too | high: friends are in a live game | online, phonehost, invitecard |
| **Help**, index.html:1554-1626 | index.html, answers.js, myreports.js (3) | every player can | middle: it holds the engine log | myreports, tour, whatsnew, page |
| **Send to the developer**, index.html:1650-1665 | report.js (5) | after an error too | high: it must work when the rest does not | reportlimit, page, cloud, end |
| **What's new**, index.html:1644-1648 | whatsnew.js, news.js (6) | every returning player, before the start box | middle | whatsnew |
| **Year story**, index.html:1425-1437 | yearcard.js, yearcardart.js (35) | 20 December to 6 January, before the game too | low | christmas, whatsnew |
| **Large data set box**, index.html:1629-1634 | in loader.js:2075-2098 | iPhone and iPad | middle: out of memory | editor |
| **Resume box, friend's card, browser tip**, index.html:1637-1642, 1488-1489 | in onlineui.js | players online; the card and the tip before the game | high | online, invitecard |
| **Monthly draw**, index.html:1288, 1471-1484 | drawui.js (in Account's 26) | once a month | middle | draw, christmas |
| **Bar, start box, error, turn and "NOT saved" boxes, cards, tour, toasts**, index.html:1241-1321 | loader.js, cards.js, notkept.js, move.js, tour.js, ui.js | every player at the start | highest | page, cloud, lowmemory, memory, move, notkept, tour, end |

`kB as sent` is compressed (brotli); gamecolours.js is in two rows. `admin.html` is a page of its own for the admins and not part of this plan.

## 2. What should not move, and why

The rule: **what must work before Angular is there, without it, or when something is broken, stays plain.** A plain window
is there as soon as the page is. An Angular one has to be fetched at its first opening, and that can fail: no connection
before the background copy is made (`keepAppFiles`, loader.js:1565, starts 15 s after a game is there), or a tab that is
older than the server (appscreens.js:13-17).

| Stays | Why |
|---|---|
| The start, engine, canvas, sound; touch.js, layout.js, keyboard.js | no Angular file before the engine runs is a limit of the budget (`web/README.md`, "The budget"), held by `test/app-check.mjs` |
| sw.js, vault.js, disk.js, the cloud syncs; savedit.js, dataset.js, career.js, clubgen.js, scout.js's search, online.js, phonehost.js | logic, not screens; some are the server's too (cloud.mjs:31 imports saves.js) |
| Bar, start box, overlay, the error, out-of-memory, blocked, turn and "NOT saved" boxes; the cards; the tour; toasts | on screen before the game, or when it broke; loader.js:1742 closes every window to ask the last question before saves are lost |
| **Send to the developer** | opens from the error box (loader.js:578) |
| **Help** | holds the engine log and the way to the report; nearly all of it is text |
| **What's new** | shows before the start box, and the start waits for it (whatsnew.js:192, loader.js:3194) |
| **Account**, with the draw's part in it | sign-in, payments, Delete account; used before the game. Drawn again at each change of the cloud (account.js:1100). No gain for the risk |
| **Friend's card, browser tip, Resume box, large data set box** | before the game, or in the moments when the tab is short of memory |
| **Year story** | canvas, before the game, two weeks a year; the server draws with the same file (yearlink.mjs:20) |

Account and Settings are two views of one dialog. They stay in it; Settings alone could move its tabs (step 12).

**The Saves tab is a question mark.** Its Download is the way out for a save that is not stored, and it must open when our
server does not answer. The card for saves that are not kept (`#notkept-card`) has a Download too and stays plain. My advice
is to leave the Saves tab plain unless the figures at the stop say that opening an Angular screen practically never fails.

## 3. The shared pieces, first

**The window stays the page's; Angular fills one tab at a time.** Careers does this already: the dialog, title, Close and
row of tabs are index.html's, the tab's panel has `data-app`, and choosing the tab opens the screen (loader.js:705-712,
`openCareers`). The same for Squad Hub, Settings and Online gives us much for nothing:

- no Angular window frame and no Angular row of main tabs to build; the arrows, the focus and the CSS stay;
- each tab is a screen of its own (`screens.ts`), so its files come by `have` in appscreens.js, which fetches before it
  imports. A part that a screen loads by its own `import()` skips that, and in Safari one that failed stays away until the
  page is loaded again (`web/README.md`, "Angular screens");
- **going back is one tab's revert**, and old and new tabs stand side by side in one window for as long as needed.

| Piece | What there is | What is to be made |
|---|---|---|
| A screen over a screen | one at a time: opening a second **closes the first one's dialog** (appscreens.js:104-110) | a stack: the one below stays while its dialog is open. Without it, Season review from Careers (loader.js:2470) would close Saved games, and from Squad Hub (editor.js:1381) would close it **with unsaved changes** |
| State both sides read | the account and features are there (`page.ts`: `Account`, `access`) | per window one plain module that holds the state and tells of changes: `hub.js` in step 2. Plain and Angular tabs read it, neither owns it. In Angular it becomes signals, as `Account` does |
| Lists with many rows | plain HTML drawn whole: Players 80, or 5000 with a league or club chosen (editor.js:762-763); Scout 100; Staff 60 (editor.js:644) | one table: sort, filter, "n more", cards on a phone. 5000 rows are drawn in parts, or with the CDK's virtual scroll; measured in step 8 |
| Rows of tabs inside a screen | Material's are only in the sample | a small one with the page's CSS and keys: Material's tabs add 46 kB (before compression) to what all screens share |
| Forms | plain fields; `@angular/forms` is only in the sample (37 kB before compression) | plain fields with signals. Angular's Signal Forms are stable since v22; only if step 8 measures better with them |
| Questions | `injectAsk` in Angular, `confirm()` in about 20 places | a moved window keeps `confirm()`; the change to our own box is a separate decision, as the foundation says |
| Buttons, toasts, badge, locked line, texts | the page's CSS, `page.toast`, `early.ts`, `texts.ts` | nothing |
| The keyboard of a phone over a field | `careers/keyboard.ts` | move it to the shared files |
| Closing with unsaved changes | Squad Hub asks on Close, Escape, ← and Back to the game (editor.js:1382-1403) | stays in the plain frame |
| **Back on a phone** | nothing: the page sets no history entries, so Back leaves the page (a running game asks first) | nothing in a move. "Back closes the window" would be a new feature, Club Legends first |

New windows' ids stay as they are: the statistics count clicks by id (`usage.js`), and What's new and the tour point at them
(loader.js:1161, tour.js).

## 4. The order

**Is Squad Hub the right first one?** As the place, yes: both new screens belong there, and it is the largest window. As the
very first step, the code says no:

- `mountEditor` is one function of 1,360 lines (editor.js:74-1436). All tabs share its variables (`model`, `edited`,
  `current`, `pane`) and **one form element, whose handlers each tab replaces** (editor.js:455, 564, 679, 1102). It must be
  taken apart before any tab can move.
- It writes saves. A mistake in our first real move should not cost a career.
- Its head opens Season review, which needs the stack of section 3.

**Why not Settings first**, as the foundation's design had it: Settings works before the game and in every browser
today, its opening would go from about 0.1 s to 0.45 s for every player who has not opened an Angular screen yet, and no new
screen is waiting there.

Each step is one merge (step 8 several), goes to the preview alone, then to everyone, and goes back with one revert. In one
window, a step is live before the next one starts. The old drawing goes in the same merge, so there are never two versions.

| Step | Size, risk | What it is | Checks besides section 7's | What the player gains |
|---|---|---|---|---|
| **0. Preparation** | middle, low | The stack; the size check for tabs (section 6); a failure on an old browser says so (section 5); the files of moved windows also with data saving on (section 6); `screen-dump.mjs`; the counts of section 5; the owner's iPhone test | app, careers | nothing |
| **1. Season review** | small, low | review.js:136-333. `feeText` and `SITE` go to a plain file, because the year story imports them (yearcard.js:16); so does what Saves asks to dim its button | review, careers, early, christmas | nothing; the trial tells us the real cost |
| **2. Squad Hub's state** | middle, middle | `hub.js`: the open file, the changes, Save, the messages. A form handler per tab. Drawing unchanged | editor, scout, ownclub, early | nothing |
| **3. Clubs** | small, middle | list and panel, 17 rows of the list; the tab that depends least on the others | scout (editor-check never opens this tab) | nothing |
| **4. Progress between saves** (new) | middle, low | a tab for an open save (`docs/features/ideas/progress-between-saves/`). Reads only. Makes the shared table | its own; memory with two saves | **who grew, who fell** |
| **5. Scout and shortlist** | middle, middle | the list moves; the player's form beside it stays plain until step 8 | scout, early | nothing |
| **6. Staff** | middle, middle | with the inner tabs the player's form will use too | scout, editor | nothing |
| **7. Squad planner** (new) | middle, low | a tab for an open save (`docs/features/ideas/squad-planner/`). Reads only | its own; phone width | **the squad's shape and its gaps** |
| **8. Players and the form** | large, high | in two merges: the list, then the form with its six tabs, which Scout, Create club and Create player use too | editor, scout, ownclub, early; a save edited before and after must be **the same file, byte for byte** | nothing |
| **9. Create club, Create player, the home** | middle, middle | ownclub.js's drawing; data sets are written | ownclub, editor | nothing |
| **Stop** | | The owner decides about 10 to 14 with: old browsers, failures to open (from the logs of sent reports), opening times, the iPhone, and whether the new screens were really quicker to build | | |
| **10. Tactics, Training, Searches, Printouts** | small, low | four small tables | userfiles, page, cloud | nothing |
| **11. Databases** | middle, middle | setspanel.js; cloud state, the library, early databases | cloud, editor, early, page | nothing |
| **12. Settings' tabs** | middle, middle | Patches and Backgrounds, then Options' game rows. "This page" (Language, Statistics) stays plain: it must work before the game and in every browser, and it is where a player takes back their answer about statistics | settings, backgrounds, scout, christmas | nothing |
| **13. Online** | large, high | First, with no visible change: the timer that runs once a second leaves the window's code (onlineui.js:1058-1079). It also does the hosting's saves, the phone's wake lock, the Resume offer and the toasts, and loader.js:3024 uses it when the page closes: **ending it with the window would break games being hosted.** Then the four tabs, Open games first, Host a game last | online, phonehost, invitecard; a real game between two devices | nothing |
| **14. The Saves tab** | large, high | only if the stop says so (section 2). First the drawing and the logic of saves.js are split: the server imports it | page, cloud, notkept, userfiles, review, careers, editor | nothing |

The new screens (4 and 7) can be built beside the moves from step 2 on, by another agent: they add a tab and change none.
Each has its key in `features.js` and goes to Club Legends first, and gets a design of its own before it is built. They are
tabs in Squad Hub: one area, one window.

## 5. Older browsers

**What Angular 22 promises:** browsers "widely available" on 7 May 2026, which its build resolves to **Chrome and Edge 119,
Firefox 119, Safari and iOS 17.0** and later (angular.dev, "Browser support"; the build's `supported-browsers.js`). A
`.browserslistrc` can name older ones; the build then warns that they are not supported. A new major version comes each year and moves the line up;
22 gets fixes until June 2028.

**What the page needs today:** nobody wrote it down. From the code: `<dialog>` (Chrome 37, Firefox 98, Safari 15.4), and the
engine's build, whose defaults are Chrome 93, Firefox 92 and Safari 15.4 (Emscripten's documentation, no version set in our
build). So about Chrome 93, Firefox 98, Safari 15.4.

**What I tried** (23 December 2026): the foundation's sample screen, built as for the site (list, menu, question, tabs, form, close),
and the page's modules beside it:

| Browser | Sample screen | The page's window modules load |
|---|---|---|
| Chrome 94, 100, 109, 113 | works, no errors | yes |
| Firefox 115 | works, no errors | yes |
| Safari's engine, Linux builds that report 15.0 and 16.0 (Playwright's 1641, 1724 and 1767) | works, no errors | yes |

**Not tried:** the look, the Careers screen itself, a whole page with the engine, and any real iPhone with iOS 15 or 16. In
Safari 15 a menu's highlight may be missing (`color-mix`, which the page itself uses too).

**What a player with an older browser would lose:** as far as tried, nothing. If one day a screen does not come, they would lose
that window, not the game. For Careers that is a new screen; **for a window that moves it is something they have today, so it
is the owner's decision.** Today such a player would read "This page could not be loaded. Try again", because only a
`SyntaxError` gives "This screen needs a newer browser" (appscreens.js:14). Step 0 puts that right.

**The proposal:** a floor that we test, not one we hope for: Chrome 109 (the last for Windows 7 and 8) and Firefox 115 (the last for
old Windows and macOS) in CI with each real screen; Safari 15's engine by hand at each step and each Angular update.

**How many players are there?** The statistics can say, for those who allowed them:

- Kept per person: the **last** browser with its main version and the system, such as "Safari 16 · iPhone" (`browserOf`,
  stats.mjs:197-208, stored at :354), the engine, and the last visit. People not seen for 400 days go (:27).
- There is no summary by version. The search over People on the admin page matches the browser (admin.html:874), and
  so does the admin tool `people` (admin-tools.mjs:165). Reports keep the browser too, also from players without statistics.

**For the orchestrator to look up** (numbers only, no names): of the people seen in the last 30 days, how many in all, and how many
with Chrome or Edge below 119, below 109; Firefox below 119, below 115; Safari below 17, 16 and 15, split into iPhone, iPad and Mac.

**What the figures cannot show:** players who did not allow statistics; Chrome on an iPhone, which gives Chrome's version and not
iOS's, although iOS is what counts; "other" (apps' built-in browsers). Count "Chrome · iPhone" and "other" as unknown, not as new.

## 6. Size, time, memory, and without a connection

**Today** (measured on this commit; brotli, as the site sends):

| | kB | Limit |
|---|---|---|
| First opening of Careers, the only screen on the site | 97 | 125 |
| What screens share, in the build with the two sample screens | 97.3 | 100 |
| Careers' own files there | 13.7 | 25 |
| The page before the game, for comparison: index.html and 86 modules | 514 | |

**Two things follow, and step 0 deals with them.**

1. *The shared part is nearly full.* It has 2.7 kB left. No new Material part and no `@angular/forms` in a second screen
   without taking something out.
2. *A tab per screen fits, a window per screen does not.* 125 minus 97 leaves about 28 kB for a first opening; Squad Hub's drawing
   alone is 30 kB today even when minified. And what several tabs of one window share (the player's form) counts as "shared by all"
   in `test/app-size.mjs` (`sizesOf`), though only Squad Hub fetches it. The check should count it with that window. The
   limits stay: 125, 100, and 25 plus what was replaced.

| Step | Plain code that goes (kB as sent) | First opening if it is the player's first Angular screen (kB, estimate) | Every later one |
|---|---|---|---|
| 1 Season review | 7 | about 105 | 8 |
| 3 Clubs, 5 Scout, 6 Staff | part of Squad Hub's 42 | about 102 to 107 each | 5 to 10 each |
| 4 Progress, 7 Planner | none, they are new | about 105 to 110 | 8 to 13 |
| 8 Players and the form | the largest part of the 42 | about 115; over 125 means the form comes with the first player opened | 18 |
| 9 Create club and player | the rest | about 107 | 10 |
| 10, 11 Saved games' tabs | about 12 of 31 | about 100 to 105 | 3 to 8 |
| 12 Settings | about 14 | about 105 | 8 |
| 13 Online | up to 23 | about 105 each tab | 5 to 10 |

The estimates take Careers as the measure and are checked by `app-size.mjs` in CI at each step.

**Time.** The foundation measured, with the processor slowed four times: first opening 447 ms (the plain Settings: 80 to 103), again
106 ms, on slow mobile data 1.6 s the first time. The limits stay 600 and 200 ms, and 400 ms for the longest stop of the page; that
last one is at 332 already, so **no step may draw a long list in its first picture.** Each step gives its window's times before and
after in the handoff (`test/app-measure.mjs`).

**The start of the page** may never get slower: no file of `/app/` before the engine (a check in CI). It gets lighter: about 50 kB of 514
after step 9, if the window's code really leaves loader.js's imports. For comparison, the page's modules are sent as
written; minifying them would save about 200 kB, more than all moves together. That is another job, and worth asking for if a
faster start is the aim.

**Memory on an iPhone.** Angular keeps 3 to 4 MB after the first opening, once for all screens, and does not grow (measured in Chromium); the
engine has 896 MB. More screens add their code, some tenths of a MB each. The real weight in Squad Hub is the opened save, as
today. **Progress between saves has two saves open at once, and that is the one step where an iPhone could run out:** it must read one, keep
the few numbers it needs, let it go, and then read the other. Nothing of this is measured on a real iPhone yet, hence the owner's test.

**Without a connection and after an update.** Plain windows are in the page's copy from the first start. The files in `/app/` join it in the
background, 15 s after a game is there (loader.js:1565-1590). After an update only files that changed are fetched, and the page's copy stays at the
older release until they are here (`appFilesTaken`, loader.js:1531). A tab older than the server opens what it kept; for what it did not keep it
says "The site has a newer version…" and offers New version (appscreens.js:15).

*With data saving on nothing is fetched today* (loader.js:1575), and the copy moves on without the files. For Careers, a new screen, that is fair.
For a window that moved it would take away something players have: without a connection it would open only if they had opened it before, and
again after each update that changed it. **So the files of a window that moved are fetched with data saving on too** (the orchestrator, 23 December
2026; review C321): after the game's own files, never before the game has started, and the copy waits for them as it does without data saving. New
screens stay as they are now. It is built in step 0, with a check: data saving on, a game, no connection, and the window opens; the same after an update.

What stays is a **small gap on the very first visit**: from the start of the game until 15 s after a game is there, a window that moved needs the
connection. The Saves tab can't have that gap, since its Download is the way out for a save that is not stored; so it comes last or never.

## 7. How nothing is lost

The four lists in [`today/`](today/) are the check. They take the place of the `docs/web-port/screens/` lists that the foundation's design
asks for. For each step:

1. **Read the window's list again** against main that day, and settle its "Unsure" rows by trying them.
2. **Each row gets the check that proves it.** The lists name the checks per part, not yet per row. A row without one gets a check
   against the **old** window first, on a branch of its own.
3. **`screen-dump.mjs`** (step 0) opens the window signed out, free, Squad Player and Club Legend; early, locked and open; on a laptop and a
   phone; with and without a game; and writes every visible control. Before and after must be the same.
4. The same browser checks pass, changed only to wait for an element. A changed expectation is named in the handoff.
5. `screens.mjs` before and after, English and German, side by side for the owner.
6. Some tests read the source text (`uiarea`, `onewindow`, `reportnames`, `gameoptions`); they are pointed at the new files, not
   removed.
7. The preview for at least a day, then everyone. A row that is gone or different is a finding, or it is under "Needs the owner".

**Seen while reading, and not to be copied by a move.** All were tried in the browser or read in the text since, and are true. The first three are
fixed on the branch `claude/dead-sign-in`; the last is still to do:

- "Sign in" on a locked line does nothing in the Online window and on Squad Hub's Staff and Clubs tabs: no handler
  (early.js:29-31; editor.js:464, 615).
- Two elements have the id `editor-clubs` (index.html:1463 and 1468), so the Club field of a data set's player shows no
  suggestions (editor.js:232, 1072).
- The arrow keys in Squad Hub also count the hidden tabs (editor.js:1320).
- An upload that is refused says "Data sets below"; the tab is called Databases (upload.js:57, 108, 112).

## 8. The end

**What goes away**, step by step: the drawing in review.js, editor.js, ownclub.js, scout.js and shortlist.js; after the stop perhaps
that of setspanel.js, tactics.js, userfiles.js, settings.js, backgrounds.js and onlineui.js; with each its CSS and its panels in index.html.
**What stays**: the frames of the windows, all the logic modules, and everything in section 2. The page then has two ways of
drawing, on purpose: plain for what must always work, Angular for the large screens.

If the owner ends it at the stop, nothing is half done: each window up to there is whole, and new screens still can be Angular.

**What the owner decides:**

| | Question | Recommendation |
|---|---|---|
| 1 | Season review as the trial, then Squad Hub with the two new screens, then a stop to look at the figures? | **Yes.** The gain is in Squad Hub. Steps 10 to 14 bring players nothing by themselves, and they touch saves and live games |
| 2 | Do the parts of section 2 stay plain for good? | **Yes.** They work when nothing else does |
| 3 | Older browsers: may a window move once it works in Chrome 109, Firefox 115 and Safari 15's engine, although Angular promises only the newer ones? | **Yes**, with the counts of section 5 looked up before step 1. A window that fails there waits for the owner, with the number of players |
| 4 | The shared part's limit of 100 kB on the main site? | **Yes.** A player's first opening keeps its limit of 125 |

**Before step 1:** the owner's iPhone test, and the counts from the orchestrator.
