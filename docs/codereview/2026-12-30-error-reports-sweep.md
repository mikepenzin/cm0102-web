# Review: claude/error-reports-sweep @ 3e178dc2

30 December 2026, reviewer 2. Two commits on main b84ac7ec.

**Verdict: ready. No findings.** The head after it, 1b2e5b4e with the iPad's start, is at the end: also ready.

**Read:** the whole diff; in the engine's script the two places that ask the canvas for a context (SDL's 2D picture, Emscripten's WebGL); `LoadLibraryA` in `kernel32.c`; the imports of cm0102.exe (Cpuinf32.dll is not among them, it is only a name for LoadLibrary); every other use of the canvas in the page.

**Run, with the real engine** (the live site's files of this morning, JSPI, Chromium, a phone held sideways) and this branch's page:

| Case | What came |
|---|---|
| WebGL given and lost at once (`webgl` yes, then `2d` null) | the game draws on the second canvas, in the right colours (looked at) |
| The same, played by touch: 111 taps at random | they reach the game; the submenu opened after all 74 taps on an item with one |
| The same, the picture zoomed 1.7 times by a pinch: 81 taps | the two canvases have the same box, all 68 submenus opened |
| The phone turned upright and back | both canvases have the same box and the same pixels each time, the picture is there |
| HTTP 403 on Cpuinf32.dll and on every .exe but cm0102.exe | the game starts and plays, a line in the log for each |
| A normal browser | no second canvas |

So touch on the second canvas, which the author had checked by its style only, works in play.

`drawing.test.js` and `retry.test.js`: 16 pass. CI: Web 52828441603 and Vault 52828444013 green on this head.

**Not run:** a real iPhone or Safari, the Asyncify engine with the second canvas, WebGL lost in the middle of a game (this branch does not speak of it), typing by hand on the second canvas.

## Small points (no answer needed)

- "HTTP 403, which this server never sends for a game file" holds for the live site. The preview sends it to someone who may not play there (`server.mjs`, the preview's gate). They are stopped at the list of files before that, so the antivirus sentence could come only if the right to play ends in the middle of a download.

## What can a player no longer see or do after it?

Nothing. The longer message says all that the old one said. A player whose network refuses Cpuinf32.dll can start now.

# The iPad's start: 3e178dc2..1b2e5b4e

30 December 2026, reviewer 2.

**Verdict: ready. No findings.** That it ends the iPad's stops is likely, not shown: the author's document says so too.

**Read:** the whole difference; `gameFileBlob` to its end; the vault's reads of a game file; `onecopy.js` with a file that is listed and not given (it is then fetched in the usual mode); who else asks the cache for all files (nobody). What is written to the cache is as before, so the live site's present page beside it reads the same store.

**Run, with the real engine and game files** (Chromium, a profile on the disk, JSPI and Asyncify, and the Asyncify engine with its hook taken out, which is `bringIn`):

| Stored files | Each of the three |
|---|---|
| all whole | starts, nothing asked of the server; the page itself matches only the small files, at the start |
| `language.ldb` cut to 500 bytes | one download, starts; the next start asks for nothing |
| `language.ldb` listed, not given | one download, starts |
| the same, and the server not reachable | a box in plain words: "The game file Data/language.ldb could not be read from the browser's cache or the server. Load the page again." (without the hook: "A game file did not load") |
| all whole, the server not reachable | starts |

`end-check.mjs` all ok; `retry`, `drawing`, `onecopy`, `i18n` tests 40 pass. CI: Web 52846920955 and Vault 52846923940 green on this head.

**lastclose-check.** The two failures in CI are both "the page is not hidden": the check waits 5 s for `document.hidden`, which the browser sets and a page cannot, and the page was answering at that moment. So I do not see how this branch could cause it. Three runs each here, one after the other: this branch 3 of 3 ok; main b84ac7ec 2 of 3, one failure in another case ("the statistics are off: a No in Settings with no game running": away). So the check is not steady on main either. No reason to hold this branch; worth a look of its own.

**Not run:** WebKit, a real iPad or iPhone; the author's memory figures are the author's.

## Small points (no answer needed)

- The point the author names: a stored file that is listed and not given, without a connection, is now found when the game opens it. For a file of the start that is the box above, a second later than before. For one opened later (`staff.dat` at a new game, by its place) the box would come in play. Before, only a start whose cache said "not here" stopped earlier; storage lost during a visit already ended this way. It needs a broken cache and no connection together, and the message is right.

## What can a player no longer see or do after it?

Nothing, but for that point.
