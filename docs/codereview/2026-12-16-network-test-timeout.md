# Review: claude/network-test-timeout (2026-12-16 19:52 UTC)

Branch head 8e1ea30ffb17c4ffbf5b4d82746a8d01c7e95879 (one commit, on main c727d4d). Full review: the C runtime of
the Options box's Network tab and web/online.js.

No findings.

Checked:
- The PC build is unchanged. I preprocessed main's and the branch's sources with gcc -E (no `__EMSCRIPTEN__`):
  - net_test.c, net_errors.c, net_session.c and net_lobby.c (the files that include net_errors.h): byte-identical.
  - options_screen.c (SDL headers stubbed with empty files, the same on both sides): it differs only at line 2775.
    `net_test_text(...)` is now wrapped in braces, `{ net_test_text(...); }`: the same statement under the same `if`,
    so the same code. This agrees with the author's objdump.
- cp1252 and buffer bounds:
  - `js_test_line` writes with `stringToUTF8(l, out, 400)`, which stops at a whole character and always ends in NUL.
  - `cp1252_from_utf8` (cp1252.h:47, already used by print_pdf.c) writes at most `room - 1` bytes, then the NUL. A
    sequence cut short or malformed becomes '?' and stops at the NUL. A 4-byte character becomes '?'.
  - The caller's buffer is `line[200]` (options_screen.c test_row), passed with `sizeof line`.
  - `net_test_page_line` returns 0 when the page has no line, when Online is off (`web_off`), or when room is 0. Then
    the engine's own `net_test_text` words it.
  - The line is used only for NT_WORKS, inside `#ifdef __EMSCRIPTEN__`.
- Late answers (online.js `testStart`):
  - Each try has its number `n`, and `end` acts only when `n === testTry` and the state is still RUNNING.
  - The timer is set before `call()` can settle, because `call()` is async and settles in a later microtask.
  - An abort makes `call()` catch into UNAVAILABLE, which `end` then ignores, because the timer already ended the try.
  - Probe at 8e1ea30f: try 1 times out (LOBBY_DOWN), Test again starts try 2 (RUNNING), and try 1's late success
    answer arrives. The state stays RUNNING (1). Try 2's own timeout then ends it as LOBBY_DOWN (5) with an empty line.
  - The branch's test covers the abort and the retry's own answer; the probe covers the late answer of the old try.
- What a player can no longer see or do: nothing found.
  - The browser's success line reads "Lobby reachable (<ms> ms)" in the page's language. The key is in all 9 tables,
    each with {ms}.
  - A stalled Test now ends after 8 s and can run again; before, it stayed on Testing and blocked any retry.
  - The PC tab is unchanged (above).
- Tests at 8e1ea30f: onlinepage.test.js 19/19. Fail-first: with main's online.js, the two new tests fail ("the
  Network tab's Test ends after its timeout, and can run again" and "the Test's success line says 'Lobby reachable'")
  and 17 pass.
- Not run here: the engine build with emcc, and the tab in a real browser engine. These are the author's (CLAUDE.md).
  CI at 8e1ea30f: Native and Web still running at writing.
