# The four branches of the summer cups, joined

Branch `claude/cups-together`, on main `d4d14013`: `claude/national-ties-near-day` 29ec4c41, `claude/world-cup-48-last-rounds` 57a37138, `claude/copa-beside-world-cup` 2fa5f53e, `claude/gold-cup-winner` f66b0b68. Each is reviewed and READY by itself; this looks at the merges only.

## Head `85d9fd68`

READY stays. This is 8a01883d with main 20eb69bd merged in and nothing by hand: git's own merge of the two gives the same tree (899c7cb5), and no file was changed on both sides. CI (Web, Native, Vault in Firefox and WebKit) is green.

What can a player no longer see or do? Nothing new: only main's own changes came in.

I ran no game on this head. The same-save runs, the two old saves and the day checks are the author's.

## Head `8a01883d`

**READY.** No finding. Native and Web CI are green.

What can a player no longer see or do? Nothing by the join. What the parts take stands in their reviews: about every second Copa America, with changing rules off and starts 2002 to 2004, 2015 and 2023 on.

I made the same four merges myself, in the same order. All code and `docs/TESTING.md` are the same as here, line for line. Only two files differ, those with conflicts:

- `docs/faults/faults.tsv`: 188 rows in main, 195 here, none twice. F190 to F201 are each the row of the branch that they belong to, F195 that of 2fa5f53e and F199 that of f66b0b68.
- `tests/seasons/world_cup_days_run.py`: a text only, the one that is true now.

Played with the join, `RECOMP_GUARD=1`, no box, every summer cup of every year with all its matches and a winner. The author plays other starts (2003, 2015 and 2023 off, 2004 and 2024 on); those results are not in here.

| Start | To | Seen |
|---|---|---|
| 2026, rules on | 2036 | World Cups of 2030 and 2034 on their days, finals on 14 and 16 July; Copa America 2028, 2032, 2036 |
| 2025, rules off | 2032 | World Cups of 2026 and 2030 on their days, finals on 19 and 21 July; Copa America 2028 and 2032; no match of a finals moved |
| 2018, rules off | 2025 | no nation in both the Copa America and the Gold Cup (main: Canada and Mexico in 2021 and 2023), no match of the two moved |
| 2012, rules on | 2019 | Gold Cups of 22, 26, 19 and 28 matches, each with a final |

Two things that I looked at beside main `4a8082c0` (the same engine as main now), as they could have come from the join. They do not: World Cup matches moved in November 2022, start 2018 off (12 here, 14 in main); Gold Cup and Club World Cup in the summer of 2029, start 2026 on (48 moves here, 45 in main).
