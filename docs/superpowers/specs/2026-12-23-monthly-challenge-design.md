# The monthly challenge: design

A page of design, no code. The idea: `docs/features/ideas/monthly-challenge/README.md`. The picture: `docs/research/mockups/2026-12-23-monthly-challenge.html`.

**In short:** each month one task that a player can finish in one season of the game. The browser reads the save and sends eight small
facts, never the save. The page lists everybody who did it, the best first. There is no prize, because a save can't prove that nobody
helped it along.

## The rules a player sees

> **December: up from the Conference.** Take a club of the English Conference and win promotion in your first season. Most points
> leads. Start a new game this month, and send your result by 3 January.

- One season, not three. Three seasons don't fit into a month for most players, and then the list stays empty.
- A career begun in the month, with the task's league, and its first season. Any database, any settings.
- One result a player a month. A better one replaces it.
- Changes in Squad Hub are not allowed. The player confirms it with a tick before sending: "I changed nothing in Squad Hub".

The first four months, each checked by the same facts: up from the Conference (points); champions with a club promoted last season (points);
a national cup with a club outside the top division (round by round); a league season without a defeat (wins).

## Where it is

At the top of the tab **Careers** in Saved games, one row. No new button, no new tab: Careers already lists every career with its seasons, and
the challenge is one of them. The row opens to the task, the player's own result and the list. A finished season that fits
shows "Send my result" there. Angular, like the rest of the tab. features.js `monthly-challenge`, Club Legends first.

## How a result is proven

The Career diary already reads each finished season out of the save (`web/diary.js`, `web/career.js`). The check is a pure function over it.

| Claim | Proof in the save | How strong |
| --- | --- | --- |
| This club, league, place and points | The final table, and the club's own matches must add up to its row | Strong against a changed table |
| The same season was not sent by two players | The mark of a season is a hash of the whole final table. No two games end alike, so a mark counts once | Strong |
| It was the career's first season | No finish before it in the manager's history | Good |
| Begun this month | Nothing: a save holds no real date. The diary knows the day it first saw the season, by this browser's clock | Weak |
| Nothing was changed in Squad Hub or another editor | Nothing: a better player looks like any other player | None |

So it is a game of honour, and the page says so in one line over the list: "Results come from the players' own saves. We can't see changes
made to a save." The admin page can take a result off the list. Sending the whole save (27 to 690 MB) would not change the last two rows.

## The least the server needs

One file for a player and a month, `challenge/2026-12/<account id>.json`, about 250 bytes:

`{ shown, mark, club, league, season, place, points, day }`

- `shown` is the first name and the first letter of the last name, as in the draw, or "A player". The player chooses, and the default is "A player".
- No email, no save, no manager's name, no country, no notes. You need to be signed in to send, not to look.
- `GET /api/challenge` gives the month's task and list, `PUT` sends one's own result, `DELETE` takes it back. The server checks the bounds (points
  that the place and matches allow, the league of the task, the month, a mark seen once).
- Delete account deletes the files too (`deletionSteps`). A month's names go after 12 months, and only the number of results stays.

## What it costs

- **Money:** nothing new. 1,000 players a month are 250 kB in the store we have. The list is one answer, kept in memory for five minutes. No emails.
- **Work:** the check and its tests, the row and list in Careers, the server's three routes, the month's task on the admin page, about 40
  texts in ten languages, a paragraph in the privacy page.
- **Each month:** choose the next task. If nobody does, the page takes the next of the four in turn.

## Needs the owner

1. The new paragraph on the privacy page (a public first name and result, by the player's choice).
2. No prize. With one, a game of honour becomes unfair, and the rules of the draw (age, Italy) would apply here too.
3. Whether a challenge is worth it before Milestones: those need no server and use the same check.

I recommend yes to 1 and 2, and Milestones first: the challenge's check then exists already, and only the list is left to build.
