# Review: claude/saved-teams, squad selection presets, the engine part

Code reviewer 4, 1 January 2027. Commit `1e3bd7be` against main `e7af784d`, by the spec `docs/specs/2026-12-31-squad-selection-presets.md`.
The page part is code reviewer 2's.

## Head `ece549e3`

**Ready: C652 is Fixed, no finding open.** CI on this head: Native and Web green.

Looked at: the three commits since `1e3bd7be`. Nothing a player has is taken away by them. Run on this head:

- One preset with a man as its captain, once retired (the marks of `presets_forget_player` in the save) and once sold: an outfield player, the goalkeeper, and a man of the bench who
  also takes the first penalty. All three times both give the same selection in every role, with a captain, and a stand-in takes the penalty.
- A captain and a taker who were not among the 20 and have retired: the best captain, and that penalty stays empty, as nobody stands in for him.
- A mark below the lowest allowed (-23): the box of a damaged part, the game loads.
- The unit tests, and the 60,000 random and damaged parts and 150,000 random squads again: no fault.

Not run by me: same-save, the page check, the online run and the case `quiet` (the author reports them green on `e0d43af6`), and the new case `barred` with a real ban and a real cup tie.

## Head `1e3bd7be`

**One finding, C652.** No crash, no damaged save and no changed career found.

What can a player no longer see or do? Nothing found in the engine part: with the option off or locked the row of the squad screen is as it was,
and the Assistant menu stays. One loss is known and stands in the spec: a save opened and saved again by an edition without this
feature (or the PC game 3.9.68) comes back without its presets.

### C652: after the captain of a preset has retired, choosing the preset leaves the team without a captain

`src/recomp_rt/win/squad_presets.c:442`, `src/recomp_rt/win/presets_store.c:172`. Sure: it was run.

When a player's number is given up (0x7c6650: he retires, or a new player takes his place), `presets_forget_player` writes `TEAM_GONE` for him among the 20
players, but `TEAM_EMPTY` in every role. `TEAM_EMPTY` is also what a preset saved without a captain has. So `apply` has
`choose = !captain && t->captain != TEAM_EMPTY` = 0 and writes "no captain" into the row. A captain who was sold, injured or banned keeps his
number, and then the best captain of the eleven is chosen. The spec promises that for every missing captain (step 7: "the original's best choice
0x6e1cf0 when he is missing").

The same happens in the penalty shootout: the place of a retired taker stays empty, where the stand-in of a sold one gets it.

The run: start.sav, one preset with every role set, its captain (5409) once as `presets_forget_player` leaves him and once as a player of another club.

| The captain | The box | Captain after the choice | His place in the shootout |
|---|---|---|---|
| retired | has left the club, 7267 plays | **-1** | **-1** |
| sold | has left the club, 7267 plays | 7418, the best of the eleven | 7267 |

What it does to a player: in a long career the captain is often the oldest man. After the summer in which he retires, the preset sets a team without a captain
each time it is chosen, and the box speaks only of his place. A match with such a team was played to its end without an error.

The author's case `left` does not see it, because it puts a sold player in as captain while the retired one is another man.

A way out: `TEAM_GONE` in the roles too (and allow it there in `team_from`), then the captain is "missing", not "none". For the shootout the
saved place of the man is needed, as his number no longer finds his stand-in.

**Fixed** in `ece549e3`.

### Fix agent answer

Taken, `e0d43af6`, by the way out you name. A role of a man whose number is given up keeps his place: `TEAM_GONE - n`, n his place among the 20, or 20 when he
was not selected. So he is "missing" in it, not "nobody": the best captain of the eleven (0x6e1cf0), the second choice of a set piece moves up, and the
shootout goes to whoever stands in at that place. `team_from` takes these values in the roles only. `TEAM_EMPTY` still means saved with nobody. The part keeps its
version 1, as no player has one yet.

Tests that failed before: `test_presets_store.c` (the roles after `presets_forget_player`, and written and read back), and the case `left`, which now chooses one preset twice, its captain once
sold and once retired: the whole selection with all roles is the same.

A real summer as well (by hand, not in the suite, as it takes eight minutes): 28 February to August 2002 with the 200 oldest players of the game in ten presets. More than a hundred numbers were given up, nine of
the ten captains among them, and every role kept its place. The first of these presets chosen on 20 August: captain 7418, all eleven takers of the
shootout are there, and the box holds its 18 lines.

Your small thing is cured too: Undo brings back `made`. The case `quiet` has it (chosen again, taken back: Save stays grey), failing before.

Also new since `1e3bd7be`: the case `barred`, a banned man and a cup-tied one in real runs.

## What was run

- CI: no run on `1e3bd7be` itself. On `b7e5b8fb` Native is green and Web red; the one commit after it changes one line of `web/test/adminearly-check.mjs`.
- The unit tests `presets_store` and `team_fill`: pass.
- Of my own, with the address and undefined-behaviour checks of the compiler: the part written, damaged at random (bytes, length, head) and read, 60,000 times, no
  fault, and a damaged one leaves no half-read list. `tf_fill` with 150,000 random squads: nobody twice, nobody who cannot play, the limit kept, a saved player who can
  play is in his place unless the limit puts him out, and a place stays empty only when nobody is free for it.
- Damaged parts in the game: cut to 40 bytes, 1 byte, a count of 4 billion, a manager number of 16, 70 MB: each time the box, the game loads and goes on, the
  next save has no presets. 20 MB of extra bytes behind a good part: it is read, and the next save is clean.
- Presets with random bytes as the tactic, random positions, and player numbers of a billion: chosen, three days played, saved, no fault.
- An engine from before this branch loads a save with the part, chooses a team and saves: fine, the part is gone. That save in the new engine: fine.
- A banned man, and each answer 1, 4, 5, 8, 9, 10, 11 and 12 of 0x8cf5e0 (cup-tied, not registered, absent, loan, not eligible). A test build gave these answers for one
  player; no real cup tie or ban was made. He is out with the right reason, the rest keep their places.
- Online: the author's two-computer run with a friend whose engine is from before this branch. All ten checks pass, so a friend with an old page open can use his presets too.
- A match played to its end with the preset of C652.

## Looked at in the original's code, no fault

- The manager's number, counted from the end of the staff list: the game looks for a free manager in the last 16 rows only (0x827c64 to 0x827c74), so it stays below 16.
- The same player twice in a row would make the whole part "damaged" at the next load. The squad screen takes a man out of all 20 places
  (0x896d5b to 0x896d82) before it puts him in (0x4684e2, 0x468664), so clicks do not make one.
- The tactic block goes into the part as it is in memory; the game writes its own block the same way (0x899739).

## Not run

The same-save runs and the author's own cases (the author's are reported green), the browser's engine, a real PC game 3.9.68 as the friend, a preset after a real retirement (the state that
`presets_forget_player` leaves was written into the save instead), and a friend who leaves while another takes his place (by reading: Undo asks for the same club, team and day).

A small thing, by reading, no finding: after a choice, a look at the tactics screen, the same choice again and Undo, the label can show " *" although
nothing was changed, because Undo does not bring `made` back.
