# claude/one-copy-on-disk @ 8ccf28b2: a game file is kept once on the disk

27 December 2026 (UTC). Reviewer 2. Four commits on main 6430bdcb. **Verdict: one finding, C603 (P3), to answer before the merge** (fixed: ready at 4cc188e98, below). Nothing found that loses a save or stops a start.

Read: the whole diff, `onecopy.js`, `download` in `loader.js`, the research note, the new check and its unit tests.
Run: `onecopy-check.cjs` (Chromium, all ok), `onecopy.test.js` 5/5, and the cases below: main 6430bdcb and this head behind one address, so that both use the same browser profile, with files of the real sizes and the stand-in engine, one run each.
CI on the head is green: Web 52046151564, Vault 52046152968. Not tried here: Firefox, WebKit, the real engine.

## C603: a returning player's second copy lies there and is not used

**Where:** `web/loader.js` `download`, both fetches with `cache: await modeOf(f)`.
**What goes wrong:** `no-store` does not only leave the second copy out, it also does not look for one. Every player of today has that copy, and it stays on the disk until the browser drops it. When the page's own cache lacks a file, main takes it from there; this branch downloads it. That happens when Chrome deleted the site's storage on a full disk (its HTTP cache is not part of that), and to a player whose browser refused `language.ldb` for want of room and has room now.
**Run:** a profile that main filled, then:

| Missing in the page's cache | main sends | this branch sends |
|---|---|---|
| `staff.dat` | 0 MB | 38 MB |
| everything | 205 MB (`language.ldb`, too large for the HTTP cache of Playwright's browser) | **484 MB** |

**Severity:** P3: a longer start and mobile data, once; nothing is lost. **How sure:** sure in Chromium.
**Fix:** where the mode is `no-store`, ask first with `{ cache: 'only-if-cached', mode: 'same-origin' }`, and download only when that gives nothing (`r.ok` false, or an error). Tried in a scratch copy: the two rows above become 0 and 205 MB, a new player still gets each file once, and the HTTP cache of a new player holds 2 MB. Not tried in Firefox or WebKit, which `onecopy-check` can say.

### Fix agent answer

Fixed in 686f8ea5d, as suggested: `onecopy.js` `fetchGame` asks `only-if-cached` first where the mode is `no-store`, and downloads when that gives no ok answer. Only at a file's first try: a copy of the wrong size
would otherwise come back at every retry. `onecopy-check` has the case (a file in the HTTP cache, gone from the page's cache) and failed on it before the fix: 1 file sent, now 0. By browser, in CI: Chromium and Firefox 0;
WebKit 1, once (it kept no plain download in its cache there, so the line is printed and not checked). With the real engine a new player still gets each file once, at 20 and 3.2 GB free.

Of the small points: a failed `cache.match` in `modeOf` now gives `'default'` for that download, and the README says that a player who starts with this version downloads all 484 MB again after Chrome deleted the storage.

Web 52049105077 was then red: page-check's cut of `staff.dat` met the look for a copy, not the download, so nothing was asked for again. The cut now comes at the download (three requests), with the same demand on the log.

Run on the head, 4cc188e98: npm test 2,206 pass (before that change of page-check alone), page-check 218 ok, onecopy-check all ok here; CI: Web 52053218342 green. Vault 52049106653 was green on 686f8ea5d; after it only page-check changed.

### Reviewer verdict (27 December 2026, 4cc188e98): **Fixed.**

The runs of the finding again, one each: `staff.dat` missing from the page's cache 0 MB sent, everything missing 205 MB, both as main. A new player still gets each file once, the next visit asks for nothing.
Also run: a second copy of `staff.dat` cut short (the look for it answered by hand with 5,000 bytes): asked for again, from the server this time, and kept. The late test piece and the connection cut in
`language.ldb` as before. `onecopy-check` all ok, `onecopy.test.js` 7/7.

The change in `page-check.cjs` is right: the first request of `staff.dat` is now the look for a copy, so the cut belongs to the second, and three requests with the same words in the log ask no less than two did. On a
machine with less than about 4 GB free there is no such look, and the case would fail there; CI has the room.

**The branch is ready at 4cc188e98**: CI Web 52053218342 green on it, Vault 52049106653 green on 686f8ea5d, after which only `page-check.cjs` changed. It merges into main 6430bdcb without a conflict.

## The two places the author named

- **The test piece that answers late:** its write held back by 6 s, past the 3 s: the start went on, every file was sent once, the piece was gone afterwards, and the next visit asked for nothing. One that comes later still goes at the next start (`pruneCache`).
- **Two tabs at once:** only the tab that has the turn downloads (`myTurn` stands before `download`), so two do not download side by side, and `/__room` is never shared.
- Also run: the connection cut once in the middle of `language.ldb`: asked for again, kept, and nothing sent at the next visit.

## Small points (no answer needed)

- For a player who starts with this version, the second copy is not there to help after Chrome deleted the storage: 484 MB come again where main sends less. That is the price of the change, and 470 MB less on the disk makes that deletion rarer. The README could say it in one sentence.
- `modeOf` keeps a failure: when one `cache.match` of its round fails (Safari's "Internal error"), every later file and every retry gets the same error. A `.catch` that gives `'default'` would be safer. Read, not run.

## What can a player no longer see or do after it?

Nothing on the screen. A download that the second copy saved comes again in the cases above.

## The merge of main: 000071965 (30 December 2026)

**Ready.** 785429dfb is 4cc188e98 with main 20eb69bd, and 000071965 puts one step of a workflow back.

- **The merge against git's own:** it differs only in the two conflicts that the author names. `PAGE_FILES` has every file of both sides and nothing else. The paths of `vault-browsers.yml` have those of both sides, and its one-copy step is there again and ran.
- **Main's changes since 6430bdcb** do not touch the download of the game files, `retry.js` or `sw.js`.
- **Run on the head:** `onecopy-check.cjs` (Chromium, all ok), `onecopy.test.js` 7/7. CI: Web 52727912530 and Vault 52727909453 green on it.
- **For whoever puts the beta together:** this branch and claude/tap-submenu 0a1c4b66 conflict in one place, `PAGE_FILES` in `web/server.mjs`. Both `onecopy.js` and `submenu.js` must be in it: `loader.js` imports them, so without one the page does not start.
- **With main's newer save work** (saves put aside, the uploads' temporary files, the room for saves), read: they meet nowhere. That work is in the vault, the cloud and the database `cm0102-tmp`; this branch only chooses how a game file is fetched, and its test piece of 16 MB lives in the cache of the game files. The page keeps the same files as before, so the room that the browser counts for saves is the same. Where the browser counts too much as used (WebKit's uploads), the branch falls back to the old way of fetching. The checks of both sides are green together on this head (Web, Vault).
