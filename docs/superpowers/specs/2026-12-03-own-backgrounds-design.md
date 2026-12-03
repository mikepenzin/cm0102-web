# Your own background pictures (design)

Date: 3 December 2026. Asked by Mike: "Can we use different background pictures? Or even give paying users their own
pictures?"

## Goals

- A member (Squad Player and up; Club Legends first, early access) adds pictures of their own, and the game shows them
  as its screen backgrounds, among the game's own or in their place.
- The pictures follow the player: kept in this browser, and in Cloud Saves for a member, so their other devices show
  them too.
- The game itself plays the same (same-save rule).

## Non-goals

- A new set of backgrounds for everyone. Possible the same way, but only with pictures we have the rights to; the
  community "background packs" are mostly press photos. A separate decision (see the end).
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
  (display.c). A picture of another size is drawn as it is.

## The design

### Settings, Options: "Backgrounds"

A section after the game's options (a feature of features.js `own-backgrounds`; for a player below Squad Player the
membership invitation in its place, as the Scout's):

- **Add a picture** (JPG, PNG or WebP, up to 15 MB): the page shows it cropped to the screen's shape (cover, centred),
  with a preview of the game's left bar over it, and OK / Cancel.
- The list of the player's pictures (thumbnails, up to 12), each with Delete.
- **Show**: "The game's pictures and mine" (default), "Only mine", "Only the game's".
- The note: "From the next start of the game" (the game reads its pictures once, at start).

### Turning a picture into the game's

In the page, with a canvas: the picture scaled and cropped to the screen (800x600 in classic, 1280x800 in widescreen,
the mode the page starts the game in), as RGB565 with the RGN header. A 1280x800 picture in widescreen is drawn as it is
(no scaling, no cut rows): the builder checks it on screen; if the game cannot draw it, 800x600 for both modes.

Kept: each picture once, as a JPEG of the cropped picture at 1600x1000 or less (about 300 KB), in the browser
(IndexedDB, as the vault keeps saves) and, for a member, in Cloud Saves (a new kind next to saves, tactics and data
sets; the same sync rules as tactics: tacticsync.js). The RGN files are made again at each start.

### At the start of the game

Before the engine reads pics.cfg, the page writes the player's pictures as `/game/Pictures/own01.rgn` .. and a
`pics.cfg` made from the game's: with "mine and the game's", the player's names added to the `[NATIONS] England:` line
(so each picture of the pool is as likely); with "only mine", that line holds only theirs. The other sections
(training, boardroom, trophy, transfer, SI) stay. The game's files are not changed on the server; the page writes in
the engine's memory file system at each start.

### Who has it

Squad Player and up (Membership), Club Legends first for the early-access days. A member whose membership ends keeps
the pictures in this browser, but the game no longer shows them (the setting turns to "only the game's"); Cloud Saves'
end rules apply to the copies in the cloud.

## Anti-goals

- A picture that changes the game: a same-save run with the player's pictures must equal the run without.
- A picture that leaves the player's devices other than to their own Cloud Saves. No picture is shown to anyone else.
- A slow start: making 12 RGN files must take well under a second.

## Checks

- Unit (node): the RGN writer (header, 565 pixels, size); the pics.cfg maker for the three choices (the game's lines
  kept, the CR of the last name kept as the game has it).
- Browser (stand-in engine): add, crop, list, delete, the choice; the files written at start; locked for a free player,
  early access for a member below Club Legend.
- Native: prematch.sav with two own pictures in the pool, "only mine": the start screen and a news screen show them
  (dumps); the same-save run with them equals the run without.
- Real engine in the browser, before release: the pictures show in classic and widescreen.

## Texts and legal

New texts in ten languages (web-languages). The privacy page: Cloud Saves keep a member's background pictures too
(a sentence for Mike's approval).

## Left to decide

- A new set of backgrounds for everyone: only with pictures we own or license (for example Mike's own photos of
  grounds, or a paid licence). Not in this design.
