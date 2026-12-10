# Christmas 2026: a week as a Club Legend, "Your 2026 in CM", the page at Christmas

Agreed with Mike on 7 December 2026; the doc and the note of 24 December approved as written ("All fine, go ahead").

## Why

Give every player a real taste of what members have, and something warm from the site at Christmas. Most features
open to everyone within 14 days anyway; what is rare is having all of it at once (Cloud Saves, the full Scout, every
feature early). Success: players enjoy it, some keep it with a membership, nobody feels a door slam on 2 January.

Anti-goals: anything that reads as a paywall or a goodbye; touching the game engine or a save; a pop-up in a match.

## Approaches considered

1. A week as a Club Legend for everyone signed in (chosen): the whole taste at once, simple to build on the levels
   and the draw prize's rules that already exist.
2. "12 days of Christmas", one Club Legend feature opening to everyone each day from 13 December: a daily reason to
   come back, but a thinner taste, more gating code, and it would start in 6 days. Not chosen (Mike was unsure; the
   orchestrator recommended 1).
3. A Christmas draw for a year of Club Legend: cheap (the draw exists) but most players get nothing. Not now.

## 1. Christmas week as a Club Legend

- Every signed-in account is a Club Legend from 24 December 2026 00:00 to 1 January 2027 24:00 (UTC). Signing in is
  enough (a reason to make an account). A higher level stays; nobody's level goes down.
- The level is the server's (planOf), like a prize of the draw; the page shows it as usual (the account dialog names
  "Christmas Club Legend until 1 January").
- At the end, the cloud saves of an account that has Cloud Saves only through Christmas follow the draw prize's rules
  (draw.mjs: deleteAfter two weeks after the end, after a reminder that was accepted), never the "sorry to see you
  go" goodbye of cloudend.mjs. The reminder (page line, and an email only to accounts with cloud saves, Mike's
  choice) in the prize's warm wording: "Hope you enjoyed Christmas as a Club Legend. Your cloud saves stay until
  {date}: download them, or keep them with a membership."
- Downloading stays available read-only until the files go, as today.
- No features.js key and no early access: it is a gift to everyone (not a feature of the game).

## 4. "Your 2026 in CM"

- A card made in the browser from the player's own saves (local and cloud ones the page already has): seasons played,
  trophies, best signing, top scorer, hours played (whatever the saves can tell truthfully; leave out what they cannot).
- "Share as image" (a PNG of the card). Nothing goes to the server.
  *Changed 10 December 2026 (the owner): the card is shared with signed links whose previews the server draws, so
  the card's figures and names go to the server when the card is drawn (no record kept; the picture may stay in its
  memory a while). The saves never leave the browser. See web/README.md, "Christmas 2026", and privacy.html, "Your
  year card".*
- From 20 December to 6 January, for everyone, no early access. Reached from Help and from What's new on 24 December.
- A first small piece of the Career diary (docs/features/ideas/career-diary), which comes after "Create your own club".

## 5. The page at Christmas

- Light snow on the start screen and a Santa hat on the badge, 20 December to 1 January.
- Never during a match or over the game; respects prefers-reduced-motion (no falling snow then).
- A switch in Settings to turn it off (its own key in web/features.js only if Settings needs one; it is not early).

## The note of 24 December (What's new)

Approved by Mike (7 December 2026):

> Merry Christmas! Thank you for playing CM 01/02 with us this year. From today until 1 January everything is yours:
> every signed-in player is a Club Legend, with Cloud Saves, the full Scout and every new feature early. And have a look
> at your 2026 in CM. Enjoy the holidays, and may your title race go to the last day. Mike

## How it ships

- An admin-only "pretend the date is …" switch on the preview, so Mike can try every stage now (20 December, 24
  December, 2 January, 15 January).
- All three to preview.cm0102.app first; to everyone after Mike's go, before 20 December.
- Every text in ten languages (skill web-languages); checks that show each part on screen on its dates and not
  outside them.
- Order: after the current feature work (Mike, 7 December: "testing right away after current feature"), and on the
  preview by 17 December at the latest.

## Left to the builder

The exact storage of the Christmas level (a date window in planOf vs a record per account), how the reminder finds
the accounts (cloud files and no other Cloud Saves), the card's layout, the snow's look.
