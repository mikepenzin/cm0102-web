# The monthly draw: a month of Club Legend

Each month the site draws one signed-in player who joined the draw and gives that account a month of Club Legend
(about $10, the price of the level). The draw brings players to sign in, shows them what Club Legend gives, and may turn
some into members. It runs by itself; an admin can pause it.

Status: approved by Mike (29 November 2026: paying Club Legends not drawn, 18 or older, the first draw on 1 December 2026 for November); built (draw.mjs, draw-check). Decided with Mike: the prize, the 1st of each month, join once
and stay in, Italy left out, emails from the site, automatic with a stop, its use and its conversions in the admin page.

## For players

- **The card** (everyone, in the corner of the page, once a month in a browser until the player joins; and a line in Account): "Win a month of Club Legend: one player each month, drawn
  on the 1st." Signed out: **Sign in to join** (the account dialog). Signed in, not joined: **Join the draw**. Joined:
  "You're in the draw on 1 January · 143 players". Last month's winner under it: "December's winner: Mike P." The
  banner goes when the draw is paused.
- **Join the draw** (a small dialog, once):
  - "I don't live in Italy" (needed), with why: Italian law asks for an authorisation for prize draws that the site
    does not have (no country is asked or kept: Mike, 29 November 2026);
  - "Show my first name and the first letter of my last name if I win" (needed to join: the winner is announced);
  - "I am 18 or older" (needed);
  - "Send me news of the site by email (new seasons, new features, the draw)" (not needed; off by default);
  - the rules (link to `/draw-rules`), and **Join**.
  Joining once keeps the player in every month; **Leave the draw** in Account takes them out.
- **The winner**: the account has Club Legend at once, for 30 days. At their next visit a card: "You won the draw:
  a month of Club Legend" with what it gives (early access, Cloud Saves, the full Scout) and **See what's new**. An
  email says the same. 5 days before the end, an email and a line in Account: "Your month of Club Legend ends on 3
  February. Keep it: Become a member." After it, the account is as before.
- **Who can win**: signed-in accounts that joined (saying they do not live in Italy), and did not win in the last 12 months. A player
  who already pays for Club Legend is not drawn (the prize gives them nothing), nor an admin (not open to us); a Club Legend an admin gave can win (Mike, 30 November 2026). A plan that could not be read makes the draw wait an hour. A paying Squad Player can win: the
  month is Club Legend for them, then back to Squad Player.

## The draw

- On the 1st of each month, from 00:05 UTC, the server holds that month's draw (Mike, 30 November 2026: named for the month it is held in, the December 2026 draw on 1 December; its record stays under the month before, draws/2026-11.json): the accounts in the draw at that
  moment that can win (above). One winner, picked with the server's random generator (crypto). The record of the draw
  (`draws/<YYYY-MM>.json` in the store): the time, the number of entries, a SHA-256 of the sorted list of entries, the
  winner's id and shown name, the prize's dates. It is written only if no record of that month is there (the two
  machines of Fly each try; the store's conditional write lets one win), so a month is drawn once. A server down on the
  1st draws when it starts.
- **The prize** is a record of its own (`prizes/<id>.json`: level, from, until, the month): the account's level is the
  highest of what it pays, what an admin gave, and a prize that runs. A gift given by an admin stays as it was.
- **No entries** that can win: the month is recorded as "no winner".

## Admin: the Draw tab

- **On / Paused** (paused: no draw on the 1st, the banner goes, joining stays possible) and **Skip this month**.
- This month: the entries (how many, and the list: email, joined on, news yes/no), the day of the draw.
- Past draws, one row each: the month, entries, the winner, the prize's dates, and:
  - **use** in the prize month: days the page was opened signed in, saves sent to the cloud, early-access databases
    taken, Scout searches (the server counts these for each account: they are the service, not the opt-in statistics);
  - **conversion**: became a paying member in the prize month or the 60 days after (and at which level), from
    the memberships the server is told of;
- over all months: entries per month, new accounts per month since the draw began, and the share of winners who paid.
- **Draw now** for a month not drawn (a test, or after a pause), with a confirm.

## Emails (Resend)

From `draw@cm0102.app`, by Resend's API (free up to 3,000 a month). Mike: an account on resend.com, the domain
`cm0102.app` added there, its DNS records (on the subdomain `send.cm0102.app`, so they do not touch the domain's own
mail) put in Namecheap, and its key in Fly (`RESEND_API_KEY`). Without the key the draw runs and nothing is sent.
- To the winner: "You won a month of Club Legend" (on the draw), "Your month ends on …" (5 days before).
- News, to accounts that ticked the box only (Not yet: the sending of news and its one-click unsubscribe; the box is
  kept with the entry, and the admin's tab lists it).
- In the player's language (the page's language when they joined), as plain text and simple HTML.

## Texts and pages

- All the page's texts in the ten languages; the emails too.
- `/draw-rules`, English and binding (for Mike's approval): who runs it, who can join (signed in, 18 or the age of
  majority, not in Italy, not Mike's household), free to join, no purchase, the prize (one month of Club Legend, no cash
  value, not transferable), the dates, how the winner is drawn and told, the winner's shown name, a winner who does not
  want it, the right to pause or end the draw, the law.
- The privacy page: the draw's data (the answers when joining, the draws' records), the emails and their address, the
  counts of use for the draw's report (for Mike's approval).
- Club Legends first: the draw is for everyone (an exception: it is how players come to see Club Legend).

## Server

`draw.mjs`: the entries (`draw/entries/<id>.json`), the draws, the prizes, the counts of use, the schedule (a check
each hour), the emails (`mail.mjs`, Resend); routes `/api/draw` (the banner's state), `/api/draw/join`,
`/api/draw/leave`, `/api/admin/draw` (the tab, On/Paused, Skip, Draw now), `/unsubscribe`. cloud.mjs: the prize in the
account's level.

## Checks

- Unit: who can win (Italy, last year's winners, paying Club Legends), one draw a month with two servers at once, the
  prize's level and its end, an admin's gift kept, the counts of use, the email texts, the unsubscribe link.
- Browser (draw-check): the banner signed out, signed in, joined; Join (the three boxes needed); the
  admin tab, Draw now, the winner's card and level, Paused.

## Before it starts (Mike)

1. Approve this spec, then `/draw-rules` and the privacy sentences.
2. Resend: account, domain, DNS records, `RESEND_API_KEY` in Fly.
3. The first draw: the December 2026 draw, on 1 December 2026 (`CM_DRAW_FIRST=2026-11`, the default: the record's month).
