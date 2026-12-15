# Saves of CM 01/02 3.9.68 changed by Nick's Patcher: a study

Date 2026-12-15. Research only, not for merge. Branch `claude/nick-patcher-study`, cut from `claude/modded-db-saves`
(b10600a, `2026-10-17-season-save-part.md` section 3.1). Original: `cm0102.exe` 3.9.68 (SHA-256 of
`tools/clean_files/manifest.tsv`), virtual addresses. Patcher: the public source of CM0102Patcher v2.33
(github.com/nckstwrt/CM0102Patcher, commit e50f073), read as data.

## Verdict: NO-GO

The Bosman Edition cannot load and play such a career correctly without carrying Nick's patches as game code, and those
patches rewrite the same competitions, years and code sites that the Bosman Edition itself changes. A loader that only
adapts the save's shapes gets the save loaded at best, then plays a world that 3.9.68's rules did not build. Sizes are
in section 6.

## 1. What the player's setup is

The setup (3.9.68, Tapani patch through Nick's Patcher, start year 2023, the forum's 23/24 data, window title
"Championship Manager 23/24") matches the patcher's main page with "Change Start Year" 2023, "Update Names" and "Apply
Year Specific Patches" (`PatcherForm.cs` 432-536 and 975-986). The last one applies one patch file,
`2023 Patches/All Tested 2023 + Saturn Patches.patch` (in `MiscPatches.zip`), which applies 173 more by
`APPLYMISCPATCH`, among them the patcher's Tapani patches (`Tapani_Euro_Patch`, `Tapani_Relegation_Patch`,
`Include SanMarino in Euro Qualifiers (Tapani)`, `Oceania OFC Tapani Patch`, the Tapani space maker). "Tapani patch"
in the setup most likely means these: on an exe of Tapani's own patch the patcher greys out the year change and the
year specific patches (`PatcherForm.cs` 141-158), so with a Tapani exe the player could not have set 2023 there.

The save confirms two parts of that chain by their effect (sections 3 and 4): `Australia to Asia V2` and
`2020 Patches/FIFA World Club Cup` (in `2021 Patches/Baseline.patch`). Which options of the main page were also ticked
(7 subs, regen fixes, hidden attributes and so on) the save does not show; the player's exe would.

## 2. The patches

### 2.1 Kinds

The patcher writes four kinds of change:

| Kind | Where | Count in the 2023 chain |
|---|---|---|
| Bytes of the exe at a file offset (file offset + 0x400000 = virtual address for every section of 3.9.68) | patch files, `Patcher.cs` `patches` | 16,571 writes; 13,580 changed bytes of code in 383 functions of 202 source files, 1,289 of `.rdata`/`.data` |
| New code in a new section `.nick` at 0xDE7000 (`EXPANDEXE`: `addextraspaceheader`, file grown to 0x8DC000; `TAPANISPACEPATCH`) reached by jumps from patched code | 10 patch files (8 crash protections, `DoubleHeapMemory`, `Asia Cup add only reputable teams`) | 19 sites |
| Data files of the game folder: `CHANGECLUBDIVISION` (16), `CHANGECLUBLASTDIVISION` (24), `CHANGECLUBLASTPOSITION` (66), `CHANGENATIONCONTINENT` (2: Australia to Asia), `PATCHCLUBCOMP` (4), history edits (2), `REORDERDATA` (sorts the data alphabetically) | `Patcher.cs` 530-860 | 131 commands |
| Strings of the exe and `eng.lng` ("Update Names", `NamePatcher.cs`): competition and award names | main page | the key names of the save (b10600a maps them) |

The year change (`YearChanger.cs` `ApplyYearChangeToExe`) writes the year at 235 sites (the start year and year + or
- 1, 2, 3, 9, 19), then `datecalcpatch`, `datecalcpatchjumps` and `comphistory_datecalcpatch`.

The full list of the 174 patch files of the chain, with the functions each one writes, is in
`2026-12-15-nick-patcher-2023-chain.md`. Its function names come from the function map: hints, except where this
document cites code it read.

### 2.2 (a) Shapes of saved data

Two differences are proven on the player's save (sections 3 and 4). Each is a patch that changes how many objects the
game builds, so the patched game writes more or other records than 3.9.68 reads:

- `Australia to Asia V2`: one more discipline rule set (section 3).
- The competition patches that reuse a class for another competition (`FIFA World Club Cup` runs on the German League
  Cup's code, `German Super Cup` on the World Club Cup's, `Copa Argentina` on the Polish League Cup's, `Recopa
  Sudamericana` on the Inter-American Cup's), and the restructures (`Italy Restructure 2023` in 17 functions of
  ita_*.cpp, `Swedish League Restructure`, `Freeze France To 18 Teams`, `Tapani_Relegation_Patch` for the lower
  leagues of Northern Ireland, Japan, Scotland, Wales and Russia): each competition writes its own temporary file
  (`<name>_<record id>.tmp`) with the shape its patched code gives it (section 4).

Likely more, not proven: squad and registration sizes (`Xeno National Squad Increase` to 26, `Xeno Register 30
Players for Euro Comps`, `BTeamsIncreaseTo50Players`, the 9-subs patches), and the `.nick` code, which allocates and
writes what the original never did (for example `DoubleHeapMemory`).

### 2.3 (b) Behaviour the engine would need

Nearly all of the chain is behaviour: competition formats, dates and fixture reschedules (Saturn v8 alone has 1,700
bytes of English, Spanish and World Cup qualifier dates), entrants and hosts (Euro 2024 Germany, World Cup 2026, 2034,
Copa America 2024), substitutes per competition, loans, transfer rules, regens, retirement, finances, and the crash
protections. The engine would have to copy each of them for the career to go on as it began, because the save's state
(fixtures, tables, entrants, the next season's rules) was made by them.

### 2.4 (c) Where they meet this fork

- The recompiler accepts only the clean exe: `tools/recomp/pe.py` line 18 stops on any other SHA-256.
- With that check skipped (scratch copy, not committed), the recompile of the patched exe stops at the fork's own guard:
  `league_sizes.py: ita_ser_a: 0 table allocations of 18 rows (push 0x426) before its count stores, want 1`. The
  Bosman Edition's code changes expect the stock bytes where `Italy Restructure 2023` wrote.
- 102 patched bytes are exactly an address that the fork's recompiler tables or runtime name, and 276 of the 383
  patched functions contain such an address. (A crude count: an address in a comment counts too. The point is the
  width: the same competitions.)
- Years: Nick writes the start year at 235 sites; this fork moves the year at its own 270 sites of
  `tools/recomp/seasons.py`. Only 33 of Nick's sites lie within 8 bytes of one of ours. A save without a season part
  loads as a 2001 start (`2026-10-17-season-save-part.md` 3.2), so this career would run with the year sites at 2001.
- The fork's season rules (`Seasons/rules.tsv`, 7,106 rows) restructure the same leagues per season. Both cannot hold.

## 3. discipline.dat: one more rule set

### 3.1 The reader (read in the original)

`Discipline::load` 0x555860 reads `discipline.dat` from the save (zopen at 0x5558ea) in this order:

1. The player table: `[0xae2364]` (staff count) records of 0x1d bytes (zread at 0x5559d1).
2. The rule sets: `Discipline::create_rule_sets` 0x55d420 (call at 0x555a5e).
3. The bans: a word count at `this+0xa` (0x555a70), then count records of 0x14 (0x555b16).
4. The nation index: a word count at `this+0x12` (0x555b64), then count records of 8 (0x555c04). A short read here is
   the box "discipline..cpp 304" (line 0x130 pushed at 0x555c3a, box at 0x555c61).
5. The held bans (from 0x555c87).

`create_rule_sets` 0x55d420 allocates 43 slots (0x55d441) and builds a ruling body only for some: three always
(0x7df180, 0x7dd400, 0x7e29e0), one or two per key nation whose record has the byte +0x11c set (Argentina 0x55d562,
Belgium 0x55d5b4, Brazil 0x55d63b, ... South Korea 0x55e10f), one for Oceania (0x55de93) and one more always (slot
0x29, 0x55e07e: with the file only when `g_game_data_version` [0xdd7110] is at least 0x3e044). Each body with a file
reads its part in the base loader 0x7e78a0: a dword n and n records of 14 bytes (0x7e78d3, 0x7e79b1), a word m and m
records of 0x70 (0x7e7a25, 0x7e7a8d), then its class's own load (`call [eax+0x18]` at 0x7e7b21).

The Oceania body is built when `0x6699d0` finds, in the table 0xb63d60..0xb64738 (stride 0x48), a nation of the
continent `[0x9cfa18]` (`g_key_continent_oceania`) with +0x11c set. The Australian body 0x7db5b0 stores Australia
(`[0x9cf224]`, 0x7db5d1) and the Oceania continent (`[0x9cfa18]`, 0x7db5da).

### 3.2 The patch

`Australia to Asia V2.patch` writes `0x15de95 0x18 0x0c` and `0x3db5dc 0x18 0x0c`: the operand of 0x55de93 and of
0x7db5da becomes 0x9cfa0c, `g_key_continent_asia`. With it, `CHANGENATIONCONTINENT Australia Asia` moves Australia to
Asia in the data.

### 3.3 On the player's save

The save's `nation.dat` (231 records against 213 in 3.9.68) has +0x11c set for 14 nations, Australia among them, and
Australia's continent (+0x71) is 1, Asia. Its `discipline.dat` (3,195,886 bytes) parses exactly in the 3.9.68 layout
with **25** rule sets: 103,672 staff × 0x1d, 25 sets, 581 bans, 24 nation index entries, 26 held bans, nothing left.

3.9.68's code builds 24 for the same data: 3 + 20 for the 14 nations + slot 0x29, and no Oceania body, because no
selected nation is in Oceania any more. The patched exe builds the Oceania body for Asia (Australia): 25. So the load
reads the 25th set as bans: a ban count of 142, then a nation index count of 2039, whose read runs past the end:
"discipline..cpp 304". The data shapes are those of 3.9.68; only the count of sets differs.

Proof: a scratch build of this branch with only the operand at 0x55de93 changed to 0x9cfa0c in the generated C (not
committed) loads past `Discipline::load`.

## 4. The next stop: a competition's temporary file

That run stops at "league..cpp 4763" (box at 0x687c5b): `League::load_from_temp_file` 0x687b10 reads a block of
0x3b-byte records whose count it read from the file (fread at 0x688a4b, check at 0x688a57, line 0x129b at 0x688a82).
Printed in the scratch build: the file is `FIFA Club World Cup_104.tmp`; it asks for 104 records and the file has 9
left. The patched game runs this competition on another class (`2020 Patches/FIFA World Club Cup.patch`, 1,286 bytes in
ger_lge_cup.cpp, Setup.cpp, asia_cup_winner.cpp, award_manager.cpp), so the file has that class's shape.

The study stops here. Each further step needs that competition's patched code, and every competition in section 2.2
can stop the load the same way.

## 5. Risks to the career after it loads

If a loader adapted every shape (section 6, A):

- The competitions with reused or restructured code run 3.9.68's code on state their patched code made: wrong team
  counts, rounds that do not exist, a stop or a crash at a season change or a draw. Australia plays in Asia in the
  data and in Oceania in the code (the other sites of `Australia to Asia V2`: Asian and Oceanian club and nation
  competitions, hosts, friendlies, national teams).
- The year: Nick's 235 year sites at 2023 against the fork's sites at 2001 (no season part): dates of competitions,
  histories, hosts and the first-season rules are those of 2001 in a game of 2039.
- Squad and match limits fall back (26 to 22-23 national squads, 9 subs to 7): players the save holds over a limit.
- The crash protections of `.nick` are gone, so the crashes they stopped come back.
- The fork's season rules act on leagues that Nick's patches already restructured.

## 6. Sizes

- **A. Adapt the shapes, play with 3.9.68 rules.** Per difference 0.5 to 2 days to find and adapt; two found in this
  study, the rest unknown (section 2.2 lists the likely ones: about 15 competitions and the squad sizes). 5 to 15 days
  to load this one save, and each other player's patch set is another set of differences. It does not play correctly
  (section 5). Not recommended.
- **B. A second engine from the player's own patched exe**, without the Bosman Edition's changes: the recompiler takes
  another exe and a new section (pe.py, the `.nick` code: 2 to 4 days), and every build-time change of this fork
  (league sizes, year sites, the hooks, the seasons code) must be off for that engine (1 to 2 weeks), plus the player's
  exe for each career (the save does not hold it) and tests per patch set. 3 to 5 weeks, then upkeep for each patcher
  release. Players of that engine lose every Bosman Edition feature: the owner's decision (CLAUDE.md, "Needs the
  owner").

Neither is worth it for this request. What the game does now is right: the branch A refusal ("This save uses a database
made for a modified CM 01/02 program") tells the player to keep this career in the program it was made with. If the
Library has the forum's 23/24 data, the player can start a new Bosman Edition career on it.

## 7. Method and what was not checked

- The patch chain was expanded from the patch files of `MiscPatches.zip` with the patcher's own parser rules
  (`Patcher.LoadPatchFile`, `ApplyPatch`). `Misc Patches/RetirePatchV3.patch`, named by `2021 Patches/Baseline.patch`,
  is not in the zip; the patcher skips it the same way.
- The patcher in the repository is v2.33; the player may have used an older version with another 2023 chain.
- The options of the main page besides the three of section 1 were not studied one by one (`Patcher.cs` `patches`:
  colouredattributes, sevensubs, regenfixes, addadditionalcolumns and others).
- The save, the game files and the builds were kept in a scratch folder and deleted at the end; nothing of them is in
  the repository.
