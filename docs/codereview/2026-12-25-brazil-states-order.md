# F184: clubs of Série A, B and C first in the state championships (claude/brazil-states-order)

## Head `af9fdd36`

Against main `351b5587`. **READY, no finding.** It answers C542 (2026-12-25-brazil-states-2001.md) in the order that the orchestrator set.

### The table (changing rules on, my season databases, 3.9.68 for the years that have none)

`bra_states_run.py --places 2001-2025 --databases …`: PASS. "Gets" and "gives up" are for the edition of the start year.

| Start | Data | State | Gets a place | Gives it up |
|---|---|---|---|---|
| 2006 | the 2006 database that I have | AL | Associação Atlética Coruripe (Série C) | Sport Club Penedense |
| 2007 | November 2007 | AL | Associação Atlética Coruripe (Série C) | Sport Club Penedense |
| 2014 | October 2014 | MA | Sampaio Corrêa (Série B) | Moto Club de São Luís |
| 2020 | November 2020 | AM | Manaus Futebol Clube (Série C) | Atlético Clíper Clube |
| 2003, 2005, 2010, 2012, 2017, 2019, 2021, 2022, 2023, 2024, 2025 | that year's | | no change | |
| 2001, 2002, 2004, 2008, 2009, 2011, 2013, 2015, 2016, 2018 | 3.9.68 | | no change | |

Both named cases are in it. After it no club of Série A to C is out while a club of no division is in, in any state and start year.
I have no season database for the ten years of the last row, so for them the table says nothing about a player with that year's database.

### Careers played on

| Run | Result |
|---|---|
| 2006 to 2011, rules on | ok. Coruripe also gets its place in the edition of 2007 (the Alagoano of eight clubs); from 2008 it has one without the change |
| 2014 to 2019, rules on | ok. Only the edition of 2014 changes; Sampaio Corrêa has its place in 2015 to 2020 without the change |
| 2014 to 2016, rules off | ok |
| 2020 to 2022, rules on | only the edition of 2020 changes. The script says FAIL for the Capixaba of 2021 ("9 distinct"): the November 2020 database holds two clubs with the name Real Noroeste Capixaba Futebol Clube, and the check counts names. Not a fault of the game or of this branch |
| 2021 to 2024, rules on | ok, no change |
| **An old career**: main 351b5587 from 2014, saved after 215 days (February 2015, the Maranhense under way), 25 days on in main and in this branch | the same save, md5 bab0751e2a: the championship under way keeps its clubs |
| the same save, 760 days on in this branch | the editions of 2016 and 2017 are picked with the new order, code 0 |
| 2010, a start where no club moves, 240 days over the pick of January 2011, main and this branch | the same save, md5 4fd444193d |

No fault, no access out of a block, no message box. CI is green on this head.

### Read

`season_bra_pick_places` keeps the count and the order of the list, so where the same clubs play nothing changes. In Ceará the clubs that
went down in the last edition stay at the end (season_bra_champ.c), so a club of Série A to C that went down there still sits out a year for
a club of no division; the log line does not count it. That is relegation, as before the change.

### What can a player no longer see or do?

Three clubs lose the state championship of one edition (two for Penedense): Penedense 2006 and 2007, Moto Club 2014, Atlético Clíper 2020.
It is what the order asks for.
