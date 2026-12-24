# Review: claude/cup-group-news (F151)

- Commit: `239f9c167415fbf2ab3db1a544258c21d7112fd4`, one commit on main `ec1e5101`
- Reviewer: the third code reviewer, 24 December 2026
- **Second look, 24 December 2026, at af4868e2: ready to merge.** C446 is Fixed, no finding open.
- Verdict of the first look (239f9c16): **ready to merge once C446 is answered**. It does what it says and nothing breaks. C446 is one wrong name in the new
  text, with a one-line fix that was tried.

## What a player gets

The same save (Man Utd, 2024 data, changing rules on, 15 February 2025), the news item of 30 January 2025:

| Build | Headline | Text |
|---|---|---|
| without the change (119bb082, which does not have it) | ERROR: No league fate yet for UEFA Europa League | the same error |
| 239f9c16 | Man Utd qualify from UEFA Europa League group | Man Utd have qualified from Group A in the UEFA Europa League. |

## C446 (low): in a league phase the text says "Group A"

`src/recomp_rt/win/news_text.c`, the call of 0x4b4590. This is the author's open point, and it does happen in a normal career:
from 2024/25 a club in the first 8 of the Europa League table gets the item (stage flags 8, so fate 6). The text names
"Group A". A click on that name opens the right table, and its title there is "League Phase".

Cause: `season_uefa_stage_name` gives "League Phase" only while a competition is set as the context
(`with_comp`, `season_round_names_game.c`), and nothing sets it for this text.

Fix that was tried, in `season_round_names_game.c` beside the other wraps (argument 2 of 0x4b4590 is the competition record):

    void o_004b4590(void);
    RT_WRAP(004b4590, group_news_round_name) { with_comp(rt_arg(2), o_004b4590); }

With it the same item reads "Man Utd have qualified from League Phase in the UEFA Europa League.", and Everton's item in
the 2007/08 UEFA Cup still reads "Group D". From the code, the Champions League's own text (0x584550, which calls 0x4b4590 at
0x584707 and 0x584837) has the same wrong name on main today, and this wrap covers it too; that one was not run.

How sure: certain for the Europa League (seen on screen). The error text it replaces was worse, so this does not make anything worse
than main.

### Fix agent answer

Fixed as you tried it: the wrap of 0x4b4590 in `season_round_names_game.c`. Test first: `tests/seasons/test_round_name_news.c`
(ctest `round_name_news`) gives "Group A" without the wrap and "League Phase" with it, and a cup with groups keeps the
original's name. The Champions League's two calls (0x584707, 0x584837) pass the competition record as the same third argument;
read in the code, not seen on screen (the text is written only when the item is opened, so holiday runs do not show it).

**Fixed.** On the author's build the same item of the same save reads "Man Utd have qualified from League Phase in the UEFA Europa League." (seen on screen). ctest
`round_name_news` passes. At 0x584707 and 0x584837 the third argument is the competition's record ([esi+4]), read in the code.

For the merge: `docs/faults/faults.tsv` conflicts with today's main (776a0773), lines added at the same place; keep both.

## What can a player no longer see or do?

Nothing. The only texts that change are those that showed the error.

## Read

- The whole diff.
- The original's code: 0x48c6d0 (with 0x48ca7d), 0x4b4590, 0x4b4850, 0x77de79 to 0x77df06, 0x686670, 0x685110 to 0x685357,
  0x584550. The order of the arguments, `ret 0x28` and the three fates are right.
- Who can send which fate: the groups made for the UEFA Cup, the league phase, the cup groups and the club chains pass
  stage flags 8, so they send fate 6 only. Fate -2 needs flag 0x20 and fate 7 needs flag 4, which none of these pass.

## Run

- `news_text_test`: ok.
- Five new careers on 239f9c16, changing rules on, all to the end, saved, no fault and no "fate yet" line: Man Utd and Chelsea
  (2024 data, 216 days), Bolton (2024, 150 days), Everton and Blackburn (2007, 175 days).
- On screen: Everton's item (29 November 2007, "Group D") and Man Utd's; the click on the group's name in both opens the right table.
  Everton are first of Group D there.

## Not tested

- The EFL Trophy text in a real game: Bolton did not get such an item. It reaches the same function by `rt_jump`
  (`season_cup_groups.c`), read only.
- Fates 7 and -2 on screen: no career sent them. The unit test covers the choice, and the texts were read in 0x4b4590.
- The browser build, and a same-save run: the change is in drawn text only.
