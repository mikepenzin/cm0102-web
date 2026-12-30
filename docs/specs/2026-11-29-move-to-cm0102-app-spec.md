# The move to cm0102.app

The page moves from `cm0102-web.fly.dev` (the old address) to `cm0102.app` (the new one) with no player losing a
save. A browser keeps a site's data per address, so saved games, data sets, tactics and the page's settings in the
browser stay at the old address until they are moved. The old address keeps working through the notice period, and
the move is one button.

Status: approved by Mike (29 November 2026: three months of both, then two of the card only); built (move.js, move-check).

## Timeline

| When | What |
| --- | --- |
| Day 0 (the switch) | `cm0102.app` serves the site. Both addresses work. The old address shows the move card. New links, the Google sign-in and emails use the new address. |
| Day 0 to month 3 | The notice period. The old address works as now, with the card. |
| Month 3 | The old address stops running the game: it shows only the card and Move my saves (and Download all), so the saves left there can still go. |
| After month 5 | The old address only sends visitors to the new one. Saves still left in a browser there stay in that browser (the page cannot reach them any more); the README says so. |

The card names the last day the old address runs the game from the start. The day of the switch is set by
`CM_MOVE_DATE` (YYYY-MM-DD) and the dates of the other steps follow from it (`CM_MOVE_TO`, else `CM_PUBLIC_URL`, is
the new address; `CM_MOVE_OLD`, else the fly.dev address, the old ones).

## On the old address

- A card, over the start box: "We've moved to cm0102.app. Your saves in this browser stay here until you move them:
  one click moves them, and nothing leaves your device for our server." Buttons: **Move my saves**, **Later**.
  Later hides it for a day; it comes back. It sits above the start box (and above the game, until Later).
- A player with nothing to move (no saves, data sets or tactics in this browser) gets "We've moved to cm0102.app"
  with **Go there**.
- After a whole move (every record came), the old address says "Your saves are at cm0102.app now" and opens the new
  address at the next visit by itself (with a way back: "Stay here this time", and "Move again"). After a partial move
  it does not: it keeps the card with Move my saves until a move comes through whole.
- When the old address no longer runs the game (month 3 on), the card has **Download all** beside Move my saves: a zip
  of every save, older copy, data set and tactic of this browser, written from the stored files (move.js exportFiles,
  zip.js zipOfBlobs), since Saved games no longer opens there. A failed move's card has it too.

## Move my saves

1. The old page opens the new address in a tab of its own, with `?move=1`.
2. The new page asks the opener for the files (postMessage). Both sides check the other's address: the new page takes
   files only from the old address, and the old page sends only to the new one.
3. The old page sends the records as the browser keeps them (IDBFS's store of the user folder, the vault and its
   parts of 4 MB), one at a time, each answered: a Blob passes without being read, so a 690 MB save does not sit in
   memory twice. With them the page's settings (language, the statistics answer, the tour seen, the colours option, the
   shortlists), each only where the new address has none. The browser's random id for the statistics goes too, so its
   statistics stay one person.
4. The new page writes each record under its key (or its new name, 5), checks a Blob's size, and answers per record.
5. Each file is checked one by one against the new address: one there already with the same size and time is left;
   one there with another size or time is kept, and the moved one gets " (moved)" in its name: nothing is overwritten.
6. At the end both pages say what moved ("12 saves, 2 data sets, 3 tactics", or "Everything was there already").
   The old page keeps its copies: the move copies, it never deletes, and the page offers no deletion. (If a deletion
   is ever offered, it is only of copies the new address answered for, same size, after a whole move.)
7. If a piece fails, the move goes on with the next file and lists the ones that did not move, with Try again and
   Download all (above); the old address then does not open the new one by itself.

A player with Cloud Saves moves like any other: a member can still have saves kept only in this browser (made while
signed out, left in the cloud on this device, too large for the cloud), so every save is checked one by one (5), not
skipped because the account has Cloud Saves. A save the cloud brought to the new address already is left when its
size and time match; otherwise it comes too, as "(moved)".

## Server

- Both addresses are served by the same app (one Fly certificate for `cm0102.app`, the fly.dev one stays).
- `CM_PUBLIC_URL` becomes `https://cm0102.app`: sign-in, links to the admin page, the store's CORS rules (both
  addresses during the notice period).
- Google sign-in: the new address's callback is added in Google's console before the switch; the old one stays until
  month 5. A session cookie is per address: players sign in once on the new address.
- `www.cm0102.app` goes on to `cm0102.app` (`CM_PUBLIC_URL`): the sign-in knows one address.
- The installed app stays tied to the old address (a browser does not move it): the player installs it again from the
  new address (Not yet: a line on the card for an installed app).

## Admin

The Overview gets a Move card once a browser moved: how many browsers moved and how many saves they brought
(`/api/stats/moved`, no id). The old address's visits go on counting under the same people (Not yet: how many visited
the old address without moving).

## Texts

All in the ten languages. The privacy page gets one sentence: "When you move your saves to cm0102.app, they go from
your browser to the new address directly; they do not pass through our server." (for approval).

## Checks

- A browser check with two addresses (two ports on 127.0.0.1): saves, a large save (300 MB), data sets, tactics and
  settings move; a name that is there already gets " (moved)"; a broken piece is listed and Try again moves it; the
  new page refuses files from another address; the old page refuses to send to another address.
- The card: shown, Later hides it for a day, the after-move state opens the new address; a partial move does not.
- After the old address stops running the game, a failed move: Download all on the card gives a zip of the saves.
- The dates: before month 3 the old address runs the game; after it, only the card.

## An iPhone or iPad Home Screen app (30 November 2026)

A Home Screen app on iOS and iPadOS keeps its storage apart from Safari's (WebKit, Safari 17.2: "web apps"), so Move
my saves, which opens the new address in Safari, fills Safari's storage, not a new icon's. A move that went well in
Safari is not enough. So in a Home Screen app (`navigator.standalone`, set only by iOS and iPadOS):
- the old icon's card has no Move my saves. It has Download all (the zip, to Files) and the steps: add the new address
  to the Home Screen from Safari, open the new icon, Saved games, Upload a save…, choose the zip, load the save there
  once; and "Keep this icon until your save opens in the new one". It never opens the new address by itself;
- the new icon, with no save, data set or older copy yet, says once where the saves are and how they come.
An installed app on Android or a computer shares the browser's storage, and Move my saves reaches it.

The zip back (the card's text, wherever Download all is offered): Upload a save… takes its saves and tactics; an older
copy (`backups/`, named `<save>.1.sav`) is unzipped and uploaded on its own, under a name of its own; a data set
(`Databases/`) goes in the tab Databases.

## Before the switch (Mike)

1. Buy `cm0102.app` (and `cm0102.com` to forward, if it is free).
2. `fly certs add cm0102.app` and the two DNS records it prints.
3. In Google's console: the new address's callback (`https://cm0102.app/auth/google/callback`) and origin.
4. On an iPhone: a test career in the old address's Home Screen icon; Download all to Files; the new address added to
   the Home Screen from Safari; in the new icon, Upload a save… and load the career. It must open from the new icon (a
   move in Safari alone is not enough: the icon's storage is its own).
5. Then the switch: set `CM_PUBLIC_URL` and `CM_MOVE_DATE` (YYYY-MM-DD; the server reads only this name), deploy.
