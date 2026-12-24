# Review: claude/live-next-texts @ f67fecd4

Date: 24 December 2026 (UTC). One commit on main 26360725: the big version's note in What's new, in ten languages, with its day from the server.

**Verdict: one finding, C512, P3. With the deploy and the days as planned everything is right. It should be answered before the merge, which waits for the owner's yes to the texts anyway.**

**Read:** the change, all of `whatsnew.js`, `early.mjs`, the texts in the nine tables.

**Run:** `panelContent` with the real news and features for nine cases of days (below); `whatsnew-check.mjs`, all ok; the unit tests of What's new and the languages, 27 of 27. In all nine tables the note names the tabs (Careers, Saved games, Squad Hub, Planner, Progress) as the page does. CI: Angular green, the others running.

**Not run:** page-check and christmas-check (the author's and CI's), a phone.

## C512: When the owner moves the day of the Careers alone, the note says a wrong day for everything else

**Where:** `news.js`, `with: 'career-diary'`; `whatsnew.js`, `dated` and `soonOf`.

**What goes wrong:** the day of one feature stands for the whole release: for its date, and for "Everyone gets them on {day}". The admin page can move each feature by itself, and the Careers are the likeliest to be moved, for they have a switch of their own (`CM_DIARY_SYNC`). With a deploy on 5 January and the others open on the 19th:
- **Moved later, to 19 February.** The panel says on 6 January "Updated Feb 5, 2027", a day that has not come, and "Everyone gets them on Feb 19" for all the new features, while "Coming soon" under it says 19 January for the others.
- **And at the next release** (25 January) a player who saw this note gets nothing under "New for you", though the other new features opened to them on 19 January: the panel takes 5 February as the day of the release they saw.
- **Opened at once, on 6 January.** The panel says "Updated Dec 23, 2026", and the line about the day goes, though the other features are still closed.

**Run:** those three, and the plan without a move, where the next release lists the new features under "New for you" as it should.

**Severity:** P3. A wrong date and a list that stays empty; nothing is lost, and "Coming soon" has the right days.

**How sure:** sure. It needs the owner to move that one day.

**Fix:** let the entry name several features of the release, or all, and take the day that most of them have, for the date and for the line. Then one that is moved changes nothing.

## The three questions

- **A deploy before 2 January:** works. Who has not seen the Christmas note yet gets both, the new one first; who has seen it gets the new one alone. Help's What's new then shows the new one only, so the Christmas note is not to be found there any more; "Your 2026 in CM" keeps its own row in Help. For the owner to know: in that week a signed-in player without Membership has all the new features, and the note tells them that Club Legends have them and everyone gets them later. That is true, but it does not say that theirs go on 2 January.
- **A day that is moved:** nobody sees the panel twice, that is right. The rest is C512.
- **More than 90 days after:** as the author says, "Updated Dec 24, 2026" and no line about the day. Harmless.

## Small points (no answer needed)

- On the preview, before main runs it, the day is always 14 days from today (`early.mjs`, `starts: false`), so the note there names another day each morning. Only who may see the preview reads it.
- The id 2026-12-24b must stay the newest until the big version goes out. If the live site gets an entry of its own before that, with a later id, players who saw that one never see this note. The comment in `news.js` says so; worth a line in `docs/live-readiness.md`, At the deploy.

## What can a player no longer see or do after it?

Nothing, but for the Christmas note in Help when the deploy comes before 2 January, as with each new release.
