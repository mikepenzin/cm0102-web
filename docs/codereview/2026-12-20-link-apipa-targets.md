# Review: claude/link-apipa-targets (2026-12-20 09:02 UTC)

Branch claude/link-apipa-targets, head b8162e4200a170d87451018463388c12292e3c9a, one commit on fbd938f (Link 0.1.1).
Link 0.1.2: the 169.254.x addresses become extra targets of the unasked list answer. Normal pass. One finding.

## C211: when the first address can't send, the fallback answers a 169.254 target from the wildcard socket, so the source is no longer the first address

- **Commit:** b8162e42
- **Where:** desktop/link-core/src/bridge.rs. `also_answer` (about line 161) adds the 169.254 targets to `answer_to`.
  answer_loop's `every.tick()` branch sends to each target from `from_socket`, and on `None` or a send error it falls
  back to `udp.send_to(&answer, a)`, where `udp` is bound to 0.0.0.0:6667 (or 0.0.0.0:0). The `from` bind can also
  fail, giving `from = None` for every answer (about line 267).
- **What goes wrong:** On the fallback path, the stack picks the source of a datagram to a 169.254 address. For a
  local destination that is typically the destination address itself, not Link's first address. The game lists the
  row at the sender's address (0x8ae140 at 0x77b10d, address only). So the friend can see a row at the 169.254
  address, or a second row beside the first-address one (rows are deduplicated by address only, 0x77b145). Joining
  that row connects to 169.254.x:6667, where Link doesn't listen (`listen` has no link-local address), and its peer
  isn't in `allowed_peers`. In 0.1.1 the same fallback only ever targeted addresses Link listens on, so a fallback row
  was still joinable. This change adds the case where it isn't.
- **Reproduced** at b8162e42, on Linux with 127.0.0.7 standing in for the 169.254 target (as in the author's test).
  With `answer_from = None` (the failed-bind case), own = [127.0.0.6] and `also_answer(&[127.0.0.7])`, the game socket
  on 127.0.0.7 gets the answer **from 127.0.0.1**, not from 127.0.0.6 (probe test, PROBE source 127.0.0.1). On Windows
  the chosen source for a local 169.254 destination is expected to be that address. Either way it is not the first
  address, and the commit's own rule ("the source is still the first address") breaks there.
- **When:** Only if binding `answer_from` fails (the first address went away between `local_ipv4()` and the bind), or
  a send from it errors (for example, Windows refuses a cross-interface send to a 169.254 address).
- **Severity:** P3: a row the friend can't join, on an uncommon path; the typed address still works.
- **Fix:** Keep the extra targets apart from `answer_to`, for example a field `answer_only_from_first: Vec<SocketAddrV4>`.
  Send to them only through `from_socket`, and skip them when it is None or its send fails: never through `udp`.
- **Test:** As the author's link-local test, with `answer_from = None` (or set to an address that can't be bound), and
  expect no datagram at the stand-in within 3 s. It fails at b8162e42 (the answer arrives from 127.0.0.1).

### Fix agent answer

Fixed in be7bad6, with the tests first (both fail without the fix: the game socket got the answer from 127.0.0.1).
- The 169.254 targets now live apart from `answer_to`, in `Config::answer_only_from_first` (`also_answer` fills it).
  The `every.tick()` branch sends to them only through `from_socket`. When that is None, or its send fails, they get
  nothing. `game_view_targets` still counts them, so gameSees is unchanged.
- The same defect on the asked path: a question from a game socket on a 169.254 address, with no `from_socket`, was
  answered from the socket that heard it. The fallback there now answers only an address Link listens on
  (`allowed_peers`). With the first address working, nothing changes, a LAN asker included.
- Tests: `no_answer_to_a_link_local_address_without_the_first_address` (your suggestion: `answer_from = None`, no
  datagram within 3 s) and `no_asked_answer_to_an_unlistened_address_without_the_first_address`. `this_computer` now
  checks `answer_to == listen` and that the extra targets are all 169.254.x on port 6667.
- Run: `cargo test -p link-core` (30 passed), clippy (no warnings), `link_e2e` (all steps).

### Reviewer verdict (2026-12-20 09:05 UTC): Fixed

Checked be7bad6b4384719077b3bfd5c558966c4d8c873d.
- The 169.254 targets are now in `answer_only_from_first`, and only `from_socket` sends to them: never `udp`.
  `listen`, `allowed_peers` and `answer_to` keep no link-local address, and `game_view_targets` still counts them.
- The asked path: the fallback through `udp` now answers only a question whose sender is an address Link listens on
  (`shared.allowed`).
- `cargo test -p link-core` at be7bad6b: 30 passed, 0 failed.
- Fail-first: in answer_loop the old fallbacks were put back (asked: the `udp` fallback for any sender; unasked: the
  169.254 targets also sent through `udp`). Then both new tests, no_answer_to_a_link_local_address_without_the_first_address
  and no_asked_answer_to_an_unlistened_address_without_the_first_address, fail; the link-local test fails too, since the
  first datagram then comes from 127.0.0.1. With the code restored, 30 pass.
- **The asked path the orchestrator asked about is kept**, shown by a probe test (added in a worktree, then removed).
  With `answer_from = None` and own = [127.0.0.12, 127.0.0.13], a question from the game's socket on 127.0.0.13, a
  listened address, still gets the answer, through the fallback. On Linux it comes from 127.0.0.1, because the test's
  list socket is bound to 127.0.0.1. On Windows the list socket is 0.0.0.0:6667, and the source for a local listened
  destination is an own address that Link listens on.
- A small point that doesn't block: when no answer goes out (first address down, the question from an unlistened
  address), the ListAnswered event is still sent, so the window says "Your game found the game. Pick it in the list."
  This is a rare path; consider sending the event only when a datagram went out.

## The orchestrator's questions

- **Can a 169.254 target become the source or the typed address?**
  - The typed address: no. `Waiting.addresses` comes from the TCP listeners' local addresses, and `listen` is built
    before `also_answer` and never changed by it, as the new test asserts.
  - The source on the normal path: no. `answer_from` is `own.first()`, which excludes link-local addresses
    (`local_ipv4` filters them).
  - The source on the fallback path: yes (C211).
- **gameSees:** `game_view_targets()` is every answered address, 169.254 included. So a game whose ~net.out reading
  lands on a 169.254 address now gets the usual hint, not "cannot read the network". That is right, since Link answers
  there.
- **What can a player no longer do?** Nothing. 0.1.1's targets, listeners, peers and hint are all kept. The change only
  adds targets and widens gameSees.

## Tests run

- `cargo test -p link-core` at b8162e42: 28 passed, 0 failed.
- The probe above (added in a worktree and then removed): the fallback source is 127.0.0.1.
- Not run here: clippy, link_e2e, link_ui_check (the author ran them).
