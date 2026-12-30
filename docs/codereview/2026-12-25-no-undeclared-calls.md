# claude/no-undeclared-calls: a call that no header declares is an error

`6b056345` on main `643f9743`, two files (`CMakeLists.txt`, `tools/ci/native_tests.py`). CI green. A light look, as asked.

**Verdict: READY.** No findings.

**Run:** the new check of `native_tests.py` alone, on five heads:

| Head | Result |
|---|---|
| Add leagues `32e15717`, which did not build for the web | stops: season_calendar_game.c line 140, `season_comps_making` |
| Add leagues `d8a942aa` and `a935d5f6`, F172 `b7147681`, F169 `85c14528` | no errors |

So it stops the very fault it was made for, and none of the branches now waiting is held up by it.

**Its limit, as the author says:** code inside `#ifdef __EMSCRIPTEN__` and `net_web.c` are not read. A call there is still found only by building for the web.

For a player nothing changes: no code of the game or the page is touched.
