# The engine rows of slice 5: Coppa Italia, KNVB Cup, Belgian Cup (0.7.4, items C01, C02, C04)

The rows are in `tools/seasons/cup_formats/ita.tsv`, `hol.tsv` and `bel.tsv`. The engine and the row format: `2026-12-01-format-shapes.md`, section "The cup engine". Each row comes from the `clubs` and `format` columns of the rules table rows named below (`docs/research/rules-0.6.0/ita.tsv`, `hol.tsv`, `bel.tsv`); each rules row holds its sources (Wikipedia season pages of the cup, transfermarkt, the federations' rules). The round count and the round of entry of the top clubs come from those texts. Where a text gives only a total, the split of the early rounds is an inference: it is the knockout of that total with the top clubs entering where the text says, and it is marked "(inference)".

A season with no row of its own takes the latest row before it (Q248). 2027/28 has no announced format for any of the three cups, so it plays the 2026/27 row (inference: no announced change).

## Coppa Italia (`ita_cup`, C01)

| Row | Rules rows | Text | Rounds | Entry |
|---|---|---|---|---|
| 2005 | ita-81, ita-98 | 72 clubs; rounds 1 to 3 one match; round of 16 to the final two legs | 7 | 64, 0, 0, 8: the 64 clubs below the top eight of Serie A in round 1, the top eight in the round of 16 (inference from the total) |
| 2007 | ita-115 | 42 clubs (Serie A and B); early rounds one match; round of 16 to the semi-finals two legs; one-match final | 7 | 20, 6, 8, 8 (inference: three early rounds, the top eight in the round of 16) |
| 2008 | ita-132 to ita-336 | 78 clubs (20 A, 22 B, 27 Lega Pro, 9 Serie D); rounds 1 to 4, round of 16 and quarter-finals one match; semi-finals two legs; one-match final | 8 | 36 (Lega Pro and Serie D), 22 (Serie B), 12 (Serie A 9 to 20), 0, 8 (Serie A 1 to 8) |
| 2021 | ita-353 to ita-387 | 44 clubs (20 A, 20 B, 4 Serie C); preliminary round, rounds 1 and 2, round of 16 and quarter-finals one match; semi-finals two legs; one-match final | 7 | 8 (4 Serie C, 4 Serie B), 28, 0, 8 (the top eight) |
| 2024 | ita-404 to ita-455 | as 2021; before the semi-finals a draw goes straight to penalties | 7 | as 2021 |

2018/19 had 19 Serie B clubs (ita-302); the row keeps the 78 of the other seasons, and the class's list fills the place with the next Italian club.

## KNVB Cup (`hol_cup`, C02)

Every season: single matches with extra time and penalties, except the two-leg final of 2009/10. The main draw counts are the `format` texts. A main draw of N clubs with no qualifying round is a first round of 2 × (N − 64) clubs and a second round of 64 (inference from the total). The professional clubs are the strongest clubs, so they enter last.

| Row | Rules rows | Text | Rounds | Entry |
|---|---|---|---|---|
| 2003 | hol-bel-31 | 88 clubs | 7 | 48, 40 |
| 2004 | hol-bel-44 | 85 | 7 | 42, 43 |
| 2005 | hol-bel-57 | one qualifying match, then 86 | 8 | 2, 43, 42 |
| 2006 | hol-bel-70 | 88 | 7 | 48, 40 |
| 2007 | hol-bel-83 | 87 | 7 | 46, 41 |
| 2008 | hol-bel-96 | 88 | 7 | 48, 40 |
| 2009 | hol-bel-109 | 88; the final over two legs | 7 | 48, 40 |
| 2010 | hol-bel-122 | 93; round 1 of 4 amateur clubs, round 2 of 54 amateur clubs, the professional clubs from round 3 | 8 | 2, 55, 36 |
| 2011 | hol-bel-135, hol-bel-148 | 92; 56 amateur clubs in round 1, the professional clubs from round 2 | 7 | 56, 36 |
| 2013 | hol-bel-161 | 82 | 7 | 36, 46 |
| 2014 | hol-bel-174, hol-bel-187 | 85 | 7 | 42, 43 |
| 2016 | hol-bel-200 to hol-bel-226 | two amateur qualifying rounds, then a main draw of 64; 103 clubs in all | 8 | 38, 21, 44 |
| 2019 | hol-bel-239 | 106 clubs; main draw of 60, the 4 clubs in a European group stage from round 2 | 8 | 52, 14, 36, 4 |
| 2020 | hol-bel-252 | 110 clubs; main draw of 60, 4 from round 2 | 8 | 60, 10, 36, 4 |
| 2021 | hol-bel-265 | 90 clubs; main draw of 59, 5 from round 2 | 8 | 22, 29, 34, 5 |
| 2022 | hol-bel-278 | 86 clubs; main draw of 59, 5 from round 2 | 8 | 14, 33, 34, 5 |
| 2023 | hol-bel-291 | 110 clubs; main draw of 59, 5 from round 2 | 8 | 62, 9, 34, 5 |
| 2024 | hol-bel-304 to hol-bel-330 | 110 clubs; main draw of 58 (52 in round 1, 6 from round 2); qualifying: 64 clubs in the first round, 40 in the second | 8 | 64, 8, 32, 6 |

- 2010/11: the text's three parts (4 + 54 + 36) make 94, not 93. The row keeps the total of 93 and the entry of the professional clubs in round 3: round 1 of 2 clubs, round 2 of 56, round 3 of 64 (inference).
- The qualifying rounds from 2016/17: the second qualifying round holds 40 clubs (the 2026/27 text, hol-bel-330), whose 20 winners go to the main draw. The other seasons keep that shape (inference); the first round takes the rest of the total.
- 2020/21: the amateur clubs left the cup in November 2020 (hol-bel-252). The game plays the cup as drawn.
- The game holds fewer Dutch clubs than the real cups of 2016/17 on: the 2025 data hold 88 Dutch clubs with 15 players or more (run `run-logs/0.7.4-s05/formats1`, "a knockout of 8 rounds, 88 clubs (the row: 110)"). The engine then makes the first qualifying round smaller (`season_cup_engine_fit`): the rounds and the rounds in which the strong clubs enter stay. The missing clubs are amateur clubs of divisions that the game does not hold, as the Belgian provincial clubs below (lead decision of slice 5). The engine's log line names the count.

## Belgian Cup (`bel_fa_cup`, C04)

The real cup holds 286 to 356 clubs, 140 to 224 of them from the provincial divisions (item C04). The game holds no provincial division: `BelFaCup::collect_entrants` 0x41d8d0 fills 112 places from the Belgian divisions and a pool of lower clubs (at most 150, 0x41d9be). So the engine keeps the 112 clubs and plays the real rounds: the round count, the round in which the top flight enters and the type of each round. The real entrant count needs the provincial divisions, which are out of scope (L1, items O15 to O30: no new divisions). So item C04 has the status "accepted: outside the game" (L5), with the provincial divisions named, and so has C02 for the Dutch amateur clubs. The check still compares their rounds: a row whose rounds match counts as ok, and only a difference is listed as accepted.

| Row | Rules rows | Text | Rounds | Entry |
|---|---|---|---|---|
| 2012 | hol-bel-155 to hol-bel-181 | single-match early rounds; quarter-finals and semi-finals two legs; one-match final; top flight in round 6 (last 32) | 10 | 32, 16, 16, 16, 16, 16: the 16 strongest clubs in round 6 |
| 2015 | hol-bel-194 to hol-bel-246 | ten rounds; single matches except the two-leg semi-finals; rounds 1 to 3 straight to penalties | 10 | as 2012 |
| 2020 | hol-bel-259 | a preliminary round and ten rounds, all single matches; extra time from round 4 | 11 | 32, 16, 16, 0, 8, 24, 16: the top 16 in round 6 after the preliminary round (the seventh) |
| 2021 | hol-bel-272 | as 2020 with two-leg semi-finals | 11 | as 2020 |
| 2022 | hol-bel-285 | single matches except the two-leg semi-finals; rounds 1 to 3 straight to penalties; Pro League in round 6 (last 32) | 10 | as 2012 |
| 2023 | hol-bel-298, hol-bel-311 | as 2022, rounds 1 to 4 straight to penalties | 10 | as 2012 |
| 2025 | hol-bel-324 | as 2022 | 10 | as 2012 |
| 2026 | hol-bel-337 | as 2022; two Pro League clubs in round 6, the other 16 in round 7 (last 32) | 11 | 20, 6, 8, 8, 52, 2, 16 |

The split of the rounds before the top flight enters is an inference from the 112 clubs. The rounds in which the strong clubs enter and the round counts are the texts'. The 2002 row (8 rounds, the class's) stays for 2002/03 to 2011/12, outside C04: the texts of those seasons put the top flight in round 6 too, which a later slice can add.
