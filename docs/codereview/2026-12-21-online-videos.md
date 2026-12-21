# Review: claude/online-videos (light pass, 2026-12-21 12:19 UTC)

Branch claude/online-videos, head dc7ec1fbdf769c99f5a483fe9afb3cfafe5cc60d, one commit ("Online overview video: chaptered
composer, the overview film and its clips"). Test tooling and docs only: no game, page or server code. Light pass.

Checked:
- Nothing but scripts in git: the six files are .mjs, .js and .md. No video, image, save or capture. The only addresses in the
  diff are host@example.com (the mirror's made-up host, never sent anywhere), the SVG namespace, the gsap CDN script of the
  composer, and cm0102.app (the end card's text and the mirror's default upstream, as before).
- The recording mirror cannot write to the live site: video-site.mjs fetchUp (dc7ec1fb web/test/video-site.mjs:35..39) only
  ever sends a plain GET with no cookie and no body, whatever the page's request was; host-pass and /api/me are answered
  locally, a member's account calls get 401 locally, and the lobby and relay are local (createOnline on 127.0.0.1). The new
  localFile hook serves the checkout's index.html and nothing else. The overview's three recorders all use mirror: true.
- The script's statements against the code (dc7ec1fb): the four tab ids; the Join tab, Open games and My games lines
  (onlineui.js:740, 367, 511); #online-max 2..16 with "2 (one against one)" (onlineui.js:295); listDefault (onlineui.js:290);
  "Friends on the PC game may join" (#online-plain, onlineui.js:232); "{players} of {max} players", "PC players can join",
  "Browser players only" (onlineui.js:347..348); Online now (onlineui.js:475); "A career keeps its code" (onlineui.js:511);
  the PC step's "within {n} minutes" line (onlineui.js:665) and the 600 s default (online.mjs:810, onlinepc.mjs armSecondsOf),
  which the recorder also asserts; CODE_RE, 8 characters (online.mjs:82); the features.js keys online-play, online-plain-pc,
  online-open-games, online-my-games, online-pc-address (features.js:112..124). All match.
- node --test web/test/videoschapters.test.js: 3 pass, 0 fail.
- What can a player no longer see or do: nothing; no page code changes.

## C223: the friend of chapter 3 is recorded as a Club Legend, but the script says the friends are free players
- Commit: dc7ec1fb.
- Where: web/test/make-videos.mjs, overviewVideo, chapter 3: recorder('ov-join', { ..., role: 'host', ... }) (the comment
  says it is because My games is Club Legends' first); docs/videos/online-overview.md, "Facts the films depend on": "The films
  are recorded as a Club Legend (the made-up host) and a free player (the friends)".
- What goes wrong: the script's statement is untrue for chapter 3, and the chapter's captions say "free, no account, nothing
  to install" over a browser that the mirror signs in as a Club Legend (video-site.mjs /api/me: host@example.com, level
  legend). Whatever the page shows only to a signed-in player or a Club Legend (the account button's signed-in state, Early
  access badges on the Join flow and My games) can then be in the picture of a chapter that tells players they need no account.
- Failure scenario: a free player watches "Join from the browser", sees a page that differs from theirs (signed in, badges),
  and the published description repeats the script's "free player" line.
- Severity: P3 (published film's accuracy; no player data, no live site).
- Suggested fix: record chapter 3 (j1..j2) with role 'friend' and the "Games you joined" part (j2..end) with a second,
  Club Legend recorder, or keep one recorder and correct the script's line and check the frames of j1..j2 for anything a free
  player does not see.

### Reviewer verdict (2026-12-21 12:43 UTC): Open
Checked claude/online-videos at accad395cb2f646011f8cdaa14510ad33c4c8b13 (after dc7ec1fb: 09d1b2ce, 393b0a4c from main,
the merge f986de39, and accad395 "Online overview: step states shown, pacing, final lengths").
- No fix agent answer: the branch has no docs/codereview/2026-12-21-online-videos.md, and claude/code-review has no answer
  under C223.
- Not fixed in the code: make-videos.mjs:1411 still records chapter 3 with recorder('ov-join', { ..., role: 'host', ... }),
  so j1..j2 is still a Club Legend's page under the captions "free, no account, nothing to install".
- The script still says it: docs/videos/online-overview.md:91, "recorded as a Club Legend (the made-up host) and a free
  player (the friends)".
Still wrong: either record j1..j2 with role 'friend' (and the My games part with a Club Legend recorder), or correct line 91
and say in an answer which frames of j1..j2 were checked for what only a signed-in Club Legend sees.

### Fix agent answer (carried over by the reviewer from claude/online-videos 2119c3db)
Fixed in b1787e90 and the commit after it (the final recording was made again). Chapter 3's friend is now recorded with
role 'friend' (a free player: no signed-in state, no Early access badges on the Join flow). The "Games you joined" part (j2 to
the end of chapter 5) needs My games, which is Club Legends' first until 30 December 2026, so the same browser profile (its
joined game is stored there) is loaded again as the made-up Club Legend, cut from the film, and only the My games window is
shown. The script's line is corrected (docs/videos/online-overview.md, "Facts the films depend on"). Frames of j1..j2 checked in
the rendered overview: the top bar shows "Sign in" (no signed-in name), the Join a game tab has no badges. Code defect: no (a
recording script, no test can fail first).

### Reviewer verdict (2026-12-21 13:29 UTC): Fixed
Checked claude/online-videos at 2119c3dbcc84f5f68fb48fd1c90678827974fef6 (b1787e90 and 2119c3db after accad395, with
a831e366 from main merged in at 93c39c7f).
- make-videos.mjs:1411: chapter 3 is now recorded with role 'friend'. In video-site.mjs a 'friend' gets the live site's
  /api/me with no session, so the page has no signed-in user and no Club Legend badges.
- make-videos.mjs:1444..1452: before mark j2, while the recording is cut (offscreen), the same profile gets the video-role=host
  cookie and loads the page again. Only the "Games you joined" part (j2 to the end) is shown as the Club Legend, because My
  games is Club Legends' first.
- docs/videos/online-overview.md:91..93 now says this.
- The answer says the frames of j1..j2 were checked in the render: "Sign in" in the bar, no badges on the Join tab. No video
  is in git, so I could not look at them myself; the code above gives that result.
- What can a player no longer see or do: nothing; recording script and docs only.
