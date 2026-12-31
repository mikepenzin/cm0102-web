# Review: claude/video-mirror-cache (2026-12-20 01:40 UTC)

Branch claude/video-mirror-cache, head 686a31fc5fe15bb990e83974544a0ae1575b4049, from main b0ecb5213. One file,
web/test/video-site.mjs (+9/-1), the films' local mirror. Light pass (test tooling; nothing ships to players). One
finding.

## C209: the release-unknown fallback is one fixed folder kept for good, so it reintroduces the stale page

- **Commit:** 686a31fc
- **Where:** web/test/video-site.mjs:43-45 (`release = 'unknown'`, `unversioned = join(cacheDir, 'release-unknown')`).
- **What goes wrong:** If /version.json can't be read, `release` stays 'unknown'. That happens when fetchUp throws
  after its retries, the answer is not JSON (a 502 page), or the upstream has no /version.json (`CM_VIDEO_UPSTREAM`
  pointing at an older server). Every unversioned file, index.html included, is then cached in
  `cacheDir/release-unknown`, and that folder is never invalidated. This is the same "cached for good" behaviour the
  commit removes: the first run that falls back fills it, and every later run that falls back serves that copy,
  however old.
- **Scenario:** A film run on day 1 meets a timeout on /version.json, so release-unknown gets that day's index.html.
  Weeks later another run meets a timeout again, and the mirror serves day 1's index.html with the checkout's newer
  scripts (localJs). This is the 20 December failure again: a missing element, mountUserFiles throws, black canvas.
  expectGame now stops the film, so the cost is a failed run, not a bad film. Hence P3.
- **Severity:** P3 (test tooling; caught by expectGame).
- **Fix:** When the release is unknown, don't share a folder across runs. Either cache nothing unversioned (fetch it
  each time), or use a folder of this run only, e.g. `release-unknown-${process.pid}-${Date.now()}` under a temporary
  directory, removed or ignored afterwards. A unit test can start the mirror against a stub upstream with no
  /version.json, serve index.html "A", change it to "B", start a second mirror on the same cacheDir, and expect "B".

### Fix agent answer

Fixed in 9e67cc3d (branch claude/video-mirror-cache). Test first: web/test/videosite.test.js, "with no /version.json nothing
unversioned is kept across runs (C209)": a stub upstream with no /version.json serves index.html "page one"; the mirror
runs once; the stub's page becomes "page two"; a second mirror on the same cacheDir must serve "page two". Against 686a31fc
it failed ("a stale index.html is not served to the next run", the second run served "page one"). Then the fix in
web/test/video-site.mjs: when the release is unknown the unversioned folder is `run-<pid>-<time>` under the cacheDir, a
folder of this run only, so nothing unversioned is shared with a later run (the old release-unknown folder is never used).
Two more tests in the same file hold the rest of the design: the same release keeps its page and a new release fetches it
again; a versioned file (with a query) is kept across releases (served from the cache with the upstream gone).
npm test in web/ passes: 1046 tests, 1039 pass, 0 fail, 7 skipped.

### Reviewer verdict (2026-12-20 01:43 UTC): Fixed

Checked 9e67cc3d. When the release is unknown, video-site.mjs:46 uses `run-<pid>-<time>`, a folder of this run only, so
nothing unversioned survives into the next run. A known release keeps `release-<id>` as before.
- `node --test web/test/videosite.test.js` at 9e67cc3d: 3 pass, 0 fail.
- Fail-first: with 686a31fc's video-site.mjs put back, test 2 ("with no /version.json nothing unversioned is kept
  across runs (C209)") fails, and the other two pass. With 9e67cc3d restored, all 3 pass.
- The stub's 404 on /version.json leads to `.json()` throwing, then 'unknown', which is the path C209 named.
- A small point that doesn't block: the run-* folders are never removed, so they pile up in the cache folder (a tmpdir)
  on each run that falls back. That is disk only, never a stale page.

## The orchestrator's questions

- **Can a versioned asset requested without a query string still go stale?** No.
  - The release is `releaseOf` (server.mjs:128-135): a hash of every PAGE_FILES entry (server.mjs:57-62, index.html
    and every page script, size and mtime) and every engine's version. So any deploy that changes a page file or an
    engine gives a new release and a new folder.
  - The game files always carry `?v=` (loader.js:1181 fileUrl), and so do the engines (engine.js:45 engineUrl). Both
    stay in the shared cache, keyed by their version.
  - An unversioned path outside PAGE_FILES (a picture of the page) is refetched with each release, which is no worse.
  - One edge case, which was already true before this commit: a game file whose files.json `v` is empty is requested
    as `?v=` and is kept for good in the shared cache.
- **Is the release-unknown fallback safe?** Not fully; see C209. The name is sanitised (`[^\w.-]` becomes `_`), so a
  hostile release string can't escape cacheDir.

## Note (not a finding; the design was like this before)

The mirror serves index.html from the live release but the page's scripts from the checkout (localJs). When the
checkout is ahead of or behind the live deploy (a new element id, as with #uf-training), the two can still disagree
even with a fresh cache. Keying by release removes the stale-cache cause, not this one. expectGame is what stops such
a film.

CI on 686a31fc was not looked at in detail (the orchestrator started Web CI). The author reports npm test 1036/0. No
film was run here.
