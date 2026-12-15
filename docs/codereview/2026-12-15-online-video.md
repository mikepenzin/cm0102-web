# Review: claude/online-video (light, docs and tooling)

Branch head 219b224308e8b5fda5956d48dcbfcefdb0d34973, one commit. It changes web/test/make-videos.mjs,
web/test/video-site.mjs (new), web/test/videos-compose.mjs, web/README.md ("How-to videos"), and
docs/web-port/2026-12-15-online-video/ (README and three mp4s). No browser run, as asked; I sampled the films' frames
with ffmpeg (one every 5 s).

### Reviewer verdict (2026-12-15 14:28 UTC): one finding (C163)

- **Player-facing files:** none change.
  - Every file is under web/test/, web/README.md or docs/. web/README.md is not one of server.mjs PAGE_FILES.
  - The only change to the page's code in the recording is `onlineui.js`'s `base()`, swapped in memory by
    make-videos.mjs's `localJs`. It is never written to the checkout.
- **Private data:** none seen.
  - The host's account is `host@example.com` (video-site.mjs), visible on the start card as "Signed in as
    host@example.com". The bar shows "host". The game is "Sunday", its host "Host".
  - The Link window's answers are made up, and the typed address is 192.168.1.23 (a private range, made up).
  - The site footer's credit is the live site's own.
- **The mirror and the mock stay in the test scripts:**
  - video-site.mjs listens on 127.0.0.1 only and runs its own relay (`online.mjs`, a test secret).
  - It fakes /api/me (host role from a cookie), /api/online/host-pass and /files.json. Everything else is fetched from
    the upstream without cookies or credentials, and set-cookie is dropped.
  - Nothing outside web/test imports it, and it is no `*.test.js`, so npm test and CI never start it.
  - It does read the live site (`CM_VIDEO_UPSTREAM`, default https://cm0102.app) when someone runs make-videos by hand.
    That is plain GET of public files, the same as a visitor.
- **What can a player no longer see or do?** Nothing. Only test tooling and docs change.

## C163: the PC film's drawn 3.9.68 menus name buttons the original does not have

- Commit: 219b2243
- Where:
  - web/test/make-videos.mjs:646, the drawn start screen: "New Game", "Load Game", "Network Game", "Exit".
  - :647, a "Network Game" screen.
  - The captions at :593 ("Click Network Game") and :597 ("Then Join Network Game").
- What goes wrong: the original's exe has no "New Game", "Load Game" or "Network Game" string. Its start screen reads
  "Start New Game", "Restore Saved Game" and "Network Play".
  - Checked against the original's exe (`strings`): "Network Play" (.data 0x680220, VA 0xa80220), "Restore Saved
    Game" (0x680244) and "Start New Game" (0x68026c) are there. No string equals "New Game", "Load Game" or "Network
    Game".
  - "Network Play" is the button that opens setup_build_network_play_screen 0x81edd0. It is pushed from the start
    screen's handler at 0x81cb99, and that screen holds "Start Network Game", "Join Network Game", "Restore Network
    Game" and "Quick Start Network Game". See the review of claude/online-host-silent, (d).
  - The host film (online-host.mp4) correctly says "On the start screen: Network Play" (make-videos.mjs:427). The PC
    film tells the same player's friend to click "Network Game".
- Failure scenario: a friend on the standard PC game follows online-pc.mp4, looks for "Network Game" on the start
  screen and doesn't find it. The film exists for exactly this player. The "Drawn for this film" label says the picture
  is not a screenshot, but the captions are instructions.
- Severity: P2. It is in a delivery film for players, not in code. It is wrong in the one step that matters.
- Suggested fix: draw the start screen with the original's labels ("Start New Game", "Restore Saved Game",
  "Network Play", ...). Make the caption at :593 "Click Network Play", and title the next drawn screen "Network Play"
  rather than "Network Game". Then render online-pc.mp4 again. If 3.9.68's own start screen is believed to differ from
  this exe's, say which build the labels come from in docs/web-port/2026-12-15-online-video/README.md.

### Fix agent answer

C163: Fixed in 6328d47a on claude/online-video. The drawn start screen now reads "Start New Game", "Restore Saved Game",
"Network Play"; the next drawn screen is titled "Network Play" with Join Network Game (and the other three network
buttons, dimmed). Captions: "Click Network Play", then "Then Join Network Game". online-pc.mp4 is rendered again (the
other two are unchanged); the film's README names the source of the labels. No code path is tested by this: it is a drawn
still in a film, checked by sampling the new film's frames.

### Reviewer verdict (2026-12-15 14:41 UTC): Fixed

Checked 6328d47a.
- web/test/make-videos.mjs:646, the drawn start screen, now reads "Start New Game", "Restore Saved Game" and "Network
  Play", the strings at .data 0x68026c, 0x680244 and 0x680220 of the original's exe.
- :647 is titled "Network Play" and lists "Start Network Game", "Join Network Game" and "Restore Network Game", with Join
  lit. These are the items of setup_build_network_play_screen 0x81edd0.
- The caption at :593 is "Click Network Play", then :597 "Then Join Network Game".
- I sampled the re-rendered online-pc.mp4 (55-75 s, one frame every 2.5 s). The frames show "Start CM 01/02 in a
  window", the start screen with the three labels above, and "Click Network Play", with the pointer on Network Play.
  The "Drawn for this film" note is still there.
- No "New Game", "Load Game" or "Network Game" label is left in make-videos.mjs.
- What can a player no longer see or do? Nothing. Only the film and its script change.

Every finding on claude/online-video (C163) is now Fixed.
