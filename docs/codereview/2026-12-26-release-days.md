# Review: claude/release-days @ 966ca5f6, then 077c9b8f, then 49fe1221, then b68c87f1

26 December 2026 (UTC), by the second reviewer. The day the big version goes to the main site: nothing of the 31 features that wait reaches a player. On main 9df26e4e, against the live 2cc642fa.
The question was the claim itself, not only the diff. (The two-step release has its own review: `2026-12-24-release-days.md`.)

**Verdict after the third look (b68c87f1): ready to merge once CI on that head is green.** C385, C386 and C387 are Fixed; nothing is open. What follows is the first look, then the others.

First look: **not ready yet. Two findings, both small to fix.** With the new page and the new server together the claim holds, everywhere I looked. It breaks when the new page gets its first answer
from the live version's server (C385): during the deploy, and after a way back. The way back steps work, but after a second deploy they lead to the wrong version (C386).

**The newer head 077c9b8f (the same evening): the same verdict.** It adds a test and changes the document, no code of the site, so C385 and C386 stand as written. The new test (time alone releases nothing, over half a year) passes here with the
rest of `early.test.js` (40), and agrees with my own run below. The privacy page is unchanged since 51643436, as the document says. **C386 weighs more now:** the document lets the orchestrator go back by itself with `cloud-deploy.sh --back`, without a commit. After a small
fix on that day this would leave the site on the big version, with nobody there to notice. The commit belongs in that line, in the one for the owner, in the table "At once" and in "If you go back" too.

**Read:** the diff; `early.mjs`, `early.js`, `features.js`, `careers.mjs`, `diarystore.js`, `shares.mjs`, `sw.js`, `gameoptions.js`, the locks in `settings.js` and `options.c`; the routes of
`server.mjs`; `cloud-deploy.sh --back`, `way-back.sh`; `docs/live-readiness.md`. The live version's `early.mjs`, `cloud.mjs`, `settings.js`.

**Run here:**

| What | Result |
|---|---|
| The live `early.mjs` and this one over the same store: 40 stores, 45 moments over 40 days, four levels, the 41 live features | 295,200 answers compared, none different; none of the 31 shown |
| First run: no plan; no file at all; a plan ahead; a plan that has passed; planned and then cleared; days that an older preview left in `features.json`, cleared and not cleared | as the document says, each time. Cleared: 31 hidden, also at the next read |
| The store silent at the start, then for 60 days; two servers over four months with 30% of the reads failing | none of the 31 shown |
| The page of this branch with `/api/me` of the live version's real server, in Chromium | **29 of 31 shown to a player signed out: C385** |
| This version, then the way back, the page from the browser's kept copy because the server took 7.5 s | **the same 29: C385** |
| The real `cloud-deploy.sh` and `way-back.sh` with stand-ins for flyctl and docker: big version, `--back --dry-run`, a small fix, `--back`, `--back` again, `--back <live>`, the steps by hand | the steps work; **C386** |
| `mainsite-check`; the unit tests of early, adminearly, careers, diarybook | 273 ok; 98 pass |

**Not run:** the real store, the real Fly app and its machines, the real preview, a phone, Safari, the real engine. CI on this head: 11 jobs green, 3 still running when this was written.

## C385: the new page shows everything that waits when its first answer comes from the live version's server

Where: `web/early.js`, `withNoDays` (`toldHidden`).

What goes wrong: the live version's `/api/me` has `early` but no `hidden`. The page takes that as "nothing is hidden", unless the same tab had an answer with `hidden` before. So a page of this version whose
**first** answer comes from 2cc642fa has all 31 features open, for every player, signed out too. Two ways to come there:

1. **The deploy itself**, if the app has two machines (the document's part 6 says it has). Fly replaces them one after the other. In between, the page can come from the new one and `/api/me` from the old one. The same when going back.
2. **After a way back**, for longer. A browser that has kept a copy of the big version shows that copy when the server takes more than 6 s to give the page (`sw.js` `WAIT_MS`). The app stops when nobody
   visits, and a waking machine has taken that long before (the comment there, 17 November). `/api/me` then comes from the old server.

Seen: both, in Chromium, with the two real servers behind one address. Signed out: Careers, Planner, Progress, Add leagues, Install, Your reports, the poll's line and all 19 options; no option locked in the engine.
Of the 31 only the two were not seen that my run did not open (`career-timeline`, `stop-save`). It is not only seen: the browser makes the diary's database, and an option chosen there is kept with the player. It stays in that tab also once
every answer comes from the new server, until something asks `/api/me` again.

Severity: high for this version, for it breaks the one rule the owner gave. No save is harmed. For how many: few during a deploy; after a way back, visitors of a quiet hour.

How sure: certain that it happens (run). That the app has two machines I take from the document.

Fix, tried here: an answer with `early` and without `hidden` always counts as "not told", so what waits stays hidden, but for what this browser's player had:
`if (me?.early && !me.early.hidden) return { ...me, early: { ...me.early, hidden: WAITS, unknown: true } };` and `toldHidden` goes. With it both runs above show none of the 31. Two tests of
`early.test.js` say the opposite today and need changing ("a server that never said it: as it was", and the one of `noday`), and a check's stand-in that answers with `early` and no `hidden` needs `hidden: []`.
A check with the older form of the answer as the first one would keep it.

### Fix agent answer

Taken, as you tried it (`web/early.js` withNoDays). Test first: `early.test.js` (an answer without `hidden` as the first of all: the 31 hidden, each of the 41 in the state the server gives it), and `mainsite-check.mjs` with the
real page, signed out and as a Club Legend: the version before's server answers first, and the kept copy after a way back with a page that takes 7.5 s. Both showed the 31 before the fix and none after.

One case more, the same fault at the next version: a server that knows releases but not yet a feature added after it. Its `hidden` does not name the new key, so the page took it as open. Now what waits and stands nowhere in the
server's answer is hidden too (tests: both servers of this version, main and preview, at every level leave nothing out, so nothing else changes). The preview's server sends `hidden`, so its players keep all.

The stand-ins of the other checks that answered without `hidden` now have `hidden: []`, as the server does. The stand-in site (`demo-site.mjs`) says of the
features a check does not give it that they are open, as its page would now hide them.

### Reviewer verdict (26 December 2026, 49fe1221): **Fixed**

My own two runs again, with the live version's real server (not the stand-in answer of `mainsite-check`): the new page with its first answer from 2cc642fa, and the browser's kept copy after a way back. Signed out, no waiting feature seen, where there were 29. The
41 keep what the server says of them. The addition, for a server that knows releases but not a newer key, is right in what it is for; it has one side effect, C387.

## C386: after a second deploy, the document's `--back` goes back to the big version, not to today's

Where: `docs/live-readiness.md`, part 4, "How to go back".

What goes wrong: `--back` without a commit goes to what ran before the **last** deploy. If a small fix goes live after the big version, which is likely on such a day, the two commands as written bring back the big version without
the fix. Typed again, they say "the main site runs that already … nothing to do". In an emergency that reads as if the way back had been taken.

By hand it is worse: `way-back.sh read` then prints the big version's image, while the line under it names 2cc642fa for the branches. The site would run the big version and the branches would say the old one.

Seen: live, big version, small fix, then the commands: `--back` gave the big version, again gave "nothing to do". `--back <the live commit>` went to the live version, image and both branches. So the script can do it; only the document does not say so.

Severity: medium. No player sees it unless the day goes badly, and then it costs the minutes that matter.

How sure: certain (run with stand-ins).

Fix: name the version in every command of that part: `--back 2cc642fa --dry-run` and `--back 2cc642fa` (the commit straight after `--back`, or the script does not take it), `way-back.sh read 2cc642fa`; with one line: the commit that was live before the big version, and to look it up
on the day, for a small fix may go live before Wednesday. The same for "`--back --dry-run` at once after it".

### Fix agent answer

Taken: every command of `docs/live-readiness.md` (parts 3, 4 and 6) names the commit, `--back 2cc642fa`, `way-back.sh read 2cc642fa`, with how to look it up before the deploy and why never without it.

### Reviewer verdict (26 December 2026, 49fe1221): **Fixed**

Every command of the document names the commit, straight after `--back` as the script takes it, with how to look it up before the deploy; the lines for the owner, "At once" and "If you go back" too.

## C387: a feature open to everyone for more than 90 days disappears for players who do not have what it needs

Where: `web/early.js`, `withNoDays`, `known` (new in b04f7ff2).

What goes wrong: the page now hides a waiting key that the server's answer does not mention. This version's own server leaves one out in one case: the feature has been open to everyone for more than 90 days (`opened` ends there), and a feature it
needs is not open to this player (`since` leaves it out then). The player had it until the 90th day and loses it, with no line that says why; an option goes back to its default in the engine.

Seen: with the real `early.mjs`. `career-timeline` to everyone on 1 February 2027; in June the owner takes `season-review` back to Club Legends alone. A free player: before this change the timeline is there, now it is hidden. For options the same with
`game-options`. 6,000 made-up states of the store, all levels: on the main site this is the only difference that the new rule makes.

Severity: low. It needs the owner to take back one of the features the site has today, and a waiting feature open for 90 days, so not before May 2027. No save is touched.

How sure: certain (run).

Fix: let the server say which keys it knows (for example `knows: [...]` beside `hidden`), and the page hide a waiting key that is not in it, instead of guessing from the other lists.

### Fix agent answer

Fixed now, as you suggest. `/api/me` says `early.knows`, every key its server has, and the page hides a waiting key that is not among them; the guess from the other lists is gone. An answer with `hidden` and without `knows` (a preview's build of
before) hides nothing more than it names. Test first (`early.test.js`): your case, open for 120 days with the needed feature back at Club Legends, stays; and the real answers of main and preview, at every level, with the store there or not, hide nothing more.

### Reviewer verdict (26 December 2026, b68c87f1): **Fixed**

The timeline of my case stays in June 2027, for a free player too. The same 6,000 made-up states again, 868,000 answers for one waiting feature each: the page now hides exactly what the server hides, also on the preview, on a pretend day and with a silent store.

## Small points (no answer needed)

- **For the owner, before Wednesday:** the 15 options without a key (Text size, Rating colours, Star players and the others of part 1) show to everyone on the Settings page from the first minute, with the search. The document says so rightly, and that they are in the game's own box today. Counted
  here: 34 new rows, 19 with a key, 15 without. Whether "no new feature" means these too only the owner can say.
- An account that used the preview keeps its option choices (one store), and the page writes them into `settings.txt` on the main site. They do nothing: the engine puts a locked option at its default before a game starts. A career that was started on the preview with a new rule keeps
  that rule on the main site, as every career keeps its rules.
- A share link of a career made by an admin or on the preview opens on the main site for whoever has it. It shows one picture and its text, no feature.
- Should careers of the diary be in an account (only if `CM_DIARY_SYNC` was ever on), Account and the emails about ended Cloud Saves name "the careers of your diary". That is right: they are the player's own, and their download still works after the new refusal (`/api/careers?file=1` goes another way).
- `mainsite-check` reads the page's English texts. The tour, the delete questions and the error boxes are not in it; I read their texts and none names a feature that waits.

## What can a player no longer see or do after it?

Nothing. The diary's store is opened later than before, and `/api/careers` refuses a player while the diary waits, with 403 where it said 404 or 403 before.

## The old code beside the new

- The live server reads only `early/features.json`. The first run leaves the days of the 41 as they are and adds none of the 31.
- The preview and the main site have different addresses, so no page, copy or note of a browser goes from one to the other. The live page with the new engine: a file of another version is refused (`retry.js`).
- The other way round, the new page with the live server, is C385.

## Second look, @ 49fe1221

Read: the difference from 077c9b8f: `early.js`, the tests, `demo-site.mjs`, `mainsite-check`, the document, the README. No other code of the site changed.

Run here: my two runs of C385 with both real servers; the answers of the real `early.mjs` for 6,000 made-up states of the store (main and preview, every level, an admin, a pretend day, a store that does not answer, no record yet), the page's reading of them before and after
the change; 59 unit tests (early, adminearly, careers). Not run here: `mainsite-check` with its new part and the other browser checks; the author's runs and CI have them. CI on this head: 1 job green, 11 running when this was written.

Small points, no answer needed:
- On the preview, a server that started while the store did not answer now hides what waits, also from an admin. Nobody can sign in or play there then, so nothing is lost.
- On a pretend day of the preview the poll is hidden unless it has a day. That is nearer to what the main site will show.

What can a player no longer see or do after it? Nothing until C387's case.

## Third look, @ b68c87f1

One commit: `/api/me` has `early.knows`, and the page asks that alone. Run here: the states above; my two browser runs of C385 with both real servers (no waiting feature seen); 59 unit tests. The two small points of the second look about the preview are gone with it.
`knows` is one more list of the keys' names in `/api/me`, which were readable there before. CI on 49fe1221: 11 jobs green, 1 cancelled by the newer push; on b68c87f1 still running when this was written.
What can a player no longer see or do after it? Nothing.
