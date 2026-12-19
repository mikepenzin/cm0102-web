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
