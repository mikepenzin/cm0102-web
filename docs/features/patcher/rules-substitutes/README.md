# Substitutes: bench and used

Category: **Changes the game's rules**. Folder `rules-substitutes`.

## Source

Nick's CM0102Patcher (github.com/nckstwrt/CM0102Patcher). The repository has no licence: nothing of it is copied; the Bosman Edition makes the same change in its own code. Misc patches on substitutes and the main window checkbox "7 subs" (`sevensubs`).

## What it does

Changes how many substitutes sit on the bench and how many can come on, for every competition or for some.

## How it would work in the Bosman Edition

**Built** (22 December 2026): rule option `substitutes`. [How it works](../../../research/2026-12-22-patch-rules-substitutes.md).

The Bosman Edition already has this: the rules table's `bench` and `subs_used` columns, season by season. A
"modern subs" choice would be a new-game setting that takes, from a season on, the bench and subs of today (9 and 5)
for every competition, and it needs no patch: the rules table writes them.

How a rules change would come in (not as a screen option; the Bosman Edition's own rules work):

- A rule of a league or cup (bench, substitutes used, foreign players, promotion and relegation) belongs in the
  rules table (GLOSSARY: rules table, bench, subs used), season by season (`changing_rules`); research it with the
  skill `league-research`.
- A rule of the whole game (loans, retirements, regens, fitness, money) would be a game setting chosen at Start new
  game and kept by that game, as `changing_rules` is ("each game keeps the value it started with"), never switched in
  the middle of a career: it changes the game's decisions, so a save played with it is a different game.
- Every one changes the game: the same-save runs (skill `same-save-check`) prove only that the setting off changes
  nothing; with it on, the saves differ by design. Max decides each rule for the Bosman Edition (its spec, its
  release); Club Legends get it first as any feature (skill `early-access`).
- Read the code at each address below first: several of these patches were written for patched exes (Tapani, Saturn)
  and may not match the clean 3.9.68 the Bosman Edition is built from.

## Where it touches the game

Addresses of the clean 3.9.68 (patch file offset + 0x400000, the same for .text, .rdata and .data: docs/research/2026-10-16-foreign-and-tactics-positions.md) and the function of the function map (`docs/research/function-map/`) that holds each. The names are hints: read the code before you rely on one, and cite the address in the research note. The map names about 5,300 functions: an address in an unnamed one shows the nearest named function before it, a starting point only. Addresses past the last mapped function are data, or code the patcher writes into free space of its own.

- `Misc Patches/9and5SubsForEverything.patch`: 9 bytes changed, in 1 place.
  - not in a mapped function; the nearest mapped one before it is `Comp::set_fixture_substitutes` 0x48f2d0 (comp.cpp): 0x48f32d..0x48f335
- `Misc Patches/95SubsForAllApartFromEngland.patch`: 40 bytes changed, in 3 places.
  - not in a mapped function; the nearest mapped one before it is `Comp::set_fixture_substitutes` 0x48f2d0 (comp.cpp): 0x48f331..0x48f335
  - past the last mapped function: data, or code the patcher adds in free space: 0xadc300..0xadc30e, 0xadc310..0xadc323
- `Misc Patches/BrazilSubsTo9.patch`: 13 bytes changed, in 13 places.
  - `BraChampCup::BraChampCup` 0x4259a0 (bra_champ_cup.cpp): 0x4259f8
  - not in a mapped function; the nearest mapped one before it is `BraCup::BraCup` 0x427430 (bra_cup.cpp): 0x427504
  - not in a mapped function; the nearest mapped one before it is `BraCup::set_up_rounds` 0x427ec0 (bra_cup.cpp): 0x427ed6
  - not in a mapped function; the nearest mapped one before it is `BraNatFirst::set_up_rules` 0x42a5a0 (bra_nat_first.cpp): 0x42a628
  - not in a mapped function; the nearest mapped one before it is `BraNatSecond::set_up_rules` 0x42cb70 (bra_nat_second.cpp): 0x42cbfc
  - not in a mapped function; the nearest mapped one before it is `BraNatThird::set_up_rules` 0x42de50 (bra_nat_third.cpp): 0x42ded8
  - not in a mapped function; the nearest mapped one before it is `BraRegCentral::set_up_rules` 0x430ff0 (bra_reg_central.cpp): 0x431081
  - not in a mapped function; the nearest mapped one before it is `BraRegGaucho::set_up_rules` 0x4322d0 (bra_reg_gaucho.cpp): 0x432352
  - not in a mapped function; the nearest mapped one before it is `BraRegGoias::set_up_rules` 0x433640 (bra_reg_goias.cpp): 0x4336d2
  - not in a mapped function; the nearest mapped one before it is `BraRegParana::set_up_rules` 0x437fc0 (bra_reg_parana.cpp): 0x438042
  - not in a mapped function; the nearest mapped one before it is `BraRegPern::set_up_rules` 0x439430 (bra_reg_pern.cpp): 0x4394b2
  - not in a mapped function; the nearest mapped one before it is `BraRegRio::set_up_rules` 0x43a600 (bra_reg_rio.cpp): 0x43a681
  - not in a mapped function; the nearest mapped one before it is `BraRegSanta::set_up_rules` 0x43bc70 (bra_reg_santa.cpp): 0x43bcf5
- `Misc Patches/CopaLibertadores9Subs.patch`: 11 bytes changed, in 2 places.
  - not in a mapped function; the nearest mapped one before it is `ConmebolLiber::set_up_rules` 0x4c3890 (conmebol_liber.cpp): 0x4c391b..0x4c391d, 0x4c3972..0x4c3979
- `Misc Patches/Coup de France and Trophee des Champions Finals 95 Subs.patch`: 22 bytes changed, in 3 places.
  - not in a mapped function; the nearest mapped one before it is `FraCup::set_fixture_substitutes` 0x5bb100 (fra_cup.cpp): 0x5bb155..0x5bb15e
  - not in a mapped function; the nearest mapped one before it is `FraSuper::FraSuper` 0x5bf320 (fra_super.cpp): 0x5bf4c2..0x5bf4c3, 0x5bf4d6..0x5bf4df
- `Misc Patches/English Subs to 9 Named 5 Used.patch`: 45 bytes changed, in 11 places.
  - `EngCharity::EngCharity` 0x56d380 (eng_charity.cpp): 0x56d3ec
  - not in a mapped function; the nearest mapped one before it is `EngConf::set_up_rules` 0x56ede0 (eng_conf.cpp): 0x56ee32..0x56ee33, 0x56ee5d
  - `EngFaTrophy::EngFaTrophy` 0x570c00 (eng_fa_trophy.cpp): 0x570c6b..0x570c70
  - not in a mapped function; the nearest mapped one before it is `EngFirst::set_up_rules` 0x572d90 (eng_first.cpp): 0x572e10, 0x572e1a..0x572e24
  - not in a mapped function; the nearest mapped one before it is `EngPrm::set_up_rules` 0x574b70 (eng_prm.cpp): 0x574c03..0x574c0a
  - not in a mapped function; the nearest mapped one before it is `EngSecond::set_up_rules` 0x576780 (eng_second.cpp): 0x576801, 0x57680b..0x576815
  - not in a mapped function; the nearest mapped one before it is `EngThird::set_up_rules` 0x5780c0 (eng_third.cpp): 0x57812c..0x57812d, 0x57815c
- `Misc Patches/Italy Subs to 9 Named 5 Used.patch`: 49 bytes changed, in 24 places.
  - `ItaC1Super::ItaC1Super` 0x63c5e0 (ita_c1_super.cpp): 0x63c64c, 0x63c650
  - `ItaCCup::ItaCCup` 0x63cc40 (ita_c_cup.cpp): 0x63cc94, 0x63cc98
  - `ItaCup::ItaCup` 0x63e900 (ita_cup.cpp): 0x63e954, 0x63e958
  - not in a mapped function; the nearest mapped one before it is `ItaSerA::set_up_rules` 0x641640 (ita_ser_a.cpp): 0x6416dd
  - not in a mapped function; the nearest mapped one before it is `ItaSerB::set_up_rules_fragment_646920` 0x646920 (ita_ser_b.cpp): 0x64693f
  - not in a mapped function; the nearest mapped one before it is `ItaSerC1a::set_up_rules` 0x64b770 (ita_ser_c1a.cpp): 0x64b7cb..0x64b7ce, 0x64b7f8..0x64b7fa, 0x64b806
  - not in a mapped function; the nearest mapped one before it is `ItaSerC1b::set_up_rules` 0x64f920 (ita_ser_c1b.cpp): 0x64f97c..0x64f97f, 0x64f9bf..0x64f9c1, 0x64f9cd
  - not in a mapped function; the nearest mapped one before it is `ItaSerC2a::set_up_rules` 0x653b90 (ita_ser_c2a.cpp): 0x653beb..0x653bee, 0x653c18..0x653c1a, 0x653c26
  - not in a mapped function; the nearest mapped one before it is `ItaSerC2b::set_up_rules` 0x658050 (ita_ser_c2b.cpp): 0x6580ab..0x6580ae, 0x6580d8..0x6580da, 0x6580e6
  - not in a mapped function; the nearest mapped one before it is `ItaSerC2c::set_up_rules` 0x65c1e0 (ita_ser_c2c.cpp): 0x65c23b..0x65c23e, 0x65c25f..0x65c261, 0x65c274
  - `ItaSuper::ItaSuper` 0x65f670 (ita_super.cpp): 0x65f6dc
- main window patch `sevensubs` (Patcher.cs): 36 bytes changed, in 13 places.
  - not in a mapped function; the nearest mapped one before it is `DenPrm::set_up_rules` 0x553a00 (den_prm.cpp): 0x553a8c
  - not in a mapped function; the nearest mapped one before it is `EngCcCup::EngCcCup` 0x56c2a0 (eng_cc_cup.cpp): 0x56c474..0x56c47a
  - `EngCharity::EngCharity` 0x56d380 (eng_charity.cpp): 0x56d3f0
  - not in a mapped function; the nearest mapped one before it is `EngFaCup::EngFaCup` 0x56f040 (eng_fa_cup.cpp): 0x56f224..0x56f22a
  - `EngFaTrophy::EngFaTrophy` 0x570c00 (eng_fa_trophy.cpp): 0x570c6b..0x570c70
  - not in a mapped function; the nearest mapped one before it is `EngFirst::set_up_rules` 0x572d90 (eng_first.cpp): 0x572e10
  - not in a mapped function; the nearest mapped one before it is `EngPrm::set_up_rules` 0x574b70 (eng_prm.cpp): 0x574c03..0x574c08
  - not in a mapped function; the nearest mapped one before it is `EngSecond::set_up_rules` 0x576780 (eng_second.cpp): 0x576801
  - not in a mapped function; the nearest mapped one before it is `EngThird::set_up_rules` 0x5780c0 (eng_third.cpp): 0x57815c
  - `ENGLAND_RULES::can_loan_player` 0x579d60 (england_rules.cpp): 0x579df4
  - not in a mapped function; the nearest mapped one before it is `FraFirst::set_up_rules` 0x5bc410 (fra_first.cpp): 0x5bc48c
  - not in a mapped function; the nearest mapped one before it is `ScoPrm::set_up_rules` 0x7f2970 (sco_prm.cpp): 0x7f2a46
  - not in a mapped function; the nearest mapped one before it is `SCOTLAND_RULES::can_loan_player` 0x7f6650 (scotland_rules.cpp): 0x7f66d6


## Open questions

- Max: a "modern subs" setting, or keep the real rules per season (the table)?
