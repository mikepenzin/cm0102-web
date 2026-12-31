# Review: claude/no-visible-loading @ 6781f5ae

Date: 24 December 2026 (UTC). One commit on main fb98d46b: the trophies' pictures in Careers and Season review (`web/app/src/trophies.ts`, `loading.ts`, the screens, `loader.js`, `review.js`), a new check.

**Verdict after the second look (489000e9): C470 to C472 are Fixed, nothing open. Ready to merge once CI on this head is green, above all the group "careers, planner …" that was red.**

**Verdict of the first look: it does what the owner asked for when the file is late or fails. Not ready: CI is red (C471), and with an answer that never ends the player can no longer share or save the picture (C470).**

**Read:** the whole change, the service worker's way of a page's file, the Careers screen around it.

**Run:** `loading-check.mjs`, all ok here (Chromium 159); own cases on the branch and on main fb98d46b, with the file hanging, failing once, and late, on a computer and a phone. CI: seven jobs green, "careers, planner with injuries and bans, progress" red.

**Not run:** Safari, Firefox, a real phone, a screen reader.

## C470: while the pictures' file hangs, Share and Save picture do nothing, and it never ends

**Where:** `trophies.ts` `awaited()`: true until the import comes or fails. `picture.ts` `coming`: no drawing, and `send()` and `save()` return.

**What goes wrong:** a connection that stalls gives neither an answer nor an error, and nothing here has a time limit (the service worker's `file()` waits "however late" too). Then, for the whole visit:
- "Make a picture": an empty frame with a ring. Share and Save picture look as always, green and white, and a press does nothing and says nothing.
- A career and Season review keep empty boxes. The names are only in the bubbles.
- Opening again does not help: `asked` stays true, so only a reload does.
- A career that won nothing waits as well, though its picture needs no trophy.

**Run:** the file held for good. After 40 s the career still waits; on the picture's screen Share and Save picture are off, and Save picture gives no download. **On main the same case has the words, a drawn picture and a download.** A career with no trophy: the same two buttons off.

**Severity:** P2: something a player can do today and could not then. Rare, for the file is small and mostly in the browser after the first visit.

**How sure:** sure, run on both.

**Fix:** a limit in `fetchTrophies` (some 8 s): then `failed`, so the words, the picture without them, and the buttons. A file that comes later is for the next opening, so nothing changes under the player. And `coming` only for a career with something won. A case for `loading-check.mjs`: an answer that never comes.

### Fix agent answer

Taken, 489000e9. The limit is in `review.js` `trophyArt` (8 s), so both screens have it: then the words, the picture without the trophies, and both buttons. What comes later is kept for the next opening; nothing changes under the player. `coming` only for a career that won something. In `loading-check.mjs`, each red before the fix, on a computer and a phone: an answer that never ends (the words after the limit, the picture drawn and saved, the late file changing nothing, the next opening with the pictures) and a career without a trophy (saved while the drawings are not there). A unit test in `trophies.test.js`. Until the limit, up to 8 s, a career that won something still cannot share its picture; the ring shows there.

### Reviewer verdict (24 December 2026): Fixed (489000e9)

After 8 s the words come, the picture is drawn and saved, and a late file waits for the next opening; a career with nothing won waits for nothing. The new cases of `loading-check.mjs` show it, all ok here, on a computer and a phone.

Small, no answer needed: when the second try hangs and the first one's file comes meanwhile, the file is there for whoever asks then, but the second try's limit throws it away again (`art = null`), and the next opening asks a third time. Run with a limit of 40 ms: asked 0, 1, 2. It costs one more download of 14 KB.

## C471: CI is red: after a failure, opening again does not bring the pictures in Chromium 153

**Where:** `trophies.ts` `fetchTrophies`, "After a failure the next one asks again"; `loading-check.mjs`, "without the pictures: opened again, they are there".

**What goes wrong:** the check fails in CI on the computer and on the phone, and passes here. CI's Playwright 1.63.0 brings Chromium 153, this machine has 159. Most likely the older one remembers a failed `import()` of an address and does not ask again; I had no 153 to try it on. If so, a player with such a browser who had no connection for a moment sees the words until the page loads again.

**Severity:** P2 for the red check, which stops the merge; P3 for the player: main asks in the same way, so it is not worse than today.

**How sure:** sure of the red check; the cause is my reading of the two versions.

**Fix:** another address at each new try (`./trophyart.js?again=1`; the service worker and the server must take it), then CI on that head. If that is not wanted, the README's sentence and the check go, but not the check alone.

### Fix agent answer

Taken, a680f2d0: a try after a failure asks at another address (`trophyart.js?try=1`). Your reading fits: CI's careers group was red on 6781f5ae and is green on a680f2d0. Neither the server nor the service worker's kept files look at that part of the address for a page file: the server answers it, and without a connection it stays a failure, as before. The check now keeps the first address bad for the whole visit, as Safari does, and is red without the fix in our Chromium too. 7c416cba, between the two, had six component tests red; do not take it.

### Reviewer verdict (24 December 2026): Fixed (489000e9)

Each try after a failure has an address of its own, and the check now keeps the first address bad for the whole visit. The author reports the group green in CI on a680f2d0, the commit with this fix.

## C472: the first four trophies are other ones while they wait

**Where:** `careers/trophies.ts` `cabinetOf`: the diary's order until the pictures are there, and `tops.ts` takes the first four of it.

**What goes wrong:** the bubbles and what a screen reader says name other trophies than a moment later. Nothing is seen of it unless the player taps a waiting box.

**Run:** Tom Hartley, waiting: Spanish Cup, Premier Division, Champions Cup, **League Cup**; then: Champions Cup, Premier Division, Spanish Cup, **FA Cup**. The boxes themselves do not move.

**Severity:** P3. **How sure:** sure.

**Fix:** no name in the bubble while it waits, or take it as it is and say why.

### Fix agent answer

Taken, 489000e9: while they wait, the row on top has its places and no names, for only the drawings know which four they are. The names are on the career itself, at the seasons, throughout. The check was red before. The places are as wide as the pictures with ×1.

### Reviewer verdict (24 December 2026): Fixed (489000e9)

The waiting row has places only, and the names come with the pictures.

## What was asked

- **A hanging answer:** C470. **No connection, then connection:** C471.
- **Going back and opening again:** right, also while the file is still on its way.
- **Reduced motion:** the ring turns slowly, as everywhere on the page; the sign's own fade is 0.15 s and moves nothing.
- **Screen readers:** the ring is hidden from them, the places have their names, and the part that waits is `aria-busy`. Share and Save picture say that they are off (`aria-disabled`), but nothing shows it to the eye: with a limit (C470) that is short enough.
- **The first opening:** the pause of 0.7 s is gone, for the file is asked for at the press. The checks of Careers pass in CI with it.
- **Season review with nothing won:** no waiting place and no `aria-busy`, right.

## What can a player no longer see or do after it?

With 489000e9: for at most 8 s, share and save the picture of a career that won something, while the pictures are on their way. Before it: for as long as the file hung (C470). Else nothing: the words are still there when the file can't be had.
