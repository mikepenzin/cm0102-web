# The search codes of Find in any case

`STAFF_SEARCH` 0x805310 compares the text typed into Find > Player and Find > Non-Player with twelve codes, letter by letter: No Club (0x9ca15c), Recurring (0xa7df2c), School (0xa7df24), Retired (0xa7df1c), Retiring (0xa7df10), Sedgeford (0xa7df04), awol (0xa7defc), skive (0xa7def4), big club (0xa7dee8), contract (0xa7dedc), dislikes (0xa7ded0) and homesick (0xa7dec4). Any other text is searched for as part of a name, a nation, a club or a division, in any case (0x806260). So "sedgeford" was a name search that found nobody. Read in the disassembly of `cm0102.exe` 3.9.68; the callers are 0x5a41fc (players) and 0x5a3c8c (non-players).

## The choice

Names win. The search runs first as it always did. Only when it finds nobody, and the text without the spaces around it is a code in other letters, it runs once more with the code as the original writes it (`src/recomp_rt/win/search_codes.c`). So every search that finds somebody today finds the same people in the same order, and only an empty list can become a list. It is for everybody and has no option (No Club has one for its list, below).

Typed exactly as the original writes them, the codes do what they always did, with or without the option `school_wonderkids`.

Four codes are also part of a name in the shipped database (all of its names, whatever leagues a career has):

| Code | Names with it |
|---|---|
| School | 53 clubs, most of them Korean high schools, 15 grounds and the Korean high school league |
| skive | the Danish club Skive, its town, and the surname Skiverton |
| awol | the first name Olawole and the surname Oyawolé |
| contract | the club Arab Contractors Cairo |

In a career in which such a person or club has players, the text in other letters lists those, as today; typed as the original writes it, it is the code. On start.sav (England's leagues) that is so for "SKIVE" alone, with one player; "school" finds the 974 players of School. With spaces around it such a text found nobody before, so it is the code. The other eight codes are in no name.

With another database there can be more names; the names win there as well.

## No Club: good players (`no_club_best`)

An option, off by default, asked for by the same player. The original's No Club (0x80546c to 0x80549f) lists every person of the searched kind whose club, [person+0x39], is 0. With the option on Find > Player lists only those with a current or potential ability of 150 or more (player record [person+0x61], 16 bits at +0x05 and +0x07); Find > Non-Player stays the original's. It is one jump, 0x805486 (`tools/recomp/school_search.py`, `src/recomp_rt/win/school_search.c`), as with [School](2026-12-01-school-search.md). The abilities are values the original hides: the list says who, no screen says how good, and the page's texts do not name the limit. As with School, what a search lists has a small effect on later days in the original too, so a career in which the code is typed goes on differently with the option on; one in which it is never typed is the same game.

## Proof

`tests/smoke/search_codes_run.py`: each code as the original writes it, in other letters and with spaces around it, against the list of the exact code (the number and a sum over the people in order); eight name searches; No Club with `no_club_best`, its number against the good ones in the original's list (`--later`, a save of July 2002, 277 without a club and 6 of them good: on 14 July 2001 the shipped database has 354 players without a club and none of them is good, so the list is empty until contracts end); with `--before` a build without the change, whose pictures of these lists are the same.
