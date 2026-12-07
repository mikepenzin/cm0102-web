# Create your own club: mockups for the owner (7 December 2026)

The page itself (stand-in engine, a data set open in Squad Hub), with each step's proposed content put into the new
tabs' place, so the look is the page's own. Desktop 1280x820 and phone 400x820, deviceScaleFactor 2. Content from the
game's own data: the clubs of the English Third Division, and a Professional squad made by `clubgen.js` (part 2) for
Exeter City's place. Made by `web/test/ownclub-mockups.mjs`. Nothing here is built yet.

Squad Hub on a data set gets two tabs beside Players: **Create club** and **Create player**, each with the Early
access badge on its panel (Club Legends first, one key `own-club` for both).

| Step | Desktop | Phone |
|---|---|---|
| 1. Pick a nation, a league and the club whose place yours takes (key clubs greyed: "The game itself looks for this club: it cannot be replaced") | `1-pick-club-desktop.png` | `1-pick-club-phone.png`, `1b-pick-club-phone.png` |
| 2. Your club: names, ground and capacity, kits, reputation, cash (with the game's limit), status | `2-club-details-desktop.png` | `2-club-details-phone.png` |
| 3. Club style: four styles measured against the league, squad size 16 to 30, Make the squad | `3-style-desktop.png` | `3-style-phone.png` |
| 4. The squad: ↻ makes one player again, Make the whole squad again; a player opens in the player editor as it is, with a line on CA and attributes | `4-squad-desktop.png` | `4-squad-phone.png`, `4b-squad-player-phone.png` |
| 5. Create player: the player editor's new-player form (names, birth, nation, club: any club or none, CA and PA up to 200, positions, attributes) | `5-create-player-desktop.png` | `5-create-player-phone.png`, `5b-create-player-list-phone.png` |

Then Save the data set (the bar's Save, as for any edit of a data set), and Use it for a new game.
