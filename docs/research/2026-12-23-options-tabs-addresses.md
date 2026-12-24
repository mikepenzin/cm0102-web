# options-tabs: the save that differed in national_teams.dat

`smoke_run.py --same-save --save start.sav --options` failed on main: the save of `options-tabs` differed from that of
`options` in national_teams.dat, every time. Question: does a look at the tabs of the Options box change a career?
Answer: no. The difference is a heap address that the original writes into its save and no load reads.

## The byte

After 14 days one byte differs, 62218 of national_teams.dat: 0x71e4f080 in one save, 0x71e4f0c0 in the other. After 60
days it is one byte again, of another row. The same run played twice gives the same save.

- `NationalTeams::save_dat` 0x776a20 writes the nations' records (0x6e bytes each), two lists of staff ids, the
  international duty list (0x12 bytes each), then the table at [this + 0x20] as it lies in memory
  (0x776d80..0x776d88): one row of 6 bytes for each club, the address of its list (+0) and two counts (+4, +5). The
  lists follow, 9 bytes for each entry of +5 (0x776e3d..0x776e74), then 4 and 1 bytes for each nation.
- `NationalTeams::load_dat` 0x7763b0 reads the rows, and gives each row with a count +5 a new block (0x77689d). It skips
  a row without one (0x776880).
- start.sav has 213 nations and 2,086 clubs, so the table begins at byte 53,320, and byte 62,218 is the first of row 1483.

The tabs of the box have other widgets and texts, so the blocks that the game makes later lie elsewhere.

## The other tabs

Not runs of the check, played by hand from start.sav against `options`: the box opened alone, Graphics, Squads and
Network. More bytes differ, after 14 days in fifa_rankings.dat, national_teams.dat, staff history.tmp and transfer.dat;
after 60 days (Squads only) also in European Champions Cup_326.tmp and club history.tmp. Every differing byte lies in a
word that is a heap address in both saves, and no file has another length. One place of staff history.tmp (byte 3069) is
the low half of one: it is 0x38f above the address stored just before it in each save. Which code writes these, and
whether a load reads them, was not looked at.

## The check

`options-tabs` may now differ from `options` in the addresses of that table and in nothing else (`OPTIONS_ROWS`,
`squad_lists_ok` in smoke_run.py): the counts, the lists, whether a row has an address at all and every other byte must
be equal, and a file that is not laid out as above fails. No other run has this. The ctest `same_save_squad_lists`
(tests/smoke/squad_lists_check.py) shows that a changed count and a changed byte on either side of the table fail.
