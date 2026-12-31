# Review: claude/marketing-squadhub-film (2026-12-19 23:58 UTC)

Branch claude/marketing-squadhub-film, head d47a4679063f2801640c22bfdc513645707cc139. It contains claude/marketing-plan
f2f8fe5d and claude/play-long-save-name 1e40b8f4. The files are docs/posts/2026-12-19-marketing-plan/ and the film
tooling in web/test only (make-videos.mjs, videos-compose.mjs, video-site.mjs, make-video-save.mjs, playlog.mjs and
its test). Reviewed by risk: test tooling and docs, no page code. No film run (the orchestrator rendered them).
**No findings.**

## What was checked

- **The mirror never sends an account call to the live site** (video-site.mjs). For role "member", every /api/ path
  except /api/me, and GET /api/library|backgrounds (public lists), gets a local 401 before any fetch. /api/me is
  fetched from upstream and its user is replaced with the made-up member@example.com (level squad, cloud true, legend
  false). Every other upstream call goes through `fetchUp`, which sends only the path, with no cookie, authorization
  or other request headers. Even the friend and host roles' /api calls are anonymous, and set-cookie is not cached.
  The only secret is the local relay's fixed `video-relay-secret`, used for passes on a 127.0.0.1 relay. It is not a
  live secret, and no real account is involved.
- **No media or saves in git.** The branch adds no .mp4/.webm/.png/.jpg/.sav/.mov/.wav/.mp3 that main lacks.
  make-video-save.mjs writes the save and its failure screenshots to a folder given on the command line.
- **Nothing changes for players.** origin/main...d47a4679 touches only docs/posts/ and web/test/. No file the page or
  the server serves is changed.
- **make-video-save.mjs** drives the live site as an anonymous visitor (consent "no"). It makes a new Juventus game for
  the made-up manager Sam Demo, saves it in the browser and downloads it. No account, no cloud call, no player's save.
- **playlog.mjs** matches the lines play.js writes (play.js:45, :56, :63, :80, :92). `node --test
  test/playlog.test.js`: 5 pass, 0 fail. All the changed .mjs files pass `node --check`.
- **Claims in the films** were checked against the code: "$5 a month" is cloud.mjs:157 `price`. The plan's notes
  contain no private email, key or token; the YouTube channel id is public.
- **What can a player no longer see or do?** Nothing; no player-facing file changes.
- CI on d47a4679: one workflow (CM01/02.app Link) was still in progress when this was written. The orchestrator
  reports npm test 1036 pass, 0 fail. The suite was not rerun here.

### Reviewer note (2026-12-20 01:10 UTC): re-review of the delta to b0ecb5213eecc3e0f87f913549993f422a09f313

Light pass of d47a4679..b0ecb521: 18e0b9a6 (web/test/make-videos.mjs, +25/-1) and the merge of main bfd21b78, whose
test files were reviewed in 2026-12-20-checks-year-card-date.md and which does not touch make-videos.mjs. **No
findings.**

- **The Date proxy (make-videos.mjs, the recorder's init script) is correct.** I ran the same proxy under Node:
  - \`new Date()\` gives 2026-12-19T12:00:00Z, while \`new Date(0)\` and \`new Date(2020,0,1)\` are unshifted.
  - \`Date()\` gives the shifted string, and \`Date.now()\` advances (≥ 50 ms after a 60 ms wait).
  - \`Date.parse\` and \`Date.UTC\` are unchanged, \`instanceof Date\` holds, and a subclass (\`class X extends Date\`)
    gets the shifted time and is still an instance.
  - Since it is an init script, the offset is computed again at each page load (the deep dive's reload), so the page
    starts each load at 12:00 of the day. That is clear of CHRISTMAS.card and .snow (from 20 Dec 00:00), unless a
    single load runs more than 12 hours.
  - \`performance.now\` and workers are not moved, which doesn't matter for the page's windows (christmas.js pageNow
    reads Date.now).
  - A side effect to know about: the page's clock is a day or more behind the server. Server-checked expiries (the host
    pass, the relay's) use the server's real time; a page that compared an issued-at with its own now would see it in
    the future. I found no such check on the film paths. This is a note, not a finding.
- **expectGame.** It takes an 800x520 CSS-pixel PNG of the game area and requires at least 60000 bytes.
  - False failure: a black or empty canvas compresses to a few KB, far under 60000, so it is caught. A game screen that
    is mostly flat colour could also fall under 60000. I did not measure that (no film run here); the orchestrator's
    render of all four films will show it, since the check throws.
  - False pass: any large picture in that area passes, including a page overlay over the canvas (the start box's
    backdrop, a card). played() first waits for \`_rt_web_in_game() === 1\`, so a pass there means the game is
    loaded. In boot() and startOnline() the check rests on the size alone. The deep dive's reload adds an explicit
    #go check, and with the date pinned the year card cannot appear.
- Nothing ships to players: only web/test changes in 18e0b9a6. The merge brings only main's reviewed files.

### Reviewer note (2026-12-20 01:10 UTC): formatting

The backslashes before the backticks in the note above are stray escapes from how I wrote it; read them as plain code marks. The content stands.
