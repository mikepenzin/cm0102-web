# The move to cm0102.app

The page moves from `cm0102-web.fly.dev` (the old address) to `cm0102.app` (the new one) with no player losing a
save. A browser keeps a site's data per address, so saved games, data sets, tactics and the page's settings in the
browser stay at the old address until they are moved. The old address keeps working through the notice period, and
the move is one button.

Status: draft for Mike's approval (29 November 2026).

## Timeline

| When | What |
| --- | --- |
| Day 0 (the switch) | `cm0102.app` serves the site. Both addresses work. The old address shows the move card. New links, the Google sign-in and emails use the new address. |
| Day 0 to month 4 | The notice period. The old address works as now, with the card. |
| Month 3 | The card says the date the old address stops: "until 1 April 2027". |
| Month 4 | The old address stops running the game: it shows only the card and Move my saves (and Download all), so the saves left there can still go. |
| After month 6 | The old address only sends visitors to the new one. Saves still left in a browser there stay in that browser (the page cannot reach them any more); the README says so. |

The day of the switch is set by `CM_MOVE_FROM` (the date) and the dates of the other steps follow from it; an admin
can change them in Fly's settings.

## On the old address

- A card, over the start box: "We've moved to cm0102.app. Your saves in this browser stay here until you move them:
  one click moves them, and nothing leaves your device for our server." Buttons: **Move my saves**, **Later**.
  Later hides it for a day; it comes back. During the game it is a line in the bar, not a card.
- A player with nothing to move (no saves, data sets or tactics in this browser) gets "We've moved to cm0102.app"
  with **Go there**.
- After a move, the old address says "Your saves are at cm0102.app now" and opens the new address at the next visit
  by itself (with a way back for a month: "Stay here this time").

## Move my saves

1. The old page opens the new address in a tab of its own, with `?move=1`.
2. The new page asks the opener for the files (postMessage). Both sides check the other's address: the new page takes
   files only from the old address, and the old page sends only to the new one.
3. The old page sends, in pieces of 16 MB (a 690 MB save does not sit in memory twice): the saved games and their
   older copies, the data sets, the tactics, and the page's settings (language, the statistics answer, the tour seen,
   the colours option, the shortlist and scout lists). The browser's random id for the statistics goes too, so its
   statistics stay one person.
4. The new page writes each file where it would be (the vault), checks its size and SHA-256, and answers per file.
5. A file that is there already (same name) is kept, and the moved one gets " (moved)" in its name: nothing is
   overwritten.
6. At the end both pages say what moved ("12 saves, 2 data sets, 3 tactics"). The old page keeps its copies: the move
   copies, it never deletes. Help gets **Delete the copies at the old address** on the old page, after a move.
7. If a piece fails, the move goes on with the next file and lists the ones that did not move, with Try again and
   the fallback: Download all here, then Upload on the new page.

A player with Cloud Saves needs no move for the saves (they come from the cloud at the sign-in on the new address);
the card still moves the settings and any data set or tactic kept only in the browser.

## Server

- Both addresses are served by the same app (one Fly certificate for `cm0102.app`, the fly.dev one stays).
- `CM_PUBLIC_URL` becomes `https://cm0102.app`: sign-in, links to the admin page, the store's CORS rules (both
  addresses during the notice period).
- Google sign-in: the new address's callback is added in Google's console before the switch; the old one stays until
  month 6. A session cookie is per address: players sign in once on the new address.
- The installed app: the old address's manifest names the new address (`scope`, `start_url` stay old: a browser does
  not move an installed app by itself). The card on an installed app says "Install it again from cm0102.app" with
  the steps for the device.

## Admin

The Overview gets a Move line: how many browsers moved, how many visited the old address in the last 7 days without
moving, and the saves moved. The old address's visits go on counting under the same people.

## Texts

All in the ten languages. The privacy page gets one sentence: "When you move your saves to cm0102.app, they go from
your browser to the new address directly; they do not pass through our server." (for approval).

## Checks

- A browser check with two addresses (two ports on 127.0.0.1): saves, a large save (300 MB), data sets, tactics and
  settings move; a name that is there already gets " (moved)"; a broken piece is listed and Try again moves it; the
  new page refuses files from another address; the old page refuses to send to another address.
- The card: shown, Later hides it for a day, the after-move state opens the new address.
- The dates: before month 4 the old address runs the game; after it, only the card.

## Before the switch (Mike)

1. Buy `cm0102.app` (and `cm0102.com` to forward, if it is free).
2. `fly certs add cm0102.app` and the two DNS records it prints.
3. In Google's console: the new address's callback (`https://cm0102.app/auth/google/callback`) and origin.
4. Then the switch: set `CM_PUBLIC_URL` and `CM_MOVE_FROM`, deploy.
