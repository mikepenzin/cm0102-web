# Review: claude/pc-joiner-clicks (a PC joiner's held press, and the answer to it)

Reviewed 2026-12-18 18:03 UTC by the review agent. Branch claude/pc-joiner-clicks at 9c9aaacf (0dc26885 test, 9c9aaacf change), on main.
Online play, so a full review.

**No findings.**

## The original's code, read for this review (cm0102.exe 3.9.68)

The research note says its addresses were not re-read on the branch. I read the ones the injected answer depends on.

- **Opcode 9, Display's packet handler, case 0x567439:**
  - It reads the word at +0x12f53b (0x56743d). When that word is 0 it goes straight on. When it is not, it needs
    +0x12f53b == +0x12e99e and +0x12e9a0 == +0x12f539 (0x567449..0x567464), else it leaves at 0x567a0a.
  - Then it sets the ready flag +0x12f551 = 1 (0x567470), clears +0x12f4fa, and redraws (0x55f300 with -1s, 0x567494).
  - The packet's own bytes are not read: the test is on Display fields only. So the 5-byte `01 00 00 00 09` the page
    sends is exactly what the host game sends after a click, and the joiner treats it the same way.
- **The fields that test compares:**
  - +0x12f53b and +0x12f539 are written from the incoming stream (0x564283, 0x56430a, reader at [ebp]), the host's
    screen ids.
  - +0x12e99e and +0x12e9a0 are the joiner's own screen ids. Both pairs are written together at 0x55ef9a..0x55efaf.
  - So opcode 9 sets ready only while the joiner's screen is the host's latest.
  - A click is held back only after a new screen reached the joiner and the joiner clicked on it. At that moment the
    pair matches, so the injected 9 sets ready, as the host's own answer to a click on that screen would.
  - In a state where it would not match (the joiner still building the screen), the host's own answer would not set
    it either. The fake adds no state the real answer lacks.
- **Order:** the answer is queued only when the host's stream is between two packets (`between`, after `sent` has
  seen every byte queued before it). The pending queue keeps the order in which linkSend and `received` push. So the
  9 never lands inside a host packet.

## The orchestrator's points

- **A fake opcode 9 in any state:** this follows from the code above. A dialog or text entry is a screen the host
  sent: the click on it is held back only within 200 ms of the previous click with that screen sent between. The 9
  then does what the host's answer to a click does there. During a match the same holds. The engine's own match
  updates are draws (opcode 3), which do not count as a new screen for the filter (only opcode 0 does).
- **A legitimate click swallowed:** the test needs a new screen sent since the channel's last click and a gap under
  200 ms at the host.
  - A person's next click on a new screen comes after the round trip plus their reaction. Through the relay that
    is far over 200 ms (the note measured 280 to 600 ms to the live relay).
  - A screen pushed by the host without a click (if the original does that on some screen) would let a fast second
    click on another widget be held. It is then answered with 9, so nothing hangs; the player clicks again.
- **The cost of the 2 ms flushes:**
  - For 1 s after a plain channel's click, each burst of the host's writes goes as soon as it is 2 ms quiet: more,
    smaller frames for that second, plain channels only. Browser joiners are unchanged.
  - The relay has no per-frame limit. CALL_LIMIT and WRITE_LIMIT (online.mjs:64-65) count HTTP calls and writes,
    not WebSocket frames. MAX_FRAME_BYTES caps a frame's size, not its rate.
  - The relay's count of bytes for a resume (`got`) now counts every byte before the filter (online.js `received`).
    The injected answers go through `flush` and so into the ring and `sent`. Both ends of a resume therefore count
    the same stream.
- **What a player can no longer see or do:** nothing. Only plain (PC 3.9.68) joiners change, and only for a click that
  repeats a press's first click on the next screen.

## Checks run here (9c9aaacf)

- plainclicks.test: 7 pass.
- Fail-first:
  - With main's online.js the test file does not load (no createPlainClicks export).
  - With main's online.js plus a pass-through createPlainClicks stub it fails 3 of 7: one press acts on two screens;
    the screen goes at the 50 ms batch; the answer waits for a packet's end. It passes the guards (separate presses,
    field and Next, browser joiner, foreign framing). So the tests fail on main's behaviour, not only on the import.
- npm test: 1017 pass, 0 fail.
- online-check: all ok.
- Not run (none here): a real 3.9.68 joiner. The research note says the same.
- CI: the Actions API listed no run for 9c9aaacf at this review.

## Non-blocking

- The research note's addresses were "not re-read here". The ones that decide whether the answer is safe are now cited
  above, read in the exe. Add them to the note.
- After a real 3.9.68 session, the log line "online: a click of channel N held back" counts the holds. If a player
  says a click did nothing, that line shows whether this rule held it.

### Reviewer note (2026-12-18 18:04 UTC): the docs-only commit 99b0a8d4

99b0a8d4 changes only docs/research/2026-12-18-pc-joiner-clicks.md; the code is as at 9c9aaacf, reviewed above. The
note's new addresses, checked in the exe, all match the text:

| address | instruction |
|---|---|
| 0x7fdef1 | `cmp [ecx+0x12f551], ebp` |
| 0x7fdf17 | `call 0x55f620` |
| 0x7fdf1c | `mov edi, eax` |
| 0x7fdf26 | `je 0x7fe1e8` |
| 0x7fdf2c | `cmp di, [esp+0x10]` |
| 0x7fe1df | `call 0x568560` |
| 0x7fe1e8 | `mov [esp+0x10], edi` |
| 0x565ea6 | the flag set to 1 |
| 0x56948f | the flag cleared (`mov [ecx+0x12f551], ebp`) |
| 0x802d33 | the buffer emptied |
| 0x802da6 | `mov byte [eax+ecx], 9` |
| 0x802e1d | `call 0x77ac30` |

This also covers the non-blocking point above. No findings at 99b0a8d4.
