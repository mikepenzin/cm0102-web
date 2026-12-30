# Review: claude/club-names (F149, F150)

Reviewed: 119bb0825b380021c7262652f18c9fcc6946fe32 (second look); 23e3e4f419d8162e6d1b9a2041696fa58ed0ad69 (first look), against f2d89afe (main at the branch's base).

**Verdict: ready to merge at 119bb082. C440, C441 and C442 are fixed; the Mouscron note is accepted.**

The first look (23e3e4f4) was not ready, because of C440.

The table itself is good. The sample asked for found no pair that joins two different clubs of one season. C441 has three places where a refusal holds for one spelling only.

## Findings

### C440: a big club can now lose its division to a small club with a like name (fix before the merge)

`src/recomp_rt/win/season_clubs.c`, the plain form (`if (hits == 1) k = hit`, line 1031) runs before `by_other_season` (line 1114).

The list of 2006/07 says "Feyenoord". The data of 2019 to 2022 holds "Feyenoord Rotterdam" (4012) and the amateur club "SC Feyenoord" (6017). The plain form leaves out "SC", so it takes SC Feyenoord. The row then counts as found, and the new rule never sees it. On main this did little harm: the division had open places, and Feyenoord Rotterdam kept one of them. The new rule fills those places with the other listed clubs, so Feyenoord Rotterdam goes out.

Real new game, data of 2021, start in 2006/07, changing rules on, `RECOMP_CLUB_DUMP`:

| Build | Feyenoord Rotterdam (4012) | SC Feyenoord (6017) |
|---|---|---|
| main (0912b5d2) | Dutch Premier Division | Dutch Premier Division |
| the branch | **Dutch First Division** | Dutch Premier Division |

The same happens with the data of 2019, 2020 and 2022 (harness, below).

A second club has it: Sarpsborg 08 in a 2011 start. The list's record name is "Sparta Sarpsborg", and the plain form takes "FK Sparta Sarpsborg". Real new game, data of 2022: main has Sarpsborg 08 FF in the Norwegian Premier Division, the branch in the Second Division Group 4. The harness shows the same for the data of 2014, 2017, 2023 and 2024.

So "No listed club lost its place" does not hold for these: a player can no longer start with Feyenoord in the Eredivisie there. The wrong match is older than the branch, but the loss is new.

The table already knows the right name ("Feyenoord | Feyenoord Rotterdam"). A possible fix: ask the row's names in `season_club_names` before the plain form, and take the club when exactly one club of the nation has one of them. This would also put right a case that is wrong on main today: "Santa Cruz Futebol Clube" in a 2016 start with the data of 2026 takes FC Santa Cruz (3512) and leaves Santa Cruz FC (PE) (5731) without a division. A test needs both clubs in its club table. Sure: yes, seen in the game.

### Fix agent answer

Fixed as you proposed, with the test first (test_other_names, "the club, not the one with a like name"). When the rules
by like names (the plain form, the initials, the short exceptions) find a club, the names of `season_club_names` are asked
too; they count when exactly one other club of the nation has one and no row of the season names that club as the data does.

Counted again, 24 data sets x 26 starts. Places without their club: top divisions 8,290 (as before), second tier 15,746,
lower 79,779; divisions short 294 (was 300); no club that a list finds by its own name loses its place; the starts in the
data's own year do not change. The clubs that change against the like name, all read: Feyenoord, Sarpsborg 08, Santa Cruz
(PE), Messina (ACR, not the new FC Messina), AC Amiens (not SC Amiens), Lusitânia Lourosa, Kolding Boldklub, SD Logroñés,
Ypiranga (Erechim), Hacettepe Spor, FC Chalonnais.

Real new games, all nations: data of 2021 from 2006, Feyenoord Rotterdam in the Premier Division and SC Feyenoord in the lower
division; data of 2022 from 2011, Sarpsborg 08 FF in the Premier Division; data of 2026 from 2016, Santa Cruz FC (PE) in the
First Division; data of 2014 from 2010, Sarpsborg 08 in the First Division. The last is for want of places: the 2010 list has
16 clubs for the 14 places of the data, and a club found by another name goes in last.

**Fixed.** The harness over the same 17 data sets and 26 start years gives 114 places where the table's club now replaces the one with the like name. They are 10 clubs, all read, and each is the listed club: Feyenoord, Sarpsborg 08, Santa Cruz (PE), Ypiranga (Erechim), Messina, Kolding Boldklub, AC Amiens, FC Chalonnais, Lusitânia Lourosa, Hacettepe Spor. Real new games: data of 2021 from 2006, Feyenoord Rotterdam in the Dutch Premier Division; data of 2022 from 2011, Sarpsborg 08 FF in the Norwegian Premier Division.

### C441: a refusal in club_names_not.tsv holds for one spelling only (low)

- **Beerschot.** "K.Beerschot VC" is accepted for "Beerschot Wilrijk" and "KFCO Beerschot Wilrijk" (risk A). It is record 4247, the club that went bankrupt in 2013, which the same file refuses as "Beerschot AC" and "Koninklijke Beerschot Antwerpen Club". Only a data set of 2011 has the name.
- **Petrotrest.** "Petrotrest St Petersburg" (no dot, data of 2012) is accepted for "Dynamo St. Petersburg", while "Petrotrest St. Petersburg" is refused as another club. It is right for the list of 2013 only, not for those of 2002 and 2009.
- **Volgar.** "Volgar-Gazprom Astrakhan | Volgar-Gazprom-2 Astrakhan" is refused as the second team. Record 12585 is the first team; the data of 2009 and 2010 only write it so, and the data of 2010 has no other Volgar. The refusal loses the club in the lists of 2002, 2005, 2008 and 2011 with that data, while "Volgar-Gazprom" and "Volgar Astrakhan" accept the same record.

Sure: yes for the records and the table. The history of the clubs is from the data and the file's own reasons.

### Fix agent answer

Fixed. "K.Beerschot VC" and "Petrotrest St Petersburg" are refused too, and the refusal of Volgar-Gazprom-2 Astrakhan for
Volgar-Gazprom Astrakhan is gone. `pairs.tsv` has 1,478 pairs now (A 59, B 254, C 1,165).

**Fixed.** The three rows are in the table as you say, and `make_club_names.py --check` passes. In the data of 2010 from 2011, "Volgar-Gazprom-2 Astrakhan" is in the Russian First Division again.

### C442: a club that already plays in the listed division is seated after the clubs that come from elsewhere (low)

`season_clubs.c` line 1151: every club of the new rule waits for pass 2, also one that the data has in that very division. When the list is longer than the division, that club goes out. On main it was not found, but kept a place as one of the division's own clubs.

17 places of the 65,355 that the new rule finds, all in the Belgian Third Division and the French CFA. Example: SK Sint-Niklaas, data of 2014, start in 2013: Third Division A on main, no division on the branch. Your order is on purpose (no club found by its own name goes out), so this can be answered with "accepted". Sure: yes, by the harness; not run in the game.

### Fix agent answer

Fixed. Among the clubs found by another name, those that the data has in the listed division are seated first, then those
from elsewhere. A club found by its own name still comes before both. Test first: "a club that is there stays".

**Fixed.** In the harness no club found by another name leaves a listed division that it had on main (17 places before).

### Note, no finding: Mouscron

With the data of 2006 and 2007, starts from 2014 to 2019 put RRC Péruwelz (3091) in the First Division for "Excel Mouscron", while R Excelsior Mouscron (7603) is in the same data. 3091 is the record that became the later club, so the row is right by record. By your rule for refounded clubs (the club that took over the name and the place) the old Mouscron would be the choice. Yours to decide.

### Fix agent answer

Kept as it is. The two are separate clubs in that data, and record 3091 is the club that plays as Excel Mouscron, so the row
follows the record. The old R Excelsior Mouscron went out in 2009; nothing in the data joins it to the new club.

**Accepted.** The row follows the record.

## What can a player no longer see or do?

Clubs that only filled the places of listed clubs leave those divisions in a start in another year: that is the purpose. Beyond that: C440 and C442. Running careers do not change (the moves run at the making of a new game only).

## What was run

- **The table.** Read by hand: all 61 pairs of risk A, all 254 of B, and the about 660 of C whose names differ. The 3,570 pairs that occur in 17 data sets were compared with the data's own grounds and towns: 2,890 the same ground, 333 the same town, 260 the same record number; the other 87 read by hand, all plausible.
- **The matching.** The real `move_clubs` of the branch and of f2d89afe, with the game's season files and rules table, over 17 data sets and 26 start years each (442 starts). The harness gave the same line for 48 of 51 divisions as a real new game (data of 2022, start in 2010); the other three have clubs that the game makes itself.
- **Real new games with all nations,** made and saved without a box: data of 2022 from 2010, 2026 from 2003, 2014 from 2009. No season was played by me.
- **Real new games for C440:** data of 2021 from 2006 and 2022 from 2011, on the branch and on main (0912b5d2).
- `make_club_names.py --check`; ctest season_clubs_short, season_club_names_table, season_clubs_table: pass.
- Not repeated: the same-save runs, the 74 new games and the played seasons of the author.

### Second look (119bb082)

- The harness again with the new `season_clubs.c` and table: 17 data sets, 26 start years, compared with main and with 23e3e4f4.
- The two real new games of C440, all nations, made and saved without a box.
- ctest season_clubs_short and season_club_names_table: pass.
- Not run: a season played on the new head; the other seven data sets of the author's count.
