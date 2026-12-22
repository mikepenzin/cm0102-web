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
