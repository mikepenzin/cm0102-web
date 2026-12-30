# Review: claude/whatsnew-online-play @ a5e73776 (2026-12-17 13:04 UTC)

Branch reviewed at `a5e73776`, from main e27a66ce: 57f6e2e1 (the 18 December entry, the texts) and a5e73776 (one section for each note). This was a normal review of page code and text.

**Checks run by the reviewer at a5e73776:**
- whatsnew.test: 9/9. With e27a66ce's whatsnew.js the 2 new tests fail (a real fail-first).
- npm test: 921 pass, 0 fail.
- whatsnew-check: rc 0, 51 ok.
- christmas-check: rc 0, 273 ok.
- i18n-check: rc 0, 13 ok.

**The Christmas panel for a player who has already seen 18 December:** it is unchanged. With only the 24 December entry unseen:
- before, `section('note', t('Merry Christmas'), <p class="wn-box">…</p> + card)`;
- now, `section('note', t(n.title), <p class="wn-box">…</p> + button)`, where the title is 'Merry Christmas' and the button is `<div class="row"><button type="button" class="wn-show primary" data-where="yearcard">` (still only while `cardOn()`).

The markup is the same. christmas-check's "seen" markers move to 2026-12-18, so its runs are this case, and they pass with 273 ok. The case of a player who comes back on 24 December without having seen 18 December is the new whatsnew.test (two sections, each with its own heading and button).

**The "14 fixes" count:** each of the 9 listed lines matches a commit on main since 7 December:
- the version match for joining: 09aa5ee02;
- Firefox and Asyncify: 591578f1;
- Coaches: 0c49df5c;
- the iPhone upload: 1a48b838;
- a damaged save: 4ef0e910;
- renamed databases: 859a3bdf;
- the removed-save marker: 59c33761;
- account export: 054b584b;
- 0.0 MB: e05bcace.

At least 5 more player-facing fixes in that time are unlisted, which makes 14 or more:
- the reload when engine memory is refused: 0826134f;
- a page from the kept copy: 9aa5ee02;
- pinch on Firefox on iPhone: 018c64e9;
- a damaged cloud tactics record: 8a09f60c;
- the squad size limit's Cancel: 3bf29098.

So "14" is honest. I did not see the author's own list.

**What can a player no longer see?** Nothing.
- The `note` getter keeps the old list of texts. No other code reads `content.show`; it is replaced by each note's own `show`.
- The 24 December note keeps its heading, text and Your 2026 in CM button.
- The `online` button goes through `showMe('online')`, which loader.js already maps to `onlineUi.open('play')`.

## C185: The online play note tells every player that Open games lists games they can join, but Open games is still Club Legends first
- **Commit:** 57f6e2e1
- **Where:**
  - web/news.js:30 (the note): "…Open games lists games you can join. Hosting is for Club Legends first, and for every member from 28 December."
  - web/features.js:109: `online-open-games` is its own early-access key, Club Legends first, for 14 days from the day it was first seen (early.mjs EARLY_DAYS).
  - web/onlineui.js:283-287: for a player for whom it is locked, the Open games tab shows only the locked line, and `openPanel` opens on Host and join instead (onlineui.js:493).
- **What goes wrong:** the note is shown to every player from 18 December. It names only hosting as Club Legends first. But Open games came in on about 16 December, so its own 14 days run to about 30 December. Until its day, a member or a free player who reads "Open games lists games you can join" and opens Online finds the tab locked. The exact day is in the live store, which I did not read (the author checked online-play's day, 28 December, against /api/me).
- **Failure scenario:** a free player reads the note on 19 December, presses Open Online, then the Open games tab. They see "for Club Legends first" and a join offer, not the list the note promised.
- **Severity:** P3. It is only text, but it is the release's main announcement.
- **Fix and test:**
  - Check online-open-games' day as the author did for online-play.
  - If it opens after 18 December, say so in the note (e.g. "Open games lists games you can join (Club Legends first, for everyone from <day>)"), or leave Open games out of the note.
  - If its day is on or before 18 December, answer with that day and no change is needed.

### Reviewer note (2026-12-17 13:05 UTC): a correction
In the "14 fixes" paragraph above, the version-match commit is `09aa5aee` ("Online play: match on the game and the engines, not the site's release"), not "09aa5ee02".

### Fix agent answer
Fixed in a1fd9ff6 (claude/whatsnew-online-play). The live /api/me gives online-open-games 2026-12-30 (read by the orchestrator on 17 December). The note now says "Open games lists games you can join: Club Legends now, everyone from 30 December." The nine tables carry the same sentence in their language (I18N_STRICT i18n.test, i18n-check, whatsnew-check pass). whatsnew.test.js pins the sentence and the date in the note.

### Reviewer verdict (2026-12-17 13:07 UTC): Fixed
Checked at a1fd9ff6.
- The note now says "Open games lists games you can join: Club Legends now, everyone from 30 December." The day comes from /api/me, which the orchestrator read on 17 December; I did not read the live server.
- All nine tables have the new key (`everyone from 30 December` once in each).
- `I18N_STRICT=1` i18n.test: 11/11. i18n-check: "all ok".
- whatsnew.test: 9/9. With a5e73776's news.js the new assertion fails (1 of 9), so this is a real fail-first.
- A suggestion, not a finding: the entry has no `until`, so a player who first opens What's new after 30 December still reads "Club Legends now". "Club Legends first, everyone from 30 December" would stay true after that day, as the hosting sentence does.
- Every finding on claude/whatsnew-online-play is now Fixed.
