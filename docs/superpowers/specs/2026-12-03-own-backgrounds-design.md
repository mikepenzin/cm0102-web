# Your own background pictures (design)

Date: 3 December 2026. Asked by Mike: "Can we use different background pictures? Or even give paying users their own
pictures?"

## Goals

Mike's decisions (3 December 2026):

- **Background sets for everyone**: Mike uploads sets of pictures (his own) on the admin page; every player chooses in
  Settings the game's original pictures or one of the sets.
- **Your own pictures: Club Legends only** (a lasting perk of the level, not early access). Everyone else sees the
  section with a line that it is for Club Legends and Become a Club Legend.
- A Club Legend's own pictures go to Cloud Saves, so their other devices show them too.
- The game itself plays the same (same-save rule).

## Non-goals

- Community "background packs" (mostly press photos): only Mike's own sets.
- Pictures per club, nation or competition: the game does not show them by context (below).
- The badge, player or stadium pictures; the left bar (game.mbr).

## How the game shows backgrounds (research, cm0102.exe 3.9.68)

- At start, setup_background_system 0x41b3d0 (called once at 0x5d7a98) reads `Pictures/pics.cfg`: eleven sections
  (nations, clubs, stadiums, comps, awards, staff, training, boardroom, trophy, transfer, si), each with lines
  `key: name, name, ...`. A name is kept only if its file opens (background_add_picture 0x41b8c0: `Pictures\name`, then
  `stadium\`, `old\`). The shipped file has one line, `[NATIONS] England:` with 35 pictures (34 open); the training,
  boardroom, trophy, transfer and SI screens have their own lists.
- At each new screen the picker 0x41bfb0 (docs/research/2026-10-14-start-screen-helpers.md, section 6) draws rnd(6)
  for a section among the first six, skips stadiums and empty sections, then rnd(lines) and rnd(names). The key
  (England) is not matched to the screen: any picture of the pool can show anywhere.
- Each draw of the random function 0x90cfc0 moves its state on by one step whatever n is, and the picker makes the same
  draws once it reaches a section with pictures. So more or other pictures in the pool do not change the game's random
  sequence. To be proved by a same-save run (Checks).
- Pictures are RGN files: a 48-byte header (width, height, size of the pixels, then fixed fields; 16 bits, masks
  0xf800, 0x7e0, 0x1f) and RGB565 pixels; gui_load_rgn_picture 0x5e40d0 reads them. The backgrounds are 800x600
  (960,048 bytes).
- Widescreen: the runtime scales a picture of exactly 800x600 by 1.6 and cuts 80 rows off the top and the bottom
  (display.c). A picture of another size is drawn as it is: a 1280x800 test picture showed 1:1 in widescreen
  (native, 3 December 2026), its diagonal where it belongs, the left bar over it as over the game's.
- pics.cfg with LF line ends: the CR that the shipped file leaves on a line's last name makes that name fail to open.
  A pics.cfg of two test pictures replaced the pool: the start screen showed one of them.
- The game's own setting Background Changes (Game Settings, On/Off) decides whether the in-game screens change
  picture; with it off they keep one (prematch.sav kept the net). The builder finds where it is kept (game.cfg) and the
  Backgrounds section says to turn it on, or sets it with the player's choice.

## The design

### Settings, Options: "Backgrounds"

A section after the game's options:

- **Pictures**: "The game's" (default), or one of Mike's sets by name (with a thumbnail strip), or, for a Club Legend,
  "My pictures"; and a box, Use my own pictures, that adds them to the game's or a set's (Mike, 4 December 2026).
- **Your own pictures** (Club Legends): Add a picture (JPG, PNG or WebP, up to 15 MB), shown cropped to the screen's
  shape (cover, centred) with OK / Cancel; the list (thumbnails, up to 12) with Delete. For any other player: the line
  "Your own background pictures are for Club Legends." with Become a Club Legend (and Sign in when signed out).
- The note: "From the next start of the game. Turn on Background Changes in the game's Game Settings to see a new
  picture on each screen." (or the page sets it, see above).
- The section is a new feature of features.js (`backgrounds`): Club Legends first for the early-access days, then the
  sets for everyone; own pictures stay Club Legends only.

### Mike's sets (admin page)

A "Backgrounds" tab on the admin page, as the Library's: make a set (name), add pictures (JPG or PNG), remove a
picture or the set, publish. The server keeps each set in the store: `backgrounds/index.json` ({ sets: [{ id, name,
pictures: [{ id, w, h }], added }] }), `backgrounds/<set>/<pic>.jpg` (the picture as uploaded, at most 2560 px
wide), `backgrounds/<set>/<pic>.thumb.jpg`. `GET /api/backgrounds` lists the published sets for every player;
pictures download straight from the store (a signed link) or through the server, as the Library's files.

### Turning a picture into the game's

In the page, with a canvas: the picture scaled and cropped to the screen (800x600 in classic, 1280x800 in widescreen,
the mode the page starts the game in), as RGB565 with the RGN header. Cached as RGN in the browser per mode, so a start
does not convert again.

A Club Legend's own picture is kept once, as a JPEG of the cropped picture at 1600x1000 or less (about 300 KB), in the
browser (IndexedDB) and in Cloud Saves (a new kind next to saves, tactics and data sets: `/api/backgrounds/mine`, the
same sync rules as tactics, tacticsync.js).

Found in review (4 December 2026): the pictures in IndexedDB name their account, and a sync round stops when another
account signs in (one browser, two accounts); a deletion leaves a marker in the cloud (`deleted.json`; a PUT of a
deleted id answers 410), so another device's copy is deleted, not sent up again.

### At the start of the game

Before the engine reads pics.cfg, the page writes the chosen pictures as `/game/Pictures/bg01.rgn` .. and a `pics.cfg`
made from the game's, with LF line ends (the start never waits on the network for the game's pictures or for the
cloud; a set has 5 seconds, then the game's pictures; a set gives all its pictures at each start, own pictures are 12 at most (Mike, 4 December 2026); a phone or tablet takes 16 at most, as 800x600 files the runtime scales; the pool goes in lines of
12 names): "The game's" leaves it as it is; a set or "Mine" replaces the `[NATIONS]
England:` line with those pictures; "Mine and a set" with both. The other sections (training, boardroom, trophy,
transfer, SI) stay. The game's files are not changed on the server; the page writes in the engine's memory file
system at each start.

### Who has it

Sets: every player (after the early-access days). Own pictures: Club Legends. A Club Legend who is no longer one keeps
the pictures in the browser and in the cloud (Cloud Saves' end rules), but the game shows them no more (the choice
falls back to the game's pictures or the set).

## Found while building: other pictures, another game

A new game with a pool of two test pictures (800x600, the game's size) saves another game after 14 days than with the
game's pool; the same pool twice saves the same. The fades allocate a block for each colour of a picture (0x5e30e0,
0x5e31e3), so a picture of another colour count leaves the game's memory otherwise (as the intro logo did:
tools/release/make_intro_logo.py, Q152). Each of the game's own pictures has its own count and the pick is random, so
this cannot be avoided; it is as the game's own random pick of another picture. The default (the game's pictures)
changes nothing. So the anti-goal below holds for the default only.

## Anti-goals

- A picture that changes the game: a same-save run with the player's pictures must equal the run without.
- A picture that leaves the player's devices other than to their own Cloud Saves. No picture is shown to anyone else.
- A slow start: making 12 RGN files must take well under a second.

## Checks

- Unit (node): the RGN writer (header, 565 pixels, size, against a picture of the game read back with rgn.mjs); the
  pics.cfg maker for each choice (the other sections kept, LF ends, no name dropped); the server's sets (admin only,
  list, a picture's size and type checked) and a Club Legend's own pictures (Club Legends only; a cap).
- Browser (stand-in engine): the choice of a set; add, crop, list, delete of own pictures for a Club Legend; the locked
  line for anyone else; the files written into /game/Pictures at start; the admin page's tab.
- Native: a set of two pictures replacing the pool: the start screen and an in-game screen (Background Changes on) show
  them; a same-save run with them equals the run without.
- Real engine in the browser, before release: the pictures show in classic and widescreen.

## Texts and legal

New texts in ten languages (web-languages). The privacy page: Cloud Saves keep a member's background pictures too
(a sentence for Mike's approval).

