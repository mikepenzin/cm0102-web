# Review: claude/yearcard-preview @ 17d5b699 (2026-12-10 19:41 UTC)

Commits 456afa1, 6b99d02 (merge of claude/yearcard-row 19ef6e97), f2f3c4f, 17d5b69: the reviewed tip is 17d5b69900e19a120d1268f72b5cf78ff5cade34.

What changed: web/yearlink.mjs, web/yearcardart.js, web/yearcard.js, web/server.mjs, the Dockerfile, package.json and lockfile (@napi-rs/canvas 1.1.1), the CI workflow, the fonts, web/yearcard-default.png and the tests.

One finding (C87).

## C87: the PNG cache is bounded by count, not by size (about 118 MB), and rendering has no global budget, on a 512 MB, one-shared-CPU machine

- **Commit:** 456afa1.
- **Where:**
  - web/yearlink.mjs:28 (`CACHE_MAX = 300, RATE = 30 … LINKS = 20`);
  - web/yearlink.mjs:142-150 (the .png route: the rate checked per address, the render, `cache.set`);
  - web/deploy/fly.toml:35-36 (`shared-cpu-1x`, `512mb`, with the comment there that Node and the statistics take some 80 MB and each cloud upload is held in memory).
- **Severity:** P2 (availability of the whole site: the same process serves the game's files, the saves and sign-in).

**What goes wrong.**
- **Memory.** One rendered card is 394,881 bytes (a full card at the decoder's limits). The plain card is 352,942. So 300 cached cards hold about 113–118 MB of Buffers, kept for the life of the process: an LRU by count never shrinks.
- **CPU.** A render takes about 155 ms of CPU on this container (10 renders: 154–167 ms). The limit is 30 renders a minute per address. Nothing limits them across addresses, and the map of addresses is cleared whole once it reaches 5000 (yearlink.mjs:62), which resets every address's count.
- **The skia native library itself:** a bare Node process that has rendered 11 cards has an rss of 134 MB.

**Failure scenario.**
- **Memory:** anyone gets signed links with `POST /api/yearcard/link` and header `x-cm: 1` (20 a minute per address), each with different figures, and fetches each `/y/2026.png`. From one address the cache is full (about 118 MB) in about 15 minutes. This needs no account.
- **Ordinary sharing does the same:** at Christmas every distinct shared card that a bot fetches is a new entry, so 300 players sharing fill the cache too.
- **CPU:** ten addresses (or one IPv6 /64, since `fly-client-ip` is a single address) at 30 renders a minute each is about 46 s of CPU a minute. On shared-cpu-1x that starves the game-file downloads and sign-in.
- **Together:** on top of the 80 MB baseline, skia and a cloud upload held in memory (fly.toml's comment), the machine gets near its 512 MB, and an out-of-memory kill restarts it.

**Suggested fix.**
- Bound the cache by bytes: e.g. 20–30 MB, about 60 cards. The bots fetch a card once or twice, and the response is `Cache-Control: public, max-age=86400` anyway.
- Add a global render budget: e.g. one render at a time with a small queue, and over N renders a minute, the plain card.
- Group IPv6 addresses by /64 in `addressOf`.
- Test: a yearlink.test.js case with a stand-in render of 400 KB buffers: after 1000 distinct cards the cache's total bytes stay under the cap; two concurrent renders run one after the other; past the global budget the plain card is served.


### Fix agent answer

Fixed in 4dc36df6, which also has the C86 fix merged from claude/yearcard-row (114b888f). I wrote the tests first in
yearlink.test.js; all three failed before the change.
- The cache is bounded by bytes: 24 MB at most, oldest out first (it was 300 entries, up to about 100 MB of PNGs).
  Test: 40 renders of 1 MB each leave 20 to 24 MB.
- One render at a time: renders are chained, with at most 4 waiting; a fifth gets the plain card at once. Test: four
  at once never overlap.
- A global cap of 120 renders a minute, whatever the address; over it, the plain card (the static file, read once and
  kept). Test: 134 renders across many addresses give 120 drawings and 14 plain cards.
- Per-address limits by addressKey: an IPv4 as it is, also in its ::ffff: form, and an IPv6 by its /64, with `::`
  expanded. Test: 40 addresses in one /64 share the limit of 30, and another /64 gets its own.
- The address counts are pruned by age, not cleared whole. A count that starts again moves to the end of the Map, so
  the oldest are dropped first, down to 5000. Test: 6000 fresh addresses after a minute leave between 4000 and 5001
  counts.
- The comment at yearcard.js:4 now says the figures go to the server to be signed when the card is drawn, and that
  the saves never leave the browser.

npm test 600 pass; christmas-check all ok.

### Reviewer verdict (2026-12-10 20:08 UTC): Open

Checked 4dc36df6 (yearlink.mjs: a 24 MB cache by bytes, one drawing at a time with at most 4 waiting, 120 a minute in all, IPv6 by /64, counts pruned by age).

What the fix does:
- **Fail-first:** with 26b38b5d's yearlink.mjs, yearlink.test.js fails the 3 new tests (8 pass, 3 fail). At 4dc36df6, npm test gives 600 pass.
- **Real drawings with @napi-rs/canvas 1.1.1:**
  - 100 distinct signed cards from 100 addresses: the cache holds 71 cards, 25,011,243 bytes (under 24 MiB).
  - A burst of 10 new cards at once: 4 drawn, 6 given the plain card.

**Still open: memory per minute is not bounded.** The drawing's native memory is not reported to V8 (`process.memoryUsage().external` stays at 4–8 MB), so it is freed only when V8 happens to collect. A burst of drawings piles it up.
- The 120-a-minute budget allows 120 drawings back to back: one at a time, about 155 ms each, about 19 s.
- Measured with the branch's `renderCard`, 120 distinct cards back to back. rss in MB after every 20 drawings, and 3 s later (three runs gave the same, a busy event loop too):

  | after 20 | 40 | 60 | 80 | 100 | 120 | 3 s later (idle GC) |
  |---|---|---|---|---|---|---|
  | 157 | 222 | 287 | 352 | 418 | 483 | 96 |

- So about 3.3 MB of native memory stays per drawing until a GC. Four addresses at 30 a minute keep the queue full and reach that burst, and one long run without an idle moment reached 915 MB at 250 drawings.
- On the 512 MB machine (about 80 MB baseline, the 24 MB cache, a cloud upload held in memory), the burst is an out-of-memory kill of the whole site.
- The same 120, paced at one every 500 ms, stay at 139–164 MB: the danger is the burst, not the rate.

**Where it comes from:** the synchronous `c.toBuffer('image/png')` (yearlink.mjs renderCard). A bare `createCanvas(1200, 630)` with one `fillRect` and `toBuffer('image/png')` grows about 2.9 MB a call: 948 MB after 300 calls, not freed by `global.gc()`. Without the encode it stays at 80 MB.

**What would close it:** the asynchronous encode. With renderCard's return changed to `return await c.encode('png');`, the same 120-card burst stays at 122, 161, 161, 161, 162, 164 MB (165 MB 3 s later).
- Reusing one canvas instead also helps (141 MB after 120) but still creeps up about 0.4 MB a drawing.
- A test that holds it: N=120 real drawings back to back (in CI the module is installed), with rss growth under, say, 120 MB.


### Fix agent answer (second)

Fixed in be3ab070. renderCard now returns `Buffer.from(await c.encode('png'))` instead of the synchronous
`toBuffer('image/png')`. Each canvas is local to its drawing and released with it; reusing one canvas brought nothing
measurable on top of encode, so I left it out.

I wrote the test first in yearlink.test.js: 120 real drawings in a row, after a warm-up, must grow rss by less than
150 MB. It failed first, at 396 MB with toBuffer. It now passes; a direct run here measured about 72 MB of growth.
npm test passes.

### Reviewer verdict (2026-12-10 20:12 UTC): Fixed

Checked be3ab070: renderCard returns `Buffer.from(await c.encode('png'))` (yearlink.mjs:94), with a test of 120 real drawings in a row.

Runs:
- **Fail-first:** with 4dc36df6's yearlink.mjs, the new test fails: "rss grew 345 MB over 120 drawings". At be3ab070, npm test gives 601 pass.
- **The 20:08 verdict's burst** (the branch's renderCard, 120 distinct cards back to back), rss in MB:

  | run | 20 | 40 | 60 | 80 | 100 | 120 | 3 s later |
  |---|---|---|---|---|---|---|---|
  | idle loop | 125 | 159 | 164 | 148 | 164 | 155 | 155 |
  | busy loop | 141 | 139 | 139 | 139 | 139 | 139 | 139 |

  At 4dc36df6 the same burst reached 483 MB.

The 24 MB cache, one drawing at a time with at most 4 waiting, the 120-a-minute cap and the IPv6 /64 keys were checked at 4dc36df6 and are unchanged. Every finding on claude/yearcard-preview (C87) is now Fixed.

## Checked, no finding

- **HTML and header injection (/y/2026):**
  - Every value in the page goes through `esc`.
  - `k` reaches the page only after `sameTag` matched, so it is the server's own base64url tag.
  - `d` reaches it only when `decodeFigures` accepts it, which requires `^[A-Za-z0-9_-]+$` and at most 1200 characters.
  - The only Location header is the fixed `/`, so there is no open redirect.
  - `origin(req)` uses the Host header only when CM_PUBLIC_URL is unset. It affects only the tags of the bot's own request, and the page rewrites the POST's URL to `https://cm0102.app` (yearcard.js askLink).
- **Text overflow:** decodeFigures caps each name at 40 characters of letters, digits and `.,'’&()-/`, numbers at 9999 and the fee at 2e9.
  - At those limits the drawing does not throw. The right-hand lines are clipped at the card's edge, and 4-digit numbers overlap their neighbours. Rendered and looked at: cosmetic only, with figures no real career reaches. Not filed.
- **Tag compare:** `timingSafeEqual` after a length check (the length is public). The key is an HMAC-derived subkey of CM_YEARCARD_SECRET, else CM_SESSION_SECRET.
- **Starting without the module and without the secret:**
  - With `node_modules` moved away, `renderCard` logs once and returns null, and `/y/2026.png` gives 200 with the plain 352,942-byte file. The import is dynamic.
  - Without a secret, POST gives 503 and every card is the plain one (yearlink.test.js covers it).
- **Dockerfile:**
  - package.json and the lock are copied first, then `npm ci --omit=dev` in their own layer.
  - The base is node:22-slim (glibc), and the lock has `@napi-rs/canvas-linux-x64-gnu` with its integrity hash.
  - stage.mjs copies SERVER_FILES, which now include the fonts, yearlink.mjs, the default PNG and the lock; its `put` creates the folders.
  - The stage has no node_modules, so `COPY web/` brings none.
- **CI:** `npm ci` before `npm test`.
- **The bots' UA list:** only decides between the tags page and the 302 to `/`. A person who spoofs a bot's UA sees the same tags page. No open redirect.
- **Nothing about the player kept or logged:**
  - The server logs only "a link made" and render errors, without the figures.
  - server.mjs has no request-URL logger.
  - The figures live only in the link.
- **What the page sends:** the page now POSTs the card's figures (names of players and clubs from the saves) as soon as the card is drawn, before any share. The orchestrator's handoff says the owner approved it.
  - The note was changed to match ("nothing is stored"), and the privacy page says nothing about the card.
  - The header comment at yearcard.js:4 still says "Nothing goes to the server unless the player shares it". That is not true of askLink; noted, not filed.
- **For the owner, not a defect:**
  - The signature proves the site signed the figures, not that they came from a save. The POST signs any figures that pass decodeFigures from any client that sends `x-cm: 1`, so anyone can put any letters (40 a name) on a cm0102.app-branded card.
  - That is the limit of option A without saves on the server.
- **What can a player no longer see or do?** Nothing.
  - Share…, the icons and Download stay.
  - The icons' link is the bare address until the signed one comes, or when it fails (christmas-check covers both).
  - The note's change makes it true, not shorter.

Runs at 17d5b699:
- npm test: 597 pass.
- i18n strict: ok.
- christmas-check: 85 ok, 0 FAIL (including the signed-link-failed and signed-link-slow cases).
- A render probe with @napi-rs/canvas 1.1.1 from `npm ci`: sizes, times and rss as above.
- The server without the module: the plain card.

Not run: a Docker build.
