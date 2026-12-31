# The search code School (option `school_wonderkids`)

A player remembered typing "school" in the player search of his laptop game to see wonderkids. The original has
search codes of its own: the strings "contract", "big club", "skive", "awol", "Sedgeford", "Retiring", "Retired",
"School" and "Recurring" sit together at 0xa7dee0..0xa7df30, and the player search of Find compares the typed text
with them. "School" (0xa7df24) is compared case-sensitively (0x805546..0x805576): lowercase "school" is a plain name
search (it matches clubs such as Korean high schools; since 28 December 2026 it is the code when no name has it,
[2026-12-28-search-codes.md](2026-12-28-search-codes.md)). On a match the search walks every person (0x6e bytes each,
count [0xae2364], 0x80559a..0x8055cb) and lists one whose type byte +0x5f fits (0x80559a..0x8055ad) and whose age
byte +0x18 is under 18 (0x8055af, jge 0x8055c0 at 0x8055b2). On the test career prematch.sav (2025/26 database):
25 pages of players. No potential is involved; Tapani's "Highlight Players In Search" patch (Nick's CM0102 Patcher,
Misc Patches) coloured good players brighter, which is likely why the code was remembered as wonderkids.

Mike decided (1 December 2026) on an option of the options box, off by default: with `school_wonderkids` on, School
lists wonderkids only, as Squad Hub's Wonderkids preset (19 or younger, potential ability 180 or more: player record
[person+0x61], 16-bit +0x07). The jump at 0x8055b2 becomes `rt_school_skip` (tools/recomp/school_search.py,
src/recomp_rt/win/school_search.c); off it is the original's test. The potential is a value the original hides: an
exception to the add-option rule, as uncapped_attributes, and the settings line says so.

## Checks

- tests/options: default off, the line in settings.txt.
- prematch.sav, Find, Player, "School": off 25 pages (the original); on one list of wonderkids (Estêvão, Lamine Yamal,
  Trey Nyoni, Jeremy Monga, Mikey Moore, ...), the names of Squad Hub's Wonderkids for that save.
- Same save, two game days after the search: on and off with "Sedgeford" (a code the option does not touch) save the
  same bytes. On and off with "School" differ (general.dat, national_teams.dat, transfer.dat, staff history), and so
  do two runs with the option off that search "School" and "Smith": the original's game changes with what a search
  shows, so the list of School on is one more such search, not a change of the game by the option. Each run alone is
  the same each time.
