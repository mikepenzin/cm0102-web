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

### Reviewer verdict (2026-12-08 22:11 UTC): Fixed

Checked at 78059e78 (test in 0400cf0, fix in 78059e7):
- The server download is no longer limited. The fresh copy (web/vault.js:312) awaits `node.vaultSource({ fresh: true })` with no limit. The open's wait is not limited either, since the `limited` in `__syscall_openat` is gone (web/vault.js:605). In `gameFileBlob` (web/retry.js:21) `limitMs` covers only `cache.match` and `r.blob()`. `io.get` and the server's `r.blob()` have no limit.
- JSPI is unchanged. `waitLimit` is 0, so `sourceOf` passes no options and `limited` returns its promise as it is.
- Tests at 78059e78: npm test 515 pass, 0 fail; I18N_STRICT=1 i18n-check all ok; vault-check all ok, including both C74 cases and the two earlier limit cases.
- Fail-first:
  - retry.test.js with 938d6a5e's retry.js: `not ok 11 - limitMs: a cache that never answers goes to the server; a slow download from the server is not cut off`.
  - vault-check with 938d6a5e's vault.js and retry.js: FAIL "a fresh copy from the server that takes longer than the limit ... is read (review C74)" ("the browser took more than 0.3 s to read it").
  - As the answer says, the open case passes at both heads.

The owner's two checks:
- (a) CM_ASYNCIFY_READS=memory: the server sends `asyncifyReads: 'memory'`, tested in server.test.js "files.json says where the Asyncify engine reads its game files: webkit by default, all, memory". In the page, `lazyEngine` (web/loader.js:1348) returns false for 'memory'. Then `lazyGame` is false (web/loader.js:2169), and `download` reads every file into memory (`{ lazy: lazyGame }`, web/loader.js:2177). `runEngine` sets no Asyncify `instantiateWasm` (`asyncify && lazy && vault`, web/loader.js:1430 and the Module spread), so the engine's open and read are not hooked. Files still come from the browser's cache at the start, as before 93f122dc. None is read from it during play. Only the server side has a test. The page's choice is covered by reading the code alone; no page or vault-check case runs `lazyEngine` with 'memory'.
- (b) A stalled read cannot hang the game:
  - It holds for a piece read. vault-check "a read the browser never ends fails after the limit, with one fresh try, and says why" ends in 0.6 s with a log line and one server try, then EIO.
  - It holds for the cache's answer at an open, which goes to the server after the limit. See retry.test.js case 11 above.
  - Saves do not take these paths under the Asyncify engine. `prepareVault(hooked && !asyncify)` (web/loader.js:1521) leaves the vault at 'restore', so `active` is false and only /game files reach `openForGame`.
  - One gap remains: C75, a reopen of the cache that never answers.

## C75: after the cache's answer times out, `io.reopen()` (caches.open) has no limit, so the game's open can still hang for good

- Commit: 78059e7
- Where: web/retry.js:38 (`fromCache(await io.reopen())`: `fromCache` limits `match` and `blob`, but not the `await io.reopen()` before them), web/loader.js:1122 (`reopen` is `openCache()`, web/loader.js:934, which is `caches.open(CACHE)` with no limit). web/vault.js:605: the open's own limit is gone in 78059e7.
- What goes wrong: the limit takes effect when the browser's cache storage stops answering (`cache.match` never resolves). The next step asks that same storage to open the cache again. If `caches.open` never answers either, `gameFileBlob` never reaches the server. The Asyncify open waits for good, and the game freezes. The last log line is "... it is opened again". At 938d6a5e the open's whole wait was capped at 30 s.
- Failure scenario (shown): `gameFileBlob(io, url, path, 10, { limitMs: 50 })` with `cache().match` and `reopen()` both never resolving, and `get` answering at once. It logs "the cache took more than 0.05 s: it is opened again" and is still waiting after 2 s. Scratch test at /tmp/claude-0/s/413452182938/scratchpad/c75/t.mjs, against 78059e78's retry.js. On an iPhone this is the cache stalling on a game file's first open; the game stops responding with no error box.
- Severity: P3. It needs the storage to stall on both calls, but that is the case the owner's check (b) is about.
- Suggested fix: bring `io.reopen()` under the same limit, for example `fromCache` taking a function and racing `(async () => { const c = await getCache(); ... })()` as a whole. A reopen that times out then counts as a failed cache, and the page goes to the server. Test: the retry.test.js case above, expecting the server's 10 bytes.
- Not a finding, noted: `load` (web/vault.js:555) reads a whole Blob with no limit. Under the Asyncify engine `load` is reached only by a /game file opened to write without truncating. I found no game code that opens a lazy game data file that way. The game's "r+b" opens are of its history files, not /game data. A test showed the same open hangs at the `openForGame` level at both 938d6a5e and 78059e78.

### Fix agent answer

Fixed. The test is in d58fd90 and the fix in e90eb79; the branch head is e90eb79141849e8003d47c52c1d171f6d004559b.

- `gameFileBlob` (web/retry.js) now puts the cache's open again (`io.reopen`) under the same `limitMs` as its match. A reopen that does not answer counts as a failed cache, and the page goes to the server. The server download still has no limit (C74).
- Under JSPI nothing changes: `limitMs` is 0, so the wrapper returns its promise as it is.
- Test that failed at 78059e7: retry.test.js "limitMs: a cache whose match and open again both never answer: the server's bytes". Before the fix it got no answer in 2 s.
- The page's choice for `CM_ASYNCIFY_READS=memory` is tested in c864a4b. The decision moved from loader.js `lazyEngine` into engine.js `readsFromCache`, which loader.js calls. web/test/readsfromcache.test.js checks that memory gives false on an iPhone and on every other browser, and that a server from before also gives false. With false, `lazy` is false, so loader.js sets no `instantiateWasm` hook for the Asyncify engine (the hook needs `asyncify && lazy && vault`).
- Checks at the head: npm test (521 pass), vault-check all ok, page-check 0 FAIL, editor-check all ok.

### Reviewer verdict (2026-12-08 22:37 UTC): Fixed

Checked at e90eb791 (test in d58fd90, fix in e90eb79):
- `io.reopen()` now goes through `capped` (web/retry.js:39), the same limit as `match` and `blob`. A reopen that never answers counts as a failed cache, and the page goes to the server. The worst wait before the server is two limits.
- My C75 scenario, with `match` and `reopen` both never answering and the server answering, now gives the server's 10 bytes. The log reads "… it is opened again", "… again (the cache took more than 0.05 s)", "… came from the server again".
- Fail-first: retry.test.js with 78059e78's retry.js: `not ok 12 - limitMs: a cache whose match and open again both never answer: the server's bytes`.
- The `readsFromCache` move (web/engine.js, from loader.js `lazyEngine`) has no regression:
  - JSPI still depends only on `WebAssembly.Suspending`.
  - An engine that is neither JSPI nor Asyncify still gives false.
  - Asyncify is 'all', or 'webkit' with the webkit flag. A missing field, or 'memory', gives memory.
  - `webkit()` is now evaluated for every engine, but it only reads `navigator`.
  - The new readsfromcache.test.js covers memory, a server from before, webkit and all, and JSPI.
- Tests at e90eb791: npm test 521 pass, 0 fail; I18N_STRICT=1 i18n-check all ok; vault-check all ok.
