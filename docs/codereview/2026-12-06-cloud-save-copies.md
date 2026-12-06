# Review: claude/cloud-save-copies (no more "(other device)" copies from cut syncs; fingerprints)

Branch `claude/cloud-save-copies` at b7a91e217838b17658999927126a5e2d85f180c3, one commit, diffed against
origin/main. Reviewed 2026-12-06 07:01 UTC at the orchestrator's request.

## What I checked, and what was fine

- **Server (cloud.mjs).**
  - `shaOf` takes only 64 lower-case hex digits and drops anything else. The value is stored as metadata on both
    upload ways: the PUT header `x-save-sha256`, and the signed link's `x-amz-meta-sha256` on the direct way.
  - `s3.copy` keeps the metadata (directive COPY, s3.mjs:175).
  - The value is returned in the list, the 409, direct=get and the GET header.
  - The server never uses the value for a decision: the 409 is still decided by the ETag. A client-sent value can
    therefore only affect the decisions of the same account's pages, never the server's conflict check.
  - A save stored without sha gives `sha: null`, and the page then falls back to size and time (`isCopyOf`).
- **The fingerprint is of the raw bytes.** In `up`, `fingerprint(blob)` gets the same Blob that `gzip(blob)` packs
  (account.js, up), so it is the raw save's, not the gzip's.
- **sha256.js.** I compared it with node:crypto on random data fed in random part sizes, for lengths 0, 1, 55, 56,
  63, 64, 65, 119, 120, 1000 and 99999: all equal. On 690 MB in 1 MB parts it gave the same digest, which also covers
  bit lengths over 2^32. That run took 4.4 s here, node:crypto's share included, in a worker off the game's thread. A
  phone will take several times that.
- **planSync.**
  - A save with state but no etag now goes up instead of counting as removed.
  - `keepBoth` records the cloud's etag for name before the two uploads. A cut sync then sees the cloud unchanged
    and sends the save here, while the "(other device)" copy has no state and goes up as "only here".
  - `keptAs` matches a copy only by fingerprint, or by size and the exact saved time, which `storeSaveStream` sets
    as the file's mtime.
  - I found no plan that drops a version here.
- **Tests:**
  - `npm test`: pass 356, fail 0.
  - `cloud-check.mjs`: all ok.
  - `i18n-check.mjs` with I18N_STRICT=1: all ok.
- **Not a finding, an owner decision:** with `holdBig` false on phones and tablets, a large save goes up at every save
  (about 300 MB packed for a 690 MB save), on mobile data too.

## C17: A save brought down straight from the store is recorded with the list's fingerprint, not the version it got; the wrong value is then uploaded as metadata

- Commit: b7a91e2
- Files:
  - web/account.js:299, `const print = link?.sha ?? (r.headers.get('x-save-sha256') || sha)`.
  - web/direct.js:56, `return { response: r, etag: link.etag, saved: link.saved }`: no `sha`, though the server's
    direct=get now returns one (cloud.mjs:780).
  - Callers that pass the list's or the 409's value as `sha`: account.js:385, `down(..., cloud.get(job.name)?.sha)`,
    and :316, keepBoth's `down(name, other, signal, cloudNow?.sha)`, where cloudNow is `job.cloud` from the list on a
    planned 'both'.
- **What goes wrong.**
  - On the direct way, which is the default, `link.sha` is always undefined. The store's own response carries
    `x-amz-meta-sha256`, not `x-save-sha256`, so the header read gives null.
  - `print` is therefore the `sha` argument: the fingerprint from the list (or the 409) taken when the sync was
    planned. The ETag, the bytes and the save time all come from the version actually fetched (direct=get heads the
    object at that moment).
  - When another device sends a new version between the list and the download, the file here holds version 2 with
    version 1's fingerprint. `remember` puts that in `prints` and `state.saves`.
  - The same happens on the server way when the fetched object has no sha (one sent by an older page): `'' || sha`
    takes the list's value.
- **Failure scenario.** A save can stop syncing to one device:
  1. Device B plans a sync. Career.sav has changed both here and in the cloud. The list gives etag E1 and sha S1
     (version V1), and the cloud's is the newer, so the plan is 'both'.
  2. Before B's keepBoth fetches it (other saves come first, and big ones take minutes), device A sends V2 (E2, S2).
  3. B brings V2 down as "Career (other device).sav". It records sha S1 for V2: `print` = `cloudNow.sha` = S1.
  4. keepBoth's `up(other, 'none')` reads `known = printOf(other, ...)` = S1 and sends V2's bytes with metadata
     sha256 = S1. The store now holds V2 labelled with V1's fingerprint.
  5. Any device that has V1 here with S1 known now sees the cloud's copy as "this very file" (`isCopyOf`:
     `v.sha === c.sha`, ahead of size and time). It settles instead of bringing V2 in.
  6. Because "same fingerprint, never a conflict", the wrong label overrides the size and time check that would
     have caught it. A version stays in the cloud but never reaches that device, and the player goes on with the older
     game there.
- **Severity:** P2. No file is deleted, but the newer version of a save silently never reaches a device. The new
  label stays in the store until that save is sent again.
- **Suggested fix.**
  - downDirect should return `sha: link.sha`.
  - `down` should take the fingerprint only from the response it fetched: `link.sha` on the direct way, or the
    `X-Save-SHA256` header (empty means none). Never the caller's argument, or at most only when the fetched ETag
    equals the ETag the argument came with.
  - Optionally, work out the fingerprint of the bytes actually stored (a worker, as for an upload) instead of trusting
    any label.
- **Suggested test (unit, web/test/cloud.test.js style).**
  1. A fake `fetch` where the list gives Career.sav `{ etag: 'E1', sha: S1 }`, and direct=get gives etag 'E2' and
     sha S2 with other bytes.
  2. After the sync, `state.saves['Career.sav'].sha` (and `prints`) must be S2, or absent, and never S1.
  3. On a planned 'both', the "(other device)" upload must send S2 or no sha.

  It fails first on b7a91e2: S1 is recorded and sent.

### Fix agent answer

Fixed, test first.

- **Test:** web/test/cloudsync.test.js runs a whole sync (`createCloudSync`) against a stand-in of the server and
  the store (its own `fetch`) and of the engine's file system. The list gives E1 with S1. By the time the save is
  fetched, direct=get gives E2 with S2 and other bytes. Two cases:
  - A plain download: `state.saves['New.sav'].sha` must be S2.
  - A planned 'both': the "(other device)" upload must send S2 or no sha, never S1, and its `prints` and state must
    not hold S1.

  On b7a91e2 both failed (S1 recorded, and S1 sent with the copy).
- **Fix:**
  - `downDirect` returns `sha: link.sha ?? null`, the fingerprint of the version the link was made for.
  - `down` takes the fingerprint only from the answer that brought the bytes: `link.sha` on the direct way, or the
    `X-Save-SHA256` header through the server (empty means none). The caller's argument is gone, so a version fetched
    without a fingerprint is recorded without one, and the size and time check applies to it.
  - `keepBoth` records only `theirs.sha`, not the list's `cloudNow.sha`.
- **After:** both tests pass; npm test 358/0; cloud-check all ok.

### Reviewer verdict (2026-12-06 07:10 UTC): Fixed

Evidence:

- I read 4847032 on claude/cloud-save-copies.
  - downDirect now returns `sha: link.sha ?? null` (direct.js:56).
  - `down` takes the fingerprint only from the answer that brought the bytes:
    `link?.response === r ? link.sha ?? null : r.headers.get('x-save-sha256') || null` (account.js:301).
  - The caller's argument is gone from both calls (:318, :387), and keepBoth records only `theirs.sha` (:325).
  - An object stored without a sha now gives none, so the page falls back to size and time.
- **Tests on 4847032:**
  - `npm test`: pass 358, fail 0.
  - `node --test test/cloudsync.test.js`: pass 2.
  - `cloud-check.mjs`: all ok.
- **Failing first:** I put b7a91e2's account.js and direct.js under the new test, and both cases failed:
  - "recorded with the fingerprint of the version it got": expected S2, got the list's.
  - "the (other device) copy goes up with its own fingerprint": it was sent with S1.

  Then I restored the files.
- **What remains, not a finding:** direct=get heads the object and then signs a GET by key, not by version. A version
  sent in the moment between the two would come with the head's fingerprint and ETag. That window already existed for
  the ETag before this branch, and it is milliseconds long, against minutes before the fix.
