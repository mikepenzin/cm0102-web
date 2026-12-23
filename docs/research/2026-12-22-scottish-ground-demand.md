# The ground a club needs in the top division of Scotland (22 December 2026)

From the patch list (docs/features/patcher/exe-fixes and rules-competitions), as a change of our own; nothing of the
patcher is copied. Part of the owner's "Implement all patches features" of 22
December 2026: the real rule per season, with changing rules on only. The owner is asked about it before the main
site gets it.

## The real rule

| A club that goes up in the summer of | Needs | Sources |
|---|---|---|
| to 2004 | 10,000 seats | [1], [2]: Falkirk stayed down in 2003 for its ground; Inverness went up in 2004 by sharing Pittodrie |
| 2005 to 2017 | 6,000 seats | [2], [3], [4]: the clubs voted for it in 2004, for the season 2005/06; Hamilton added seats in 2008 to reach 6,000 [5]. For 2014 to 2017 see below |
| from 2018 | the Scottish FA's Bronze standard: 500 covered places, standing allowed | [6], [7], [8] |

**Not settled: the first season of the last row.** The oldest rules of the SPFL that could be read are those of 8
October 2018, season 2018/19: rule D4.4.1 asks the Bronze standard of clubs in the Premiership and the Championship. A
list of events on Wikipedia also puts the end of the 6,000 in 2018, but names no source [9]. Two posts in fan forums say
that it ended when the SPFL was founded in 2013; those were seen only in search results. So 2018 is the first season
that is proved, and the table takes it. If a source shows 2013 or 2014, change one line in season_sco_ground_rules.c.

The columns of the licensing manual are easy to mix up: Gold is 6,000 covered seats, Silver 1,000 covered seats, Bronze
500 covered places (from 2025 at least 100 of them seats [8]), Entry 100 covered places.

1. https://en.wikipedia.org/wiki/Scottish_Premier_League (Promotion and relegation)
2. https://en.wikipedia.org/wiki/List_of_Scottish_Premier_League_stadiums
3. https://www.dundeeunitedfc.co.uk/news/1520/SCOTTISH-PREMIER-LEAGUE-PRESS-RELEASE.html (the league's statement of
   2004, "for season 2005-06"; read through a search result, the page itself refuses a direct read)
4. https://en.wikipedia.org/wiki/Caledonian_Stadium ("for 2005/06"; through a search result)
5. https://en.wikipedia.org/wiki/New_Douglas_Park
6. Rules and Regulations of the SPFL, 8 October 2018, rule D4.4.1:
   https://spfl.co.uk/cms-content/images/shares/pdfs/Rules%20and%20Regulations%20SPFL%208_10_2018.pdf (the rules of
   July 2026 say the same)
7. Scottish FA club licensing manual 2018, 5.13 Spectator Areas:
   https://www.scottishfa.co.uk/media/2881/scottish-fa-club-licensing-manual-2018.pdf
8. The manual of 2024, the same section: https://www.scottishfa.co.uk/media/11172/sfa-club-licensing-manual-2024.pdf
9. https://en.wikipedia.org/wiki/Timeline_of_Scottish_football, 2018 (no source given there)

## In the game

The original refuses nobody. `League::move_club_to_division` 0x6830b0 builds the ground of a club that goes up to a first
tier up to the numbers of the competition object (+0xe2 places, +0xe4 seats; `ScoPrm` writes 10,000 in both at 0x7f0bc0)
at once, and the club pays (0x599e00, 0x59a2df to 0x59a302).

With changing rules on `season_sco_ground.c` asks what the year asks:

- to 2004: the original's own step, 10,000;
- 2005 to 2017: 6,000 seats, and a larger ground makes each of its places a seat;
- from 2018: nothing for a ground of 500 places or more, which stays as it is; a smaller one gets 500 seats. The game
  does not know which places are covered. No club in the played games was that small.

A lower number alone was not enough: 0x599e00 adds the missing seats as new places and then a seat for every standing
place too, so in a played game Forfar Athletic (8,732 places, 739 seats) came out with 21,986 places at a demand of
6,000. From 2005 the new seats take the place of the terraces (8,732 seats for Forfar), and no ground gets smaller. The
original's step keeps that fault up to 2004 (Stenhousemuir, 2,654 places: 11,728) and with changing rules off.

Nothing is saved. A shared ground (Inverness 2004/05, Gretna 2007/08) is not played.
