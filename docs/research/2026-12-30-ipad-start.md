# An iPad whose starts stop in the first seconds

30 December 2026, main `b84ac7ec`. From the error reports of one browser (one anonymous id), WebKit's source and measurements here. No save was opened.

## What the reports say

- Twelve sudden stops from 22 to 30 December, all "Chrome 160 · iPad" with the JSPI engine (so iPadOS 27). An id is one browser, so one device.
  The reports do not name the iPad's model or its memory.
- All 468 MB of the game files were in the browser. Nine stops were while "reading the game files" (at 0, 195, 202 and 407 MB of the
  count, 0 most often) and three while "starting the engine". The files had been counted in 1.2 to 3.1 s.
- No `pagehide` was seen, and the last note says "here" where the page had one. The next visit read the mark 2 to 5 s after its last breadcrumb. That
  fits a page that the system ended and the browser loaded again, better than a player who closed it.
- Each stop stands alone: the load after it left no stop at the start. Whether the game then ran is not in the reports. The statistics of how visits
  end carry no id, so they cannot say it for one device.
- The same place in every engine version from `mxy9722g` to `my9ubxbk`: nothing new of the last release.

## The cause found: looking for a file loaded it

At each start the page asked the cache for every one of the 764 files, twice: `cachedBytes` (how much is here) and `download` (is this one here).
It asked with `cache.match`. In WebKit that answer carries the file's whole body into the tab: `DOMCache.cpp`, `match` → `queryCache(…,
ShouldRetrieveResponses::Yes)`; `keys` asks with `No`. So each look went through 468 MB, 195 of them in one piece (`language.ldb`, the first file), and what
the collector had not freed yet stayed. Chromium gives a response whose body is read later.

Measured in WebKitGTK 2.52.6 on Linux with the real page and game files, as an iPad by its user agent, the memory that the tab's process had written (MB, the peak of
the stage; in brackets the network process). It has no JSPI, so the engine is the Asyncify one: the stages with the engine are higher than on an iPad.

| Start, all files here | page opens to files ready | before the start | reading the files | the engine loads | the game starts |
|---|---|---|---|---|---|
| a new browser, main (5) | 7.6 to 8.1 s | 628 to 636 (356 to 406) | 712 to 969 (343 to 401) | 745 to 1,033 | 980 to 1,182 |
| a new browser, fixed (5) | 4.5 to 4.7 s | 211 to 218 (26 to 27) | 223 to 230 (26 to 28) | 524 to 577 | 1,144 to 1,206 |
| a reload of the running game, main (5) | 8.5 to 9.5 s | 1,047 to 1,186 | 1,234 to 1,466 | 1,505 to 1,729 | 1,396 to 2,420 |
| a reload of the running game, fixed (4) | 4.8 to 5.0 s | 713 to 973 | 457 to 795 | 622 to 1,055 | 1,052 to 1,475 |

In brackets after the kind of start: how many. The numbers of a reload vary with the moment the collector runs. In Chromium 160 the change
makes no difference (227 and 255 MB before the engine).

- **A reload is the worst case.** The engine of the page before is still in the process (`docs/web-port/ios-reload-memory.md`), and the two looks came on top of it.
- **One copy on the disk (`onecopy.js`) changes nothing here:** it is about downloads, and nothing is downloaded.
- **Not it:** the 896 MB check (an iPad gets a check of one page), a checksum (the page makes none at the start), the service worker (it leaves `/game/` alone).

## What is not proved

That this ended the page on that iPad. The place, the timing, WebKit only and every version fit; no measurement on an iPad was made, and iPadOS's limit for that
device is not known. Three of the stops came after the reading, while the engine loaded: there the fix takes off what was left of the looks, not the engine's own need.

## What changed

1. The page asks for the list of addresses once per look (`inCache`: `cache.keys`). A large file is loaded when the game opens it, as before. Check: `end-check.mjs`.
   What a list cannot tell is caught when the game opens the file (`retry.js` gameFileBlob): one that is listed and not given, or cut short (its size, new), is
   downloaded again. The address holds the file's version, so a copy of an earlier release is not taken for this one's.
2. The log of each start says "this page came by reload (or navigate), load n of the page in this tab" before the files. It is in the report of a sudden stop:
   if the stops go on, it says whether they come only on top of an earlier engine.

## If the stops go on

- `language.ldb` is still loaded whole, once, when the game opens it (`retry.js` gameFileBlob: 195 MB for WebKit's answer). Kept in parts of a few MB, only one
  part would be in memory. That changes how the files are stored.
- "Start with less memory" after two stops in a row, or a start through the hop (a process of its own), when the new line says "reload".
