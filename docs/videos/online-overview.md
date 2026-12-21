# Online play: the overview video and its clips

Script, storyboard and publishing text. Made by `node web/test/make-videos.mjs <folder> online-overview` (see "Making it").
English, 1920x1080, 30 fps. Every statement about the site below was read from the code (`web/onlineui.js`,
`web/index.html` `dialog#online`, `web/online.mjs`, `web/features.js`, skill `online-play`), not from memory; the line in
brackets says where.

## What the films are

| File | What | Length (draft) |
|---|---|---|
| `online-overview.mp4` | the overview, five chapters | 3:27 |
| `online-host.mp4` | clip: host a game (chapter 2) | 1:13 |
| `online-join.mp4` | clip: join from the browser (chapter 3) | 0:42 |
| `online-join-pc.mp4` | clip: join from the PC game (chapter 4) | 0:47 |
| `*-9x16.mp4` | the three clips for a phone (1080x1920) | as the clips |

Same look as the how-to videos (`videos-compose.mjs`): title card with the logo, the capture in a frame with a caption under
it for each step and a zoom on what the step points at, the slogan card, the end card, the music of the app film. No voice.
The pointer is drawn on the page, so every click is seen.

## Script and storyboard

Words in **bold** are the captions (the first line big, the second small under it).

### Title card (3.8 s)
"Online play in CM 01/02 in the Browser", "host a game, join a game, and friends on the PC game".

### 1. What online play is (recorded, about 30 s)
- **Online play: a network game with your friends** / one hosts, the others join: all in the browser. The page.
- **The Online button, at the top of the page** / everything about online play is in its window. Pointer on `#online-open`
  (the bar's button, shown wherever a lobby is named: `onlineui.js` `$('online-open').hidden = false`).
- **The Online window has four tabs** and a click on each, one caption each (the tab names are `dialog#online` in `index.html`; the
  words under them are the page's own lines):
  - **Open games**: games other players have listed: tap one to join it ("Games other players have listed. Tap one to join it: joining is free.").
  - **My games**: the online games you hosted and joined in this browser ("The online games you hosted and joined in this browser.").
  - **Host a game**: start a network game, then invite your friends (steps 1 to 3 of `hostHtml`).
  - **Join a game**: free, no account: type the code from a friend's invite ("Free, no account needed. Type the code from your friend's invite.").

### 2. Host a game (recorded, about 1 minute)
- Start the game; in the game: Network Play, Start Network Game ("In the game: on the start screen, click Network Play, then
  Start Network Game for a new career or Restore Network Game for a saved one", `onlineui.js`), the name, Next. The game's own
  screens, recorded. The waits are cut.
- The Online window opens by itself on Host a game when the game is online (`syncHostCard`, `openPanel('play')`): **step 1
  is ticked**.
- **Step 2: invite your friends**: a code and a link (`#online-host-code`, `#online-host-link`), Copy link (and Share, where the
  device has a share sheet: `shareLink`, which copies the link where there is none).
- **List my game in Open games**: on by default, except for a career with other human managers (`listDefault`); **Players from
  Open games, you included**: 2 to 16 (`#online-max`, 2 by default); the video picks 4 so the game stays in the list when a friend
  joins ("limit counts only joiners with `via=open`", skill `online-play`, and a listing leaves the list when its places are taken).
- **Friends on the PC game may join** ticked: the PC friends' lines of step 3 show.
- **Step 3: how your friends join**: in a browser with the link, free; on the PC game by address.
- **Keep this tab open while your friends play** (the page asks before it closes: `beforeunload`; "closing it ends the game for them").

### 3. Join from the browser (recorded, about 50 s)
- A new browser (a friend's), no account: the Online button, **Join a game**, type the code, **Join** (`#online-join`: the
  page loads again with `/?join=<code>`, `joinCodeNow`). Or open the invite link: the same.
- The invite card says which game is joined; the game starts, "the game goes to it by itself" ("The game goes to it by itself
  once it has started here."), the friend is in the host's game.
- **Games you joined** in My games: Join again, and whether the host is online now (`joinedRow`, `onlineText`).

### 4. Join from the PC game, no download (recorded page, card for the game, about 50 s)
- On the PC where the friend plays CM 01/02 3.9.68: the page, Online, Join a game, the code, **Join from the PC game**
  (`pcChoiceHtml`; needs "Friends on the PC game may join" ticked by the host and a PC address named by the relay).
- The page shows **Ready for one PC attempt** and the address to type (`pcStepThreeHtml`): "Now, within {n} minutes: start CM
  01/02 on this PC in a window, click Network Game, then Join Network Game, type {address} and click Join." n is the relay's
  arming time, 10 minutes by default (`CM_ONLINE_PC_ARM_SECONDS`, `onlinepc.mjs` `armSecondsOf`); the recording stops with an
  error if the page says another number, so the caption "within 10 minutes" cannot be wrong.
- **A card of words** for the PC game's steps: Network Game, Join Network Game, type the address, Join. The PC game is not
  recorded (no real 3.9.68 here, and "Untested with real 3.9.68" is on the page), so the card says so. The address shown is
  203.0.113.7, an example (RFC 5737), as in the earlier film.
- Each click lets one connection in, only from that PC's internet connection (no VPN, phone or other network): said in the
  page's own words under the address; the video says it once in the description.

### 5. My games and Open games (recorded, about 40 s)
- The host's **My games**: Games you host (code, link, Copy, Share, **Online now**; Host again once the game has ended; "A
  career keeps its code").
- **Open games**: the host's game is in the list, with its places ("{players} of {max} players") and "Browser players only" or
  "PC players can join".
- The friend's **Games you joined** (chapter 3's end) belongs here too: it is the last part of this chapter.

### Slogan and end card (7.2 s)
"The legendary game. Right in your browser." and the logo with cm0102.app.

## Facts the films depend on, and where they come from

- Four tabs: Open games, My games, Host a game, Join a game (`index.html` `#online-tab-*`).
- Hosting: Club Legends now, members (Squad Player and higher) later; joining is free (`features.js` `online-play`;
  `hostAccess`). Open games and My games are Club Legends' first too (`online-open-games`, `online-my-games`), as is "Friends on the
  PC game: no download" (`online-pc-address`). The page shows an Early access badge on each. The films are recorded as a Club
  Legend (the made-up host) and free players (the friends: the browser and PC chapters). Only the friend's My games part (chapter 5's
  end) is the same browser profile loaded again as the Club Legend, because My games is Club Legends' first until 30 December 2026
  (cut from the film: only the My games window is shown). The films say nothing about who may host: the description does.
- The invite link holds `?join=<code>`; a code is 8 letters and digits (`CODE_RE`).
- Everything is recorded on a local copy of the site with a local lobby and relay (`video-site.mjs`): the codes and the games are
  made up, no real account, e-mail or save is in the picture. The host is "host@example.com" in the mirror only (never shown).

## Making it

```
NODE_USE_ENV_PROXY=1 NODE_PATH=$(npm root -g) CM_VIDEO_4K=0 node web/test/make-videos.mjs <folder> online-overview
```

`CM_VIDEO_4K=0` makes 1080p (the default is 4K). `CM_OVERVIEW_MAKE=main,host,join,pc,tall` says what is rendered (default all).
`<folder>/overview-report.json` has the lengths and the chapter times for the description; each film has its HyperFrames
project (`<name>-project/`) to edit in the HyperFrames desktop app. Nothing is committed but the scripts: no video, no save.
The page, `index.html` included, comes from the checkout (`localFile`); the engine and the game's files from cm0102.app.
