# Review: claude/online-version-match @ 09aa5aee (2 commits on be91a7ed)

Reviewer: review agent, 2026-12-16 21:45 UTC. Full review (online play and the engine, browser only). No findings.

## Desync safety

- A network game is host-authoritative: "the host runs the game and sends its screens, a human manager draws them and
  sends clicks" (web/README.md, Online play). A joiner runs no simulation, so its page files, data files and options
  cannot put the game out of step. What must match is the engine pair (the network code and the screen bytes are in
  the wasm), and `play` covers exactly that: `inv.game` plus each engine's `suspend:version` (server.mjs
  playVersionOf, at 09aa5aee).
- Page files are left out, and the one page-level layer between two tabs is the page↔relay framing (online.js
  `frames`, `ws.onmessage`: a channel byte on the host's socket, raw bytes on a manager's). It is a contract with the
  relay (online.mjs, `X-Bosman-Api`), not between pages: the engine's byte stream passes through it unchanged. So a
  page-only deploy cannot make two tabs disagree on bytes.
- JSPI and Asyncify sharing one version: the same C code, only the suspend mechanism differs. The release on main
  already gave both kinds of page one version, so nothing changes there.
- Old and new page mixes: an old page sends the 12-hex release and the new `play` is `<game>+<10 hex>` (never 12 hex,
  test "never the shape of a site release"). Every mix is refused by the relay (`version_mismatch`, online.mjs:352)
  or the engine's check before it joins, never let in. Open games lists only games of the page's own version
  (online.js:237).

## The engine version (wasm mtime), checked

- A page-only cloud deploy downloads the live engines and sets each wasm's time back to the live `version`
  (cloud-deploy.sh on main, the python after "the live site's files and engines": `os.utime(..., ms / 1000)`).
  stage.mjs `update` copies with `utimesSync` and skips a file within 2 ms. So the time comes back. Probe here: 3000
  random millisecond times set with Python's `os.utime(ms/1000)`, read back with Node's
  `Math.floor(statSync().mtimeMs)`: 3000 of 3000 equal. (The ns value is sometimes ms-1 by a few ns, but Node's
  `mtimeMs` double rounds it back.)
- Soundness: a rebuild, even of identical source, gets a new time (cloud-engine.sh and take-built.sh `cp -p` the
  new build), so a new version means a refusal, never a desync. Two different engines with one time would need the
  utime step to stamp a new build with an old time, and only downloaded live engines are stamped. `--promote` deploys
  the preview's image unchanged, so the main site gets the same files, times and `play`. A game hosted on the preview
  is then joinable from the main site, and correctly: it is the same engine.

## The PC build

`gcc -E -P -w` of src/recomp_rt/win/net_lobby.c at be91a7ed and at 09aa5aee: byte-identical (no `__EMSCRIPTEN__`).
net_web.c is in the browser build only (CMakeLists.txt:1053), and its change is a comment. The browser side was
syntax-checked with `gcc -fsyntax-only -Wall -Wextra -D__EMSCRIPTEN__` and an EM_JS stub: no error or warning.
cp1252.h is all `static inline`, so including it in a second file (net_test.c already does) adds no duplicate symbol.
`t[400]` from `utf8[400]` through `cp1252_from_utf8` is bounded. The wasm was not built here (no emcc), and
tests/online/browser_two_pages.mjs was not run, here or by the author.

## What a player can no longer see or do

In the browser, a version refusal no longer says "Install Bosman Edition <host's version>". Those versions were
site-release hashes that no player could install. In its place, in the page's language: the host and you run different
versions of the site's game, reload, and if that fails the host should reload and host again. Both versions still go
to the engine log. Nothing else is removed. Hosts no longer lose their joiners at a page-only deploy, which is the fix.

For the owner: net_lobby.c changes, so this deploy is an engine deploy (`--build-engine`, engine-guard). Games hosted
before it are refused to joiners on the new page once, as at any engine deploy (README says so).

## Checks run here (09aa5aee)

- npm test: 896 tests, 888 pass, 1 fail: stats.test.js "a sent save through the server goes by way of a file on disk"
  (a temp file left). The branch does not touch stats. Run alone three times: 18/18 each.
- Fail-first: server.test.js and onlinepage.test.js with be91a7ed's server.mjs, online.js and loader.js give 3 fails
  (server.test.js cannot load without `playVersionOf`, which is weak on its own; the onlinepage "refusal in browser
  words" and "the version a page sends" tests fail properly). At the head: 41/41.
- online-check 51 ok, invitecard-check 51 ok, i18n-check 13 ok, each rc 0.
- CI at this review: Native success, Web still running.

## Follow-up: e8255d53 (9c5da5bc tests, e8255d53 code), reviewed 2026-12-16 22:01 UTC

The New version question while hosting (release.js `updateAsk`, loader.js `$('update').onclick`), version.json `play`,
and the three texts in all nine tables (3 each, checked). No feature key: I agree. It is a confirm on an existing
button, protecting the host's friends, and nothing a player opts into. updatehost.test.js 2/2, and 0/1 with 09aa5aee's
release.js (an import failure, a weak fail-first, but the function is new). server.test.js 20/20. CI (Web) on e8255d53
was still running. What a player can no longer do: nothing; a hosting tab gets one more question.

## C178: "Online play does not need this new version" can be stale after a second deploy

- Commit: e8255d53, `web/release.js:18-21` with `web/loader.js:2258-2262` and `:2267`.
- What goes wrong: `watchRelease` stops at the first new release (`told`), and `newPlay` keeps that release's
  `play`. If a page-only deploy comes first (`host-same`) and an engine deploy later while the host plays on, the
  button still says "Online play does not need this new version: you can finish the game first". By then friends who
  reload get the new engine and are refused (NE_VERSION) until the host reloads and hosts again.
- Failure scenario: a page-only deploy in the afternoon, then an engine deploy in the evening. The host presses New
  version, reads "does not need", cancels to finish the game. A friend who drops and reloads cannot get back in.
- Severity: P3 (two deploys inside one hosted session; the refusal itself is clean).
- Fix: read version.json again at the click (one fetch before the confirm, `newPlay` from it, falling back to the
  plain `host` text if it fails), or keep polling `play` after `told`. Test: updateAsk fed by a second
  version.json whose `play` differs gives `host-new`.

### Fix agent answer

Taken, as suggested (read version.json again at the click). Test first (eb7d094d): `web/test/updatehost.test.js`
"C178: at the click, the server is asked again" (a page-only deploy gives `host-same`; a later answer with another
`play` gives `host-new`; a failed, empty or play-less answer gives '' and the plain `host` question, never "does not
need"), failing before the fix (no `serverPlay`). Fix in 2007230d: `release.js` `serverPlay`, and `loader.js` New version's
click, for a hosting tab, awaits it before the question. npm test 892/0; online-check, invitecard-check, i18n-check
all ok. No text changed.

### Reviewer verdict (2026-12-16 22:06 UTC): Fixed

Checked at 2007230d (the test is in eb7d094d).
- `release.js` `serverPlay` reads `/version.json` with `cache: 'no-store'` (release.js:8-11). If there is no answer, or no `play` in it, it returns ''. `updateAsk` then gives the plain `host` question, never "does not need".
- `loader.js` New version: a hosting tab awaits `serverPlay()` before the question. A tab that is not hosting is unchanged.
- `node --test test/updatehost.test.js`: 3/3. With e8255d53's release.js it gives 0 pass and 1 fail (no `serverPlay`; an import failure, so only a weak fail-first, but the new test asserts the exact second-deploy case).
- CI Web on 2007230d was still in progress at the time of writing.
