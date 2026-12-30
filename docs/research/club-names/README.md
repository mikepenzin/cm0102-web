# The names of one club (F149)

`pairs.tsv` lists each pair of names that `tools/seasons/make_club_names.py` takes for one club, so that a reader can
check it without knowing the clubs. A pair is a club of the season lists and another name that the table gives it.

Columns: `risk`, `nation`, `club` and `lists of the club` (its divisions and seasons), `other name` and its lists, the
years of the `data with the other name`, `both in one data set` (years in which a data set holds both names),
`from` (`hand`: a row of `cup_field_same.tsv` or `club_names_same.tsv`; `other list`: the list of another season has the name for
the club, or a hand row reaches it through one), `evidence`, `source` (a page read on 23 December 2026).

- **A** (59 pairs, each with a source): the town or the name only, or both names in one data set.
- **B** (254 pairs, 76 with a source): the same ground, or the same words in the name.
- **C** (1,165 pairs, 78 with a source): the season's own list gives the name, or one record of the data was renamed.
  A record number that two data sets give to different clubs is not evidence: the two names must share a town, a ground
  or a word.

Two names of one season's lists never go to one club: the maker takes such a name out and prints it.
A data set can hold a club twice, under its old and its new name. The game takes a name only when exactly one free club
has one of the names.

Where the data also holds a club whose name differs from the list's only in a word such as "FC" or "SC", the pair
decides: "Feyenoord" of the 2006 list is "Feyenoord Rotterdam", not the amateur club "SC Feyenoord".

Rules used:

- A refounded club that took over the name and the place is the club (Padova, Cosenza, Messina, Varese, Beveren).
- It is not when the lists or a data set hold both, or when the sources give two clubs: `club_names_not.tsv`, with
  the reason in each row (Beerschot, La Louvière, Erzurumspor, Nizhny Novgorod).
- A pair without support is out. A missing club is milder than a wrong one.
