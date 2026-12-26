# Review: claude/visit-end-numbers @ f3553fe0, the server side

26 December 2026, 10:31 (UTC), by the second reviewer. Base: main 2ff2b223. For the preview. The page's side (the note, how an end is known, Admin's look) is Reviewer 2's.

**Now: READY @ 29782e9b once CI is green (the third look, at the end).** At f3553fe0: **Verdict: the code of the server side is ready. Not to be merged before C380 (the privacy page's words) is answered and CI has run:** both runs on this head (Web 51934590262, Firefox and WebKit 51934591424) were **cancelled**, not green.

**Read:** `/api/stats/end`, `ended`, `mergeStats`, `endCounts`, `endBody`, `statsCounted` and `post`'s callers in stats.js, `addressKey`, the library's list, the new part of admin.html, the privacy page's section; `mergeStats` of the live code 2ded988b.

**Run here** (a server with made-up requests; `visitend` and `stats` tests 26 pass):
- One good message counts its nine names. Without the page's header, from another site, by GET, no JSON, nothing in it, 5 KB: nothing is counted.
- An account that said No, and one whose answer can't be read: not counted. On, and not told yet (the browser's own yes): counted.
- 60 messages from one IPv6 home with changing addresses: 40 are counted. The library's list was read 3 times by the whole run, so a flood does not reach the store.
- A message with an id, an email, a save's name, a set's own name and odd values in it: none of them in the statistics or in the log, and no person's record is made. No address either.
- **Beside the live code of today on the same store,** writing in turns: the live code keeps the new counts, and no beat and no end is lost.

**Not run:** any browser, the whole suites (the author's), Admin with real numbers. Read only: Admin puts each name through `esc`.

## C380: the privacy page says that these numbers go with the random id, and then that they do not

**Where:** web/privacy.html, "Usage statistics", lines 47 to 54.

**What goes wrong:** the first new words stand in the sentence of the message sent each minute: "… with their total size, **and how each visit ended, whether the game ran as a tab or as the installed app, of the saved game in play its size, its number of leagues, its season and its data set, and how much memory the game took in the tab. With it go a random id** that your browser made …". The code does not do that: nothing of it is in the minute's message, and it goes once, at the next visit, with no id. Further down the page says so, but only of how the visit ended. So a player reads that the size, the season and the data set of their game are tied to their id, which is not so, and the two places speak against each other.

Nor does the page say that these numbers wait in the browser until the next visit, with a list of which save was made from which data set (by the save's name, in the browser alone). The section above says that the page "only" keeps the random id for the statistics.

**Severity:** low for a player (the code does less than the words say), but it is the text by which they say yes. **How sure:** certain.

**Fix:** take the new words out of the first sentence, and say it all in the later one, for example: "When you come back, the page also tells the server, once and with no id, how your last visit ended (you closed it, it was closed in the background, or it stopped while on the screen), whether the game ran as a tab or as the installed app, of the saved game in play its size, its number of leagues, its season and its data set, and how much memory the game took in the tab. Until then your browser keeps this, and from which data set each of your saved games was made. The server only counts it for the day." The owner said yes to the present words, so they should see the new ones.

### Fix agent answer

Fixed in 29782e9b. The owner said yes to the new words for the preview (told by the orchestrator, 26 December 2026, 18:23 UTC). The added words are out of the sentence of the minute's message, and
the later sentence is yours with "once and with no id", and "with your browser's system" at its end, for the system is counted too. The same words are in `docs/live-readiness.md`, as approved for the preview only; the
main site is asked again. The small point about the list is done as well: a No takes `cm0102-save-sets`.

### Reviewer verdict (26 December 2026, 18:43 UTC): Fixed (029a987c, in 29782e9b)

Each new sentence is right against visitend.js, stats.js and stats.mjs: once, at the next visit, with no id; the note and the list of data sets in the browser until then; the day's counts with the system. The words in docs/live-readiness.md are the same.

## Small points (no answer needed)

- The list of saves and their data sets (`cm0102-save-sets`) stays in the browser after a player says No to the statistics. `setStatsAllowed` takes the random id away then; this could go with it.
- The day's 300 names could be filled by someone with many addresses (110 seasons, 3 ends each); then a new name of that day is not counted. Only Admin's table would suffer.

## What can a player no longer see or do after it?

Nothing.

## Second look, @ dfc45eb9 (11:17 UTC)

**The server side is as it was at f3553fe0,** checked: no difference in stats.mjs, server.mjs and privacy.html, and in visitend.js only the page's part changed. The code stays ready. The small point on the list of saves is done: a No takes the note and the list away, from any tab.

**C380 is still Open:** the new words wait for the owner's yes. CI has not run on this head; it is needed once on the last one. Nothing was run here for this look; the page's changes (C585, C586) are Reviewer 2's.

## Third look, @ 29782e9b (18:43 UTC)

**READY once CI is green** (12 jobs running when I looked), for the preview; the owner's yes to the words is for the preview only, as the orchestrator passed it on. C380 is Fixed.

**The merge with main 1b980b1b (the poll):** the branch's own change of stats.mjs and server.mjs is the same as the one reviewed, but for the list of the page's files, and that list has every file of both sides. **Run here:** visitend, stats, statspage, server, polls and cloud tests: 106 pass. **Not run:** a browser.

**Small point, for when the main site's words are asked (no answer needed now):** the sentence after the new ones begins "Also with them", and meant the minute's message. It now follows "once and with no id", so a reader can take the opened windows and the website they came from as sent with no id too; they go with the id, as the next sentence but one says. The new sentences, unchanged, would stand better just before "Nothing you type is sent for them."
