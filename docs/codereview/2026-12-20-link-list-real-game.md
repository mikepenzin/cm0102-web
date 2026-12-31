# Review: claude/link-list-real-game (2026-12-20 08:35 UTC)

Branch claude/link-list-real-game, head fbd938fb94a37e7d519d568d13034c447fc0b38e (07cd545b, fbd938fb), from main.
desktop/link-core (bridge.rs, addrs.rs, the new netout.rs), desktop/ui/app.js, tests/online/link_ui_check.mjs, version
0.1.1. Full review (online play, a desktop release). **No findings.**

## 1. The cited addresses (read, cm0102.exe 3.9.68)

- **0x8aee20..0x8af267.** fgets(buf, 0xc8) at 0x8af030. The line's last character is cut (0x8af04a). Every ':' in
  the line adds 1 to a cumulative word count (0x8af05c..0x8af06a). A line with no colon is skipped (0x8af07a). The
  count mod [5] is compared with [3]; those bytes are set at 0x8aef89/0x8aef8e as 3 and 5. On a match the code skips
  to after the first ':' and its spaces (0x8af09c..0x8af0cd). It then runs sscanf(text, "%d.%d.%d.%d") (0xa695e4) at
  0x8af100, stores the low bytes (0x8af114..0x8af123) and the port (0x944c64), and keeps the entry unless the dword is
  0 (0x8af142) or the text equals "127.0.0.1" (0xa8c6fc, 0x8af146..0x8af178). When the count mod 5 is 4 (0x8af196),
  it reads the mask with the same format at 0x8af218. **This matches netout.rs and its comments.**
- **0x77b10d.** 0x8ae140 formats the sender's four address bytes with "%d.%d.%d.%d" into the row's name: address
  only, no port. **0x77b145..0x77b1af** compare it with each existing row and skip a duplicate. **0x77b1be** calls
  0x8aee00, which is a call of 0x944c46 with (addr+4, 4, AF_INET), the gethostbyaddr shape. The row is added only on
  a non-zero result (0x77b1c5), and the count is incremented at 0x77b1cb. This matches "listed by sender address, once,
  only if gethostbyaddr resolves".
- **0x8aec05** (the list sockets bound to the scanned addresses): not re-read in this pass. The author cites it, and
  it fits the reading note.

## 2. Does sending from the first own address break the TCP join? No.

The row stores the sender's address only (0x8ae140, no port), so the game joins that address on port 6667. Link
listens on every own address on 6667 (`listen = own × port`), and the first own address is `answer_from`'s address, so
it is always among the listeners. `allowed_peers` is the whole `own` list, and a local connect's source is one of the
computer's own addresses. If `answer_from` fails to bind or send, the answer goes from the 0.0.0.0:6667 socket, whose
source is also an own address, which Link also listens on.

What can't be checked here, a note rather than a finding: Windows uses the strong-host send model by default. The tests
use 127.0.0.2 → 127.0.0.3 on Linux, so they can't show whether a datagram bound to the Wi-Fi address and sent to the
vEthernet address is delivered on Windows 11. The fallback covers only a send *error*, not a silent drop. The owner's
next real test answers it, and the "Not yet tried" badge stays.

## 3. gethostbyaddr

The sender is now always the first own address, the one the system picks for the internet (addrs.rs primary_ipv4),
never the WSL or vEthernet one. On Windows, gethostbyaddr of the computer's own interface address resolves locally to
its name. It can't be run here (Linux), but the condition no longer depends on a virtual adapter's reverse lookup.

## 4. netout.rs against the game's rule

- The colon count is cumulative across lines, a line with no colon is ignored, and an address is taken when the count
  mod 5 is 3. The text after the first ':' has its spaces skipped (`trim_start_matches(' ')`, spaces only, as at
  0x8af0bd).
- The scan takes four `%d` values separated by '.', stores the low byte, and skips 0.0.0.0 and the text "127.0.0.1".
  All of this matches.
- The mask line (mod 5 = 4) is not an address, which is right. IPv6 lines are read by %d as 0 or 1 conversions and
  give None, as the tests show (fe80::…, 2001:db8::1).
- One difference, harmless for `game_sees`: the game does not check sscanf's return, so on a failed scan it keeps the
  locals of an earlier scan, which can be an address or a mask. netout.rs drops that line. An earlier own address is
  already in the list, and a mask is not an own address, so `game_sees` can differ only if uninitialised stack equals
  one of the PC's addresses.
- APIPA (169.254.x) is excluded from `local_ipv4`, so a game that only reads an APIPA address gets the "type the
  address" hint. That is right, since Link doesn't listen there.

## 5. What can a player no longer see or do? Nothing.

0.1.0 answered one address. 0.1.1 answers every own address, still as one row. The typed-address hint stays, and it
names the ~net.out problem only when `gameSees` is an empty list on Windows (link_ui_check step). Installs of 0.1.0 are
not broken: the site's download reads the latest release (linkdownload), and the app's updater uses latest.json.

## Tests run

- `cargo test -p link-core` at fbd938fb: 26 passed, 0 failed.
- Fail-first: in bridge.rs, `answer_to` was put back to the first address only and `answer_from` to None (0.1.0's
  behaviour). Then 3 fail: the_unasked_answer_reaches_a_game_on_any_own_address,
  the_asked_answer_comes_from_the_first_address and this_computer. With the code restored, 26 pass.
- Not run here: link_e2e.mjs, link_ui_check.mjs, and the msvc build (the author ran them). CI "CM01/02.app Link" on
  fbd938fb was still in progress.
