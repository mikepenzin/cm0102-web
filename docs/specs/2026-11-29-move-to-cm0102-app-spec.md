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
- After a move, the old address says "Your saves are at cm0102.app now" and opens the new address at the next visit
  by itself (with a way back for a month: "Stay here this time").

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
5. A file that is there already (same name) is kept, and the moved one gets " (moved)" in its name: nothing is
   overwritten.
6. At the end both pages say what moved ("12 saves, 2 data sets, 3 tactics"). The old page keeps its copies: the move
   copies, it never deletes; the copies go when the player clears the site's data of the old address.
7. If a piece fails, the move goes on with the next file and lists the ones that did not move, with Try again and
   the fallback: Download all here, then Upload on the new page.

A player with Cloud Saves needs no move for the saves (they come from the cloud at the sign-in on the new address);
the card still moves the settings and any data set or tactic kept only in the browser.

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
- The card: shown, Later hides it for a day, the after-move state opens the new address.
- The dates: before month 3 the old address runs the game; after it, only the card.

## Before the switch (Mike)

1. Buy `cm0102.app` (and `cm0102.com` to forward, if it is free).
2. `fly certs add cm0102.app` and the two DNS records it prints.
3. In Google's console: the new address's callback (`https://cm0102.app/auth/google/callback`) and origin.
4. Then the switch: set `CM_PUBLIC_URL` and `CM_MOVE_FROM`, deploy.
