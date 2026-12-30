# How the career diary's reads were measured (22 December 2026)

Throwaway scripts behind the tables in `docs/superpowers/specs/2026-12-22-career-diary-design.md`, sections 1 and 3.
Node 22 on a container, stand-in saves (random numbers in the save's layout, sized after
`docs/research/2026-12-07-save-size.md`). **Not a real save, not a browser, not an iPhone.** They read a file from the
disk, so they leave out what the page's own `readBlob` may add: a copy of the whole save when it is still in the
engine's memory (review C229). "Peak" is live memory after a garbage collection, sampled at most every 150 ms while the
file is read, over what Node held before: a real peak is higher. Names were not read.

    cd docs/research/2026-12-22-career-diary-measure
    node gen.mjs 10 /tmp/w10.sav 448                  # seasons, file, size in MB to fill up to (0: none); w1: 1, w30: 30 seasons, no fill
    node --expose-gc today.mjs light /tmp/w10.sav     # today: openSeasons; also open, review (one season), all (every season)
    node --expose-gc look.mjs /tmp/w10.sav            # the diary's automatic look, in pieces
    CMP=1 node --expose-gc today.mjs fall /tmp/w10.sav   # the players of all seasons, in pieces, compared with career.js
                                                      # (with CMP=1 the peak counts career.js too; without it, the reader alone)
    node size.mjs 30                                  # the size of a record

`pieces.mjs` is the prototype of the piece reader. It is not product code: no checks for a damaged save.

## The finished reader (web/savepieces.js)

    node --expose-gc reader.mjs <save> [seasons at a time]   # time and peak memory of each read
    node real.mjs <save> [<save> ...]                        # real saves of one career: marks, facts against career.js, gaps
    node every.mjs <save>                                    # every club as if a manager had it: tables, matches, titles
    node trophies.mjs <repository> <game's Data> <save> ...  # each trophy given to a club against the rows the game added itself

The same stand-in saves, names read too, the same machine; the memory is over what Node held before.

| | 10 seasons, 448 MB | 30 seasons, 510 MB |
|---|---|---|
| Finishes, tables and league titles (an iPhone's look) | 0.4 s, 4 MB | 0.8 s, 4 MB |
| The same with results and cups (a computer's look) | 0.7 s, 11 MB | 1.7 s, 5 MB |
| Players, 3 seasons at a time | 1.1 to 1.3 s each, 4 to 31 MB | 4 s each, 43 to 47 MB |
| Players, 10 seasons at a time | 1 pass | 3.4 s each, 30 to 50 MB |
| Players, all 30 at once | | 5.3 s, 33 MB |

In Chromium's worker on the 448 MB save: the look 0.9 s, the players of 10 seasons 1.6 s, the page never still for more
than 9 ms. Not measured: an iPhone, with the game running.

**Real saves**, made here by the native engine from the clean game files (Arsenal, England only, the manager on
holiday; the saves are not kept): 2002, 36 MB; 2003, 46 MB; a second 2003 played on from the 2002 save with another
seed, and that one five months later, 52 MB. Every fact equals `career.js`; the marks are the same in every save that has
the season, and the second 2003 differs. On 11 July the players' records of the season just ended are not all there yet
(54 of 58 goals in one save; the same season reads as complete in the save of December): that is why a season is read again until 90 days have passed.

**Six nations** (England, Argentina, Norway, Italy, Finland, Japan), 2001 to 2003, `every.mjs`: 658 seasons, every table
whole, no trophy unplaced, 34 titles for 35 league tables (the first half of Argentina's second division has none), each at the
right club. 88 seasons have more
league matches than the table (play-offs), none has fewer. This save showed the two tables a season of Argentina.

**Every nation** (23 December 2026), 2001/02, some to 2003, each played by the native engine: England, Scotland, Wales, Northern
Ireland, Ireland, Belgium, Holland, Germany, France, Spain, Portugal, Italy, Greece, Turkey, Croatia, Poland, Russia, Denmark,
Norway, Sweden, Finland, Argentina, Brazil, the United States, Japan, South Korea and Australia. For each league: the finishes
against the final table, the rows a club has in a season, and `trophies.mjs`: 0 wrong. What is special, by nation:

| Nation | What the save has |
|---|---|
| Argentina | two tables a season, two titles in the first division |
| Brazil | state championships with the year they end in; two tables in one spring in two states |
| Croatia | no finishes when two neighbours of the table are level on points |
| Poland | 2001/02: finishes after the autumn's groups, none in May |
| Turkey | third level: two phases, each with a table and a finish |

All others: one row a club and season, and a finish with the final table's place. Not played: a first season after 2001.
