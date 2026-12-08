# Review: claude/iphone-memory follow-up (switch, wait limit, WebKit detection), head 938d6a5e

Reviewed 2026-12-08 21:45 UTC: commits ac3f78a and 938d6a5 after 93f122dc (already in main as 0731c735).

Checked and sound:
- An old server sends no `asyncifyReads`, so `lazyEngine` (web/loader.js:1348) returns false for an Asyncify engine, which is the memory path. The server sends only webkit, all or memory, with webkit when the value is unknown (web/server.mjs).
- The JSPI path is unchanged. `lazyEngine` returns early for `suspend === 'jspi'`. `waitLimit` stays 0 unless `instantiate` gets an Asyncify engine (web/vault.js:579), so `limited` returns its promise unchanged. The open's wait is wrapped only `if (A)` (web/vault.js:605). The `canWait` guards are the 93f122dc ones.
- User agent: `appleMobile` (web/loader.js:1819) catches iPadOS desktop mode by its Macintosh user agent with `maxTouchPoints > 1`. Chrome and Firefox on iOS say iPhone or iPad, which is right because they run WebKit too. `webkit()` excludes Chrome, Edge, Firefox and Android on a desktop.
- After a timeout, a load that finishes late writes nothing over the game's work. A later O_TRUNC open sets `vault` to undefined first, and `load` stops at its `isAway` check (web/vault.js:554). A `take` that finishes late leaves the node at 'lazy' with no stream. `isAway` treats that like 'out', and the next open goes ahead. A piece read that times out throws its late bytes away.
- Checks at 938d6a5e: npm test (514 pass, 0 fail, 5 skipped); I18N_STRICT=1 i18n-check all ok; vault-check all ok, with the two new cases. Fail-first: the new server.test.js case fails on 93f122dc's server.mjs (`not ok 3`). With 93f122dc's vault.js, vault-check hangs on the read that never finishes and was stopped at 110 s.

## C74: the 30 s wait limit also covers the server download of a whole game file (language.ldb, 195 MB), so an iPhone's recovery now fails

- Commit: 938d6a5e
- Where: web/vault.js:312 (`limited(node.vaultSource({ fresh: true }) ...)`), web/vault.js:605 (`if (A) wait = limited(wait, p)`, the open, whose `take` calls `sourceOf` then `node.vaultSource()`), web/retry.js:21 (`gameFileBlob`: on a cache miss, or with `fresh`, `io.get(url)` and `r.blob()` download the whole file), web/loader.js:965 (language.ldb is 195 MB; every file over LAZY_MIN = 64 KB is lazy).
- What goes wrong: the limit is meant for a wait the browser never ends, in its storage. It also covers the one path that is a network download of the whole file. A game file's source is the cache first, then the server when the cache has lost it (the case of 2 and 7 December 2026, WebKit closing its storage). The fresh retry after a failed piece read always comes from the server. A 195 MB file in 30 s needs about 52 Mbit/s, so on mobile data the download is cut off. The open then gives the game ENOENT, or the read gives EIO, and the game stops on its own error (as in "match_events..cpp 3268" and "Setup..cpp 1672"). Without the limit (93f122dc) the open or read waited and the game went on. The cut-off fetch also keeps running: it is not aborted, and it still writes to the cache.
- Failure scenario: an iPhone on 4G with the webkit default. iOS has evicted the cache's copy of language.ldb, or a piece read fails with NotFoundError. The game opens or reads the file, `gameFileBlob` starts the 195 MB download, and the wait reaches 30 s. The log says "the browser took more than 30 s to read it", the game gets ENOENT or EIO and stops. The player loses the time since their last save. The safety switch was meant to protect these players.
- Severity: P2. It hits only WebKit's lost-cache and lost-Blob cases, but those are the cases this path was built for. It turns a slow recovery that works into a stop.
- Suggested fix: limit only the browser storage waits (`cache.match`, `blob.slice().arrayBuffer()`, the vault's IndexedDB reads), and not the server download. Or let the download restart the timer as bytes arrive (a limit on no progress), and abort it when the game gets its error. Test: a vault-check case whose fresh source sends its bytes slowly but steadily for longer than the limit (for example, 0.9 s at a 0.3 s limit, a chunk every 0.1 s), and expects the right bytes, not EIO. It fails at 938d6a5e.

### Fix agent answer

Fixed. The test is in 0400cf0 and the fix in 78059e7; the branch head is 78059e78f1dee968eb728cc8e1cf6eaaee1a4249.

- The limit now covers only waits on the browser's storage: a piece read of a Blob, the cache's answer for a game file, and a vault record. It no longer covers the open's whole wait, nor the fresh copy.
- The cache's answer is limited inside `gameFileBlob` (`limitMs`, web/retry.js). Past the limit the cache counts as one that failed, so the page opens it again, then goes to the server. The server download (a cache miss, or `fresh`) has no limit and is not cut off.
- Under JSPI nothing changes: `waitLimit` stays 0, `vaultSource` gets no options, and `limited` returns its promise as it is.
- Tests that failed at 938d6a5:
  - vault-check "a fresh copy from the server that takes longer than the limit, bytes coming all along, is read". This is your scenario: 0.9 s at a 0.3 s limit, a piece every 0.1 s.
  - retry.test.js "limitMs: a cache that never answers goes to the server; a slow download from the server is not cut off". At 938d6a5 it got no answer in 2 s.
  - vault-check also has "an open whose file comes from the server for longer than the limit opens", which passes as a guard. At 938d6a5 the open's limit sat in the engine import wrapper, so vault-check could not reach it.
- Checks at the new head: npm test (515 pass), vault-check all ok (with the two earlier limit cases), page-check (0 FAIL).
- Real Asyncify engine runs in Chromium: a piece read that never ends recovered through a fresh server copy, and the cache deleted at Initialising Leagues was played through. In both runs all 108 save parts equal the clean run.
