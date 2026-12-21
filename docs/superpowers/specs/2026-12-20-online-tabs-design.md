# Design: the Online window as steps, with its own Join tab

Status: approved by the owner, 20 December 2026. To be built with change B of the owner's external plan
(`docs/research/external/2026-12-20-pc-join/implementation-plan.md` on `claude/pc-join-external-review`), after the
error 762 fix (P0 · A) is merged. Mockups were shown to the owner in chat; this text is what they showed.

## Why

The Host and join tab has every line a host and a friend need, but in no order: the host reads "To host: ..." between
the invite link, Open games options, Kick and password lines, and the PC friend's address is inside one long sentence
under a tickbox. Players (and the owner, testing with a PC friend) could not follow it. The owner asked for three clear
steps, the PC address part included, and for Join as a tab of its own.

## What the player sees

The Online window (still one window, one bar button: CLAUDE.md) gets four tabs: **Open games · My games · Host a game ·
Join a game**. "Host and join" is split in two; nothing on it goes away.

**Host a game** (numbered steps; a step is ticked when done, later steps greyed until then):
1. **Start a network game.** In the game: start screen → Network Play → Start Network Game (new career) or Restore
   Network Game (saved). Optional: a game password (Bosman Edition Options → Network). Ticked, with "Your game is
   online", once the game is online. The Restore Saved Game note stays here.
2. **Invite your friends.** Code and Copy; the link, Copy link, Share; List my game in Open games with its places and
   nickname; Friends on the PC game may join; keep this page open / the reload line; the relay-down line.
3. **How your friends join.** Two boxes: *In a browser*: they open your link. *On the PC game (3.9.68, Windows), no
   download* (only with the PC tickbox on and online-pc-address open to the host): 1) on that PC open your link and
   click Join from the PC game; 2) within the arming minutes: Network Game → Join Network Game; 3) type the address
   (large, from GET /v1/pc) and Join. The same-connection, no-VPN, one-try line; "Not working?" with the Link download.
   Where online-pc-address is locked for the host: the Link route in its place, as today.
Under the steps: the Kick line. Locked states (not a member, phone not open) as today.

**Join a game** (for the friend; free, no account):
1. **Type your friend's code** (or open their link).
2. **Choose where you play.** *Here, in this browser*: Join. *On the PC game, on this PC*: Join from the PC game (the
   arming that the invite card does today, with its game password field when the game has one).
3. **In the PC game, within the arming minutes** (greyed until the click arms): Network Game → Join Network Game, type
   the address, Join; the same-connection line; "Not working? Click Join from the PC game again, or download Link".

The invite card a friend gets from a link (`?join=`) uses the same three steps and the same words.

## Rules

- Nothing a player can see or do today is removed; every control moves into a step (review question of CLAUDE.md).
- Default tab: as today (Open games; Host a game while hosting; Host a game for a player for whom Open games is locked).
- Texts in ten languages (skill `web-languages`). A change players notice: preview for admins first, then everyone on the
  owner's go (CLAUDE.md, the beta rule). The orchestrator decides whether it needs its own features.js key.
- Change B's invite states (Requesting a place, Ready for one PC attempt, Reservation expired, the refusals) show in
  the Join a game tab's step 3 and on the invite card.

## Approaches considered

- Keep one Host and join tab with three steps and the Join box under them (first mockup): fewer tabs, but the host's
  and the friend's instructions mix again. Not chosen.
- **Separate Host a game and Join a game tabs, each in numbered steps** (chosen by the owner).
- A wizard (one step per screen): hides what comes next; not chosen.
