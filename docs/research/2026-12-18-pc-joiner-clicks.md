# A PC joiner's clicks through the relay ("double clicking an awful lot")

18 December 2026. Report: a friend on the standard PC game 3.9.68 joined a browser-hosted game (Join from the PC
game, relay, CM01/02.app Link) and said navigation was "double clicking an awful lot, like it was too fast to
handle". Causes (b) and (c) of section 10 of `2026-12-18-pc-profile-nationality.md` are in the standard game's own
client loop `run_network_client` 0x7fdc00, which we cannot change. This branch does what the host can.

## What the standard game's loop does (re-read in the clean 3.9.68 exe, SHA-256 0c78e7da…, as in manifest.tsv)

- A click is opcode 6 (`Display::send_widget_click` 0x568560, opcode written at 0x5685e4). It carries all the fields of
  the widget under the pointer (`net_scale.c`, get_fields at 0x568713): it names a real widget of the screen the
  joiner shows. So a click cannot be told from its bytes to be the second of one press: the screen it names is the
  new one, and it is valid there.
- The loop polls with `Display::poll_input` (call 0x7fdf17, result at 0x7fdf1c) and sends a click (call 0x568560 at
  0x7fe1df) only when the widget differs from the last one (`cmp di, [esp+0x10]` at 0x7fdf2c). 0x7fe1e8 stores the
  poll's result as the last one, after a send and after a poll with no widget (-1, 0x7fdf26). A new screen (opcode 0)
  does not touch it. So a press still down when the next screen arrives clicks that screen too: cause (b).
- The send clears the Display's ready flag +0x12f551 (0x56948f). Opcode 3 (draw, case 0x565e8c, the flag set at
  0x565ea6) or opcode 9 (case 0x567439, the flag set at 0x567470, then a full redraw 0x55f300 at 0x567494) set it
  again, and the loop polls only while it is set (`cmp [ecx+0x12f551], ebp; je 0x7fe1f1` at 0x7fdef1). Opcode 9
  reads no byte of its packet: whether it sets the flag depends on the joiner's own Display (+0x12f53b, 0x567444).
  A press that begins and ends before the host's answer arrives is lost: cause (c).
- The host's answer to a click is opcode 9 alone: 0x802d00 empties the buffer (0x802d33), writes 9 (0x802da6), length
  1, and sends it to each remote channel with `Network::send_packet` 0x77ac30 (0x802e1d): 5 bytes on the wire. So the
  page's answer for a click held back is the host's own packet, and acts as it does.

## The host's side

**(b) Held back.** On a plain channel only (`hn_plain`: the standard game through Link or the server's PC address),
the host's page (`web/online.js`, `createPlainClicks`) reads the original's framing (a 4-byte little-endian length,
then the body; 0 or 50,000 and more is no packet of the game, 0x77ac30, and then the filter leaves the channel alone)
both ways. A click (opcode 6) is held back when:

- the host sent the channel a new screen (opcode 0) since the channel's last click, and
- it came less than `PLAIN_HOLD_MS` (200 ms) after that last click, and
- (since 28 December 2026) it names another widget number than that last click: `2026-12-28-guest-second-press.md`, "A
  guest on the standard PC game".

Why that test, not the time since the screen alone: both clicks of one press leave the joiner's game one round trip
apart (click, the host's screen, the resent click), and the second is only sent while the button is still down, so
their gap at the host is the round trip and is shorter than the press (a person's click lasts about 100 ms). A
person's own next click on a new screen comes after they saw it: the round trip and a reaction later. The test needs
no estimate of the link's delay. Two clicks of one press with no new screen between (a text entry ended by a click on
Next: the field, then Next; the host answers the field with opcode 9 only) both pass.

The joiner's loop would then wait for ever (no answer, its ready flag stays clear), so the page answers the click it
held back with the host's own answer to a click, `01 00 00 00 09`, put where the host's stream is between two
packets. The joiner redraws the screen it shows and polls again; its last widget is the one it sent, so the press
that is still down sends nothing more.

Browser and Bosman joiners are not filtered: their runtime has its own rule (`user32.c`, 0x7fdf1c).

**(c) Shorter wait.** The page sends each channel at most one frame each 50 ms (`BATCH_MS`); bytes after a quiet 50 ms
go after 2 ms. The host's answer (opcode 9) goes after 2 ms, and the screen that follows a few ms later waited for the
rest of the 50 ms. For one second after a plain channel's click (`PLAIN_REPLY_MS`), its bytes now go after 2 ms
(`QUIET_MS`). That narrows the time in which the joiner shows the old screen and is ready again. The relay app
(`online.mjs`) passes frames on at once; Link sends the game's bytes after at most 4 ms (`BATCH_WAIT`,
`desktop/link-core/src/bridge.rs`) with `TCP_NODELAY`; the server's PC address sets no delay either (`onlinepc.mjs`).
Nothing there to shorten.

## Measured

`web/test/plainclicks.test.js`: the relay app, a host page and an emulated host game, and a plain joiner that runs the
loop above (no click rule) behind a link of 40 ms each way.

| | main | this branch |
|---|---|---|
| One press of 250 ms: clicks at the host | 2 (two screens on) | 1, and the joiner polls again |
| Press to the next screen on the joiner (median of 5) | 139 ms | 96 to 100 ms |
| Four presses about 3 a second, each its own | 4 | 4 |
| Field then Next in one press | both | both |
| A browser joiner's held press | not filtered | not filtered |

From this container to the deployed relay (`https://online.cm0102.app/v1/health`): TLS ready in 140 to 320 ms, an
answer in 280 to 600 ms, so the real round trip host, relay, friend is likely longer than the test's, and the press
lost while it lasts (c) can only be shortened, not removed, from the host's side.

Not tested: a real 3.9.68 game (as for the rest of joining from the PC game).
