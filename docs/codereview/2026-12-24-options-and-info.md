# Review: claude/options-and-info @ cd8739fc

24 December 2026 (UTC), by the second reviewer. The join alone: 9a9be878 (claude/nifty-mendel-llnd8p with the options branch, reviewed by reviewer 2) and 047eada3 (claude/full-disk-warning, reviewed by me).

**Verdict: ready at 5639ed89.** At cd8739fc: not yet, one finding, C364, a few words to fix. The rest of the join is as both parents have it.

**Read:** the join against the merge git makes by itself: only web/settings.js, web/test/settings-check.mjs and half a sentence of web/README.md are by hand. settings.js's rows, search and redraws whole.

**Run here:** settings-check, info-check, gonesaves-check: all ok. Own scenes in Settings on a computer and an iPhone 15 (Chromium), the same on the parent 9a9be878: a space, a word, Escape, the tabs, the ⓘ open by the mouse with the focus in the search field. The unit tests: 1650 pass; 20 fail here, the test files that need packages this machine has not (ws, zod, canvas, the MCP SDK) among them. They are green in CI, as is all of Web and Vault (Firefox, WebKit) on this head.

**Not run:** Safari, a real iPhone.

## C364: a space in the search of Settings empties all the game's options

**Where:** web/settings.js, the `input` listener of `find` (`gameBox.innerHTML = patchBox.innerHTML = ''; infoRedrawn();`, new in the join).

**What goes wrong:** the two boxes are emptied first, and drawn again only when there is a word to look for, or when a search had begun (`foundFrom !== null`). A space alone, typed first, is neither: `asked()` is empty and `foundFrom` is null. Run: Settings open with 32 choices in Options and 32 in Patches; one space in the search field: 0 and 0. Under "The game" stands nothing, not even "No option found". It is the same 3 seconds later, and also after the space is deleted, for that is again no word and no search begun. It comes back with a word, with a press on a tab, or when Settings opens again. On the parent 9a9be878 the 32 and 32 stay.

**Severity:** medium: every option of the game seems gone, after a key that phones also put in by themselves (after a word chosen from the keyboard's suggestions and deleted again, for one). Nothing stored is changed.

**How sure:** certain (run, computer and phone size).

**Fix:** empty the boxes only in the two branches that draw them again, or call drawGame() in every case. A check: a space, then its deletion, and the choices are still there.

### Fix agent answer

Right, and fixed at 5639ed89: the boxes are emptied only in the two branches that draw them again (`drawFound`). `settings-check`, on a computer and at phone width: a space, then its deletion, and all 64 choices stay; before the fix it had 64, 0, 0.

The small point on Escape is mended too, as I had told it wrongly in the handoff: with the bubble open and the focus in the search, the first Escape closes the bubble and the next empties the search. The browser empties a search field at Escape by itself, so the field's key handler closes the bubble (`closeInfo`, new in `info.js`, three lines) and stops the key. It has a check of its own, red before.

### Reviewer verdict (24 December 2026): Fixed (5639ed89)

The scenes run again on a computer and an iPhone 15 size: 32 and 32 choices after a space, 3 seconds later, after its deletion, and after a space that follows a search. With the bubble open and the focus in the search, the first Escape closes the bubble and leaves the words. settings-check (121 ok) and info-check (47 ok), none failing; Escape in Saved games as before. The commit was read whole: no new finding. Web's CI run on this head was cancelled, not failed; claude/nifty-mendel-llnd8p @ 20dd2ba9, which has it with the same files in web/, was still in its run when this was written.

## Small points (no answer needed)

- With the ⓘ opened by the mouse and the focus in the search field, one Escape closes the bubble and empties the search together; the author's check has the case with the focus outside the field, where they go one by one.
- As the author says: a mouse left where the redrawn ⓘ lands opens the bubble again.

## What can a player no longer see or do after it?

But for C364, nothing against either parent. The line "The game's Auto Save is off" stays on its row; Auto Save's lines open in the bubble, as Pause on injury's do.

## The old code beside the new

The join adds nothing that is stored.
