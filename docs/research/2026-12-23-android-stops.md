# More "sudden stops" on Android since 22 December: one player, and closes that were counted as stops

23 December 2026. Sources: the newest 200 reports of the admin errors list (17 December 05:18 to 23 December 04:01 UTC) and the
logs of the 171 sudden stops among them, read only, through the support token. No save was fetched, no state changed. No
player id, email or save name is here: "player A". Scripts were kept out of the repository.

## Summary

1. **The rise is one browser.** Player A (Chrome 159 on Android, 8 GB) sent 56 of the 171 reports. Without it nothing rose.
2. **The deploy of 22 December did not change how stops are counted**, and nothing in it was found that explains them.
3. **The count has a fault of its own, older than this deploy.** A player who closes Chrome itself (on a phone: swipes it
   away) is often reported as a sudden stop. Reproduced, and fixed on `claude/android-stops`.
4. **Not known: how many of player A's 56 are such closes and how many are real crashes.** The reports cannot tell the
   two apart. After the fix they can: what is left are stops on screen.
5. **The saves are there afterwards**, as far as the logs show.

## 1. Who

| | 17 Dec | 18 | 19 | 20 | 21 | 22 | 23 (to 04:01) |
|---|---|---|---|---|---|---|---|
| all sudden stops | 18 | 22 | 29 | 21 | 16 | 46 | 19 |
| player A | 0 | 0 | 0 | 11 | 0 | 31 | 14 |
| the others | 18 | 22 | 29 | 10 | 16 | 15 | 5 |

- Per day without player A: 19.0 before the deploy (22 December 05:33 UTC), 21.4 after; Android alone 11.6 and 9.6.
- By the times, all 45 of player A's stops since the deploy are of visits that follow one another with none between that ended well.
- Earlier days had a player like this too: 17 on 17 and 18 December (Android), 11 on 19 December (Windows).
- Visits: not compared. The support token may not read the statistics (`web/server.mjs`, `statsRoute`); an admin can.

## 2. What the reports say

| | player A | other Android | not Android |
|---|---|---|---|
| reports | 56 | 67 | 48 |
| the visit's length, median | 4 min | 4 min | 14 min |
| last breadcrumb 30 s or less before the next visit | 45 | 25 | 16 |
| last alive 10 min or more before the next visit | 6 | 31 | 14 |
| the page had been hidden at some time in its last 30 lines, and was back | 4 | 12 | 5 |

- Phase: "in game" in 118 of the 123 Android reports, "saving" in 2 (neither of player A).
- Memory of player A: the engine 896 MB (never grew), guest heap 68 to 112 MB, the engine's own heap 60 to 61 of 240 MB (176 once).
  No limit is near. The whole tab is not measured.
- No report says that the page was hidden when it stopped. That proves nothing: section 4.
- Player A loads the same save again in 39 of 55 cases, plays a few minutes and stops, often within seconds of a tap. A crash in
  the match would look like this, and so would a player who closes the game to play a match again.
- 31 of the 67 other Android reports come from a player who came back 10 minutes to hours later, which fits a close as
  well as a crash.
- Chrome's own crash reports match 7 of the 171, all on Windows and none on Android. Whether any come from Android phones at all is
  in the admin statistics.

## 3. The deploy

Live before: cf494dc (mxx51fmo). Live now: acfde39b3 (mxy9722g). `lastvisit.js`, `breadcrumb.js` and `stats.js` are the same in
both. `loader.js` differs only in what follows a save of an online game, `stats.mjs` only in how the admin list is read
again. Player A had the same stops on 20 December, two engines earlier (mxv0lrg0): 11 reports, median visit 4 minutes, as now.
The engine did change (competitions, table screens, online saves). Reports alone cannot exclude that it is worse for this one phone.

## 4. The fault in the count

The page takes its mark off at `pagehide`, and writes `away` into it when it is hidden. Both go to localStorage. Chrome keeps
that in the browser's own process and writes it to disk later (Chromium main, `components/services/storage/dom_storage`):
5 s after a change (`kCommitDefaultDelaySecs`) and at most 60 times an hour (`kMaxCommitsPerHour`,
`StorageAreaImpl::ComputeCommitDelay`). The mark changes every 5 s, so the last change can wait up to about a minute.
When the whole browser is killed in that time, the mark on disk is still the one of a visit on screen.

On Android, Chrome asks for a write at once when its last activity stops (`ChromeActivitySessionTracker`,
`HAS_STOPPED_ACTIVITIES`, then `LocalStorageImpl::Flush`). The page's own "hidden" comes from the same stop, by way of
the page's process, and nothing makes the write wait for it. Chromium says of these writes: "They may not finish (and may
not even start!) before the Android OS kills our process." That the page is late there is an inference from the source: no
Android phone was at hand. It fits the fresh breadcrumbs (5 to 9 s) in most of player A's long visits.

`web/test/lastclose-check.mjs`, Chromium on Linux with an Android phone's emulation and the stand-in engine:

| How the visit ended | before the fix | after |
|---|---|---|
| reload, tab closed | nothing | nothing |
| tab killed on screen (also after it came back) | sudden stop | sudden stop |
| tab killed in the background, frozen or not | log line only | log line only |
| tab killed on screen after the note's database was closed in the background | sudden stop | sudden stop |
| whole browser killed on screen | sudden stop | sudden stop |
| whole browser killed 0.3 s after it went to the background | **sudden stop** | log line only |
| the same, 15 s after | **sudden stop** | log line only |
| whole browser killed 0.3 s after the tab closed | **sudden stop** | nothing |

By hand also, before the fix: frozen while on screen and then killed (log line only), hidden, frozen, back and reloaded (nothing), Chrome's
own Urgent Discard of the hidden tab (nothing), the browser quit in the usual way (nothing).

## 5. The fix

`createLastNote` (`web/lastvisit.js`): "here", "away" or "closed" with the visit's id in IndexedDB, written only at a change and
committed at once. The next visit reads it beside the mark. What a player sees does not change: the start box's "Your phone
closed the game while it was in the background" still comes only where the mark itself says so, and a cloud save that was
coming still stays in the cloud. Admins will see fewer sudden stops, from the same players.

A browser may close the note's database while the page is in the background (review C324). The next word opens it again, and a
mark that was alive after the note is believed over the note, so a stop on screen after that is still reported.

A stop on screen is reported as before. Not covered: a phone that kills Chrome before the page hears that it is hidden.

## 6. The player's saves

In all 11 cases where player A's log shows a finished save and there is a next report, the next visit loaded a larger save. So the
saves were kept. What was played since the last save is lost, as with any close.

## 7. Next

- After the fix is live: count player A and the others again. Stops that stay are on screen, and worth a look at the match.
- An admin can look whether Chrome sends crash reports from Android at all (statistics, "Chrome's crash reports").
