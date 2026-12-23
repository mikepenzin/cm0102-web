# Wembley is closed until March 2007 (22 December 2026)

From the patch list (docs/features/patcher/rules-competitions), as a change of our own; nothing of the patcher is
copied. Part of the owner's "Implement all patches features" of 22
December 2026, with changing rules on only. The owner is asked about it before the main site gets it.

## Real life

The new Wembley was handed over on 9 March 2007, had its first match with spectators on 17 March 2007 (a charity match)
and its first official match on 24 March 2007 (England Under-21 v Italy); the FA Cup final of 19 May 2007 was played
there. The League Cup final of February 2007 was still in Cardiff.
Sources: https://en.wikipedia.org/wiki/Wembley_Stadium, https://www.vavel.com/en/data/wembley/bio/ and
https://www.channel4.com/news/articles/sports/wembley%2bfinally%2bopens%2bto%2bthe%2bpublic/311047.html

## In the game

The original closes it to 1 July 2003 (0x85b895: day 1, month 6 counted from 0; older notes say June). With changing
rules on it now opens on 17 March 2007 (`season_wembley.c`, with the addresses). In between, by the original's own code:

- England plays its home matches at grounds in England, a free one for each match;
- the neutral matches of English competitions (the cup finals, the play-off finals, the Community Shield) are at the
  national stadium of Wales, the Millennium Stadium in Cardiff.

Everything that reads the closed state or a nation's stadium: 0x85b820 (the day), 0x85c260 (the ground of a match),
0x85da00 (the choice of a neutral ground), 0x85dfc0 (the list of grounds), and the save and load of Stadium.tmp. Of our
own code only the fallback venue of the UEFA Super Cup reads a nation's stadium (season_uefa_super_cup.c); it takes no
stadium as "none".

The ground of a match is fixed when its fixture is made: England's home matches whose
fixtures were made before the opening stay at club grounds (Euro 2008 qualifying up to September 2007 in the played
games), as those of Euro 2004 do in the original.

A saved game keeps its state: one in which Wembley opened in 2003 under the old rule keeps it open. A new game that
starts in 2003 to 2006 starts with Wembley closed.
