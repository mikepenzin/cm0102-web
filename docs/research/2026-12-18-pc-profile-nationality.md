# Research: cut Profile lines on a PC joiner (CM01/02.app Link, 18 December 2026)

Status: research and fix, 18 December 2026. The fix of section 6 is built (section 8); a Bosman joiner in Classic mode since 19 December (section 12). Terms: `GLOSSARY.md` (Host, Human manager, CM01/02.app Link,
Widescreen mode, Classic mode). Addresses are of the clean 3.9.68 `cm0102.exe` (SHA-256 `0c78e7da…bff86`, the
manifest's), read with capstone. Function map names are hints only.

## 1. The report

First mixed online game: the host in the browser (Bosman Edition, game 0.8.1), a friend on the standard PC game 3.9.68
through CM01/02.app Link. On the friend's screen:

| Screen | Host shows | PC joiner shows |
|---|---|---|
| Profile, header line of a player | `Born <date> (Age 37). English (22 caps/1 goal).` | `Born <date> (Age 37).` |
| Transfer tab, header line of another player | the full line | `Born <date> (Age` |
| Profile tab, Preferred Foot | `Right Only` | `Right` |

## 2. Answer in short

Not a data mismatch. Each cut is the first line of a text that the PC joiner wrapped, in a widget one line tall, because
the widget the host sent is narrower than the text in the joiner's font.

- Header line: the host lays this line out in Widescreen mode with screen-pixel text widths and sends the widget rect
  converted to classic coordinates. The widget is sized to the text and centred, so on an 800x600 joiner it is about
  800/1280 = 0.625 of the text's width. The joiner's text draw wraps and the widget shows only line 1.
- Preferred Foot: the host had the option **Hidden attributes column** (`hidden_attributes`, a 4th column of the
  attribute cells). Four columns in the classic box leave about 45 px for a value, too narrow for `  Right Only` in the
  joiner's small font; the host's widescreen columns are 1.6 times wider. `Right Only` is the original's own text
  (0x87aa76, string 0xa86338: right foot 15 or more and left foot under 8), not a Bosman text.

The joiner holds no game data (reading note `2026-10-27-network-code-reading.md`, section 6: `run_network_client`
0x7fdc00 makes no database call, widget text arrives as text, opcode 8). The nationality, caps and names are formatted
on the host into one string, so the PC game cannot read nation records, caps or string tables differently. No game
state, save or match is affected. What a PC joiner sees wrongly is layout only (section 5).

## 3. The header line in the original

`staff_screens_build_profile_screen` 0x870700, the same for every tab of the profile:

- 0x874e6a..0x874f31: the caps part into [esp+0x314] with `langlib_sprintf` 0x66f4e0: `(<%d - caps> caps/<%d - goals>
  goals)` 0xa84fe8, `(<%d - caps> caps/1 goal)` 0xa84fcc, `(<%d - caps> caps)` 0xa84fb8, `(1 cap/…)` 0xa84f9c,
  `(1 cap/1 goal)` 0xa84f8c, `(1 cap)` 0xa84f84; with no caps, `(capped at B Team level)` 0xa84f5c or `(capped at U21
  level)` 0xa84f44 (0x874f72..0x874fc8). The caps and goals bytes are staff +0x22 and +0x23 (the Bosman Edition's
  `rt_caps_full`/`rt_goals_full` read the same counts, `tools/recomp/caps_wide.py`).
- 0x874f5b: `sprintf` 0x944c9f of `%s. %s %s.` 0xa84f78 into 0xde1f64 (born and age, nation name, caps part), or
  `%s. %s.` 0xa84f3c at 0x874fe5 with no caps part. One string.
- 0x875009: the text object takes it (0x4ae660); 0x875048 and 0x875093 add the first and second nation's names as
  links (0x4ae8a0, link kind 0x7d5, names from 0x6181d0 and 0x53b3d0).
- 0x8750f5: `Text::draw_wrapped` 0x4aeaf0 (comp_text) with x1 0x6e, x2 0x30c, font 3, flags 3.

`Text::draw_wrapped` 0x4aeaf0:

- 0x4aeb54: measures the whole text (`text_width` 0x5e5ad0) against x2 - x1 + 1; if wider (or it holds a line feed,
  0x946540), splits it into lines of 0x1f5 bytes at 0xadae1c, measuring each (0x4aedef).
- 0x4af14c..0x4af1c7: flag 1 centres each line: x1 + (box - width) / 2 .. that + width - 1 (width at 0x4af16f). So the
  widget is as wide as the text.
- 0x4af1e9..0x4af1fb: flag 2 makes a widget for the first line only.
- 0x4af298: one label widget per line (widget create 0x55f990), one grid row tall.
- 0x4af2a2 onwards: a button over each linked name, placed by text widths (0x4af58b, 0x4af66f).

## 4. Where the width goes wrong: the runtime, not the original

- `src/recomp_rt/win/display.c`, wrap `comp_text` (0x4aeaf0): in Widescreen mode x1 and x2 are given in screen pixels,
  the five width calls inside it are in `TRUE_WIDTH` (`tools/recomp/widescreen.py`), and `widget_create` scales only
  the y of its widgets (`from_comp_text`). So on the host the header widget's x1..x2 is the real text width in
  1280-wide pixels.
- `src/recomp_rt/win/net_scale.c`, wrap `net_get_fields` (0x5ee4a0 from `Display::send_screen_section` 0x562370): every
  rect on the network is made classic, x times 800/1280. The text itself is not scaled (fonts are the same pixel
  sizes, `2026-10-16-hd-text.md`), so the joiner's widget is 0.625 of what its text needs.
- The joiner (`Display::process_command_packet` 0x564080 builds the widget at 0x565c11) draws with the text draw
  0x5e6d80, which wraps in the widget's box; the box is one row, so the rest is not shown.
- `net_scale.c`'s head comment says a comp_text widget "may draw up to 2 pixels off" on a joiner. That holds for its
  position, not its width: the comment is wrong for widths.

The cut points fit the ratio: the joiner keeps the words that fit in about 62 % of the line's width, for example
`Born <date> (Age 37).` of the 49-character line. A Bosman joiner in Widescreen mode widens the rect back
(`rt_net_screen_x`) and sees the whole line, which is why Bosman-to-Bosman games did not show it.

Who is hit: any joiner in Classic mode of a host in Widescreen mode. The standard PC game is always Classic, so every
CM01/02.app Link joiner of a widescreen host (the browser's default, and the PC Bosman Edition's) has it. A PC Bosman
joiner set to Classic has it too.

## 5. What else a PC joiner sees wrongly (all layout, none data)

1. **Every `Text::draw_wrapped` 0x4aeaf0 text**: 87 direct calls in the exe. By the function map's files (hints):
   club screens 17, staff screens 16 (ten in 0x870700: 0x870cd9, 0x870d32, 0x870e24, 0x870f62, 0x8750f5,
   0x875e4e, 0x876819, 0x876bfe, 0x879e0e, 0x879e79; three in 0x87a510), transfer screens 13, contract screens 11,
   manager screens 7, competition screens 6, gui utils 3 (the confirm box, 0x591…), the news screen 3 (0x7885a4,
   0x788f70, 0x78901a in 0x7881e0), file screens 2, search screens 2, and single calls (media response 0x742ad0,
   staff note 0x7965c0, and others).
   - With flag 1 (centred) the widget is text-sized: the line is cut to about its first 60 %.
   - Without flag 1 the line widget is the whole box, but the host wrapped its lines at the 1280-wide box, so each
     line holds up to 1.6 times what the joiner's box takes: **news text and other long texts lose the end of every
     line** on a PC joiner. This is the most visible one.
   - The **name buttons** over linked names (news names, the nation in the header) are placed by the host's widths and
     shrunk by 0.625, so on the joiner they do not sit over the drawn names: a click on a name can open nothing or
     another name's screen. Not game data, but a wrong click target.
2. **Widgets sized or placed after a text** by other screen code: the non-`TRUE_WIDTH` calls of 0x5e5ad0 get classic
   widths (`display.c` `text_width`, width x 800 / 1280) to lay out in classic coordinates. A widget sized to a text
   that way is also 0.625 of the joiner's text. Which screens do this is not listed here (each call site would need
   reading); the profile header is not one of them.
3. **The Hidden attributes column** (Club Legends option): the 4th column narrows the value columns in classic
   coordinates (`tools/recomp/hidden_attributes.py`, cell area 0x22e to 0x1be at 0x87a8a4, 8 grid columns at
   0x87a6ee), so long values such as `Right Only` (and `Left Only` 0xa86374, `Either` is short) wrap on a PC joiner.
   The same cut shows for the host itself in Classic mode with the option on: that one predates online play.
4. Checked and not affected: nation names, caps, goals, ages, club and staff names, money and dates all reach the
   joiner as text formatted by the host. The 3.9.68 joiner formats none of them from records.

## 6. The fix

**On the host: lay out a joiner's screen as a classic game would.** The host builds each human manager's screen in that
manager's own Display: `ScreenManager` slot record +0x28 (0xb74c4c + slot x 0x300) is 0xb77c94 (Display 0, the host's
own) or 0xca72f5 (Display 1) for a remote slot (0x7ff6d3, 0x7ff724, 0x7ff729); the slot being built is 0xb77c7a.
While the slot being built has Display 1:

1. `display.c` `comp_text`: do not widen x1 and x2 (classic box), and `widget_create` scales its x as for any other
   widget (no `from_comp_text` exception). `net_get_fields` then gives the classic values back.
2. `display.c` `text_width`: return the true width (no x 800 / 1280) for every call, as in Classic mode.

The joiner then gets exactly what a classic host sends, which every joiner already handles (a widescreen Bosman
joiner widens it, as it does for a classic host today). The host's own screen is unchanged.

Notes and limits:
- A widescreen Bosman joiner of a widescreen host then gets classic-wrapped text, widened: lines a bit shorter than
  today, the same as with a classic host. Acceptable, and the click targets become right on every joiner.
- Bigger text on the host (0.8.0 slice 18, `text_size.py`) measures with the host's bigger font: widgets come out wider
  than the joiner needs, never narrower.
- The Hidden attributes column is a separate decision: the fix above does not widen classic columns. Options: draw a
  joiner's profile with three columns (the option belongs to the host's player; a 3.9.68 joiner cannot have it), or
  leave it. Removing the column for joiners changes what a Bosman joiner sees: **Needs the owner**.

Risk to same-save: low. The change reads the slot's Display and changes only widths and rects of widgets built for a
remote Display; no game decision reads widget geometry or text widths (the runtime's own measure, `names.c`, uses
`RT_RETURN_ADDR` and is left out). Single-player has no Display 1 slot, so `same-save-check` runs the same code as
today; it is still the check to run, plus a network check: host in Widescreen mode, joiner in Classic mode, the
profile header, a news item and a news name click, comparing each joiner widget's rect with its text width
(`tests/smoke` LAN run, or `tests/online/browser_two_pages.mjs` with the joiner in Classic mode). A test that fails
first: on today's main the joiner's header widget is narrower than its text.

## 7. Not verified here (at the time of the research; see section 8)

- No game ran in this container (no engine build); the cause is from the code. The cut points match the 0.625 ratio
  but were not measured.
- That the host had the Hidden attributes column on is inferred from `Right` (it fits in 3 classic columns, not in 4).
  The host's settings can confirm it.

## 8. The fix as built (18 December 2026)

`src/recomp_rt/win/display.c`, `display_plain_joiner`: the slot being built (0xb77c7a) has Display 1 (0xca72f5) in its
record (+0x28 of the records of 0x300 bytes from 0xb74c24), and its manager's connection is a plain one (section 11).
Then, in Widescreen mode:

- the wrap of `Text::draw_wrapped` 0x4aeaf0 leaves x1 and x2 classic;
- the widget create 0x55f990 scales the x of comp_text's widgets as any other (no `from_comp_text` exception);
- the wrap of the text width 0x5e5ad0 gives the original's width for every call, with the original's text sizes
  (`text_size_normal` in `text_size.c`, for a host with `text_size = large`).

The host's own screen (Display 0) is built as before, and so is a Bosman joiner's (section 11).
`RECOMP_NET_HOST_LAYOUT=1` (tests only) keeps the old screens for every joiner.
The Hidden attributes column: section 9.

The test, `tests/smoke/network_text_run.py`: one LAN game with the host in Classic mode and one with the host in
Widescreen mode, a joiner in Classic mode in both; the joiner's news heading, the text of a Please Confirm and the
profile's title and header line must be the same pixels in both. On main (the build before the fix) all four
differ: "Barnsley appoint Player" for "Barnsley appoint Player Two as manager", "Control the Barnsley", "29. Matthew"
for "29. Matthew Ghent (Barnsley)", "Born 5.10.80 (Age" for "Born 5.10.80 (Age 20). English.". With the fix all four
are equal. The rest of those screens may differ: a host in another mode plays another day (in this run another
player of the joiner's squad was injured), as the display mode always did. The host's own news and Manager Status
dumps are the same before and after the fix in both modes.

## 9. The owner's decision: a joiner's profile has three columns (18 December 2026)

The owner decided: a joiner laid out as Classic (the PC game) gets the original's three-column profile, without the
Hidden attributes column, even when the host has it on; the host keeps its four columns.

Built: `src/recomp_rt/win/groups.c` `rt_hidden_columns` (called by the profile build 0x87a510 at 0x87a54f,
`tools/recomp/hidden_attributes.py`) turns the column off while the slot being built is a plain joiner's
(`display_plain_joiner`, section 11), in either host mode. A Bosman joiner keeps the column (the orchestrator's
correction of the first build, which gave every joiner three columns). The desktop Bosman Edition's form of the option
(a second page behind a button, `page_mode`) is unchanged.

Test: `tests/smoke/network_text_run.py`, run `hidden` (host in Widescreen mode with `hidden_attributes = on` and
the browser's column, `RECOMP_HIDDEN_COLUMN=1`, a plain joiner): the joiner's attribute table equals that of the run
without the option, and the host's own profile differs from it (the 4th column, "Hidden"). Runs `bosman` and
`bosman-old` (a Bosman joiner, the option on): the joiner's profile has the 4th column, and its news, Please Confirm
and profile equal those of `bosman-old`, where `RECOMP_NET_HOST_LAYOUT=1` keeps today's screens.

The same test also clicks the nation in the joiner's profile header ("English.", a link of 0x4ae8a0) and checks that
it opens the same screen as with a classic host: the link buttons sit on the names.

## 10. "Double clicking an awful lot" on the PC joiner (second report, 18 December 2026)

Three causes are possible, and the code supports all three; only the first is this branch's.

(a) Buttons off their text. Only the links of `Text::draw_wrapped` 0x4aeaf0 (names in news, the nation in the
profile header) were placed by the host's widths (section 5); the fix puts them on the names (section 9's check).
Ordinary buttons were never off. So (a) explains only misses on linked names.

(b) One press acts twice. The client loop `run_network_client` 0x7fdc00 sends a click when the widget under the
pointer differs from the last one it sent (0x7fdf2c; the last one is kept at 0x7fe1e8 and not cleared by a new
screen). While the button is still down when the host's next screen arrives, the button under the pointer on that
screen has another index, so the press goes again (reading note `2026-10-27-network-code-reading.md`, section 11).
A Bosman joiner's runtime stops this (`user32.c`, the rule at the poll's return 0x7fdf1c, `nc_resets_in`); the
standard PC game does not have it. It happens when the round trip is shorter than the press.

(c) Presses lost while the joiner waits. `Display::send_widget_click` 0x568560 clears the Display's ready flag
+0x12f551 after a click (0x56948f); only the host's screen draw (opcode 3, 0x565ea6) or its answer (opcode 9,
0x567470) sets it again. The client loop polls the mouse only while the flag is set (0x7fdef1, je 0x7fe1f1), and
the poll sees only the button's level (0xb67a34). So a press that starts and ends within the round trip after the
previous click is lost, and the player clicks again. Through the relay (browser host, relay, CM01/02.app Link) the
round trip is longer than on a LAN, so this is the likeliest cause of "clicking twice". A Bosman joiner's runtime
runs the poll once more for a press that ended between polls (reading note, section 15); the standard game does not.

What the host can do, and the proposal: (b) and (c) are in the standard game's own client loop, which the host
cannot change. The host can drop a click from a plain connection that arrives too soon after it sent that
connection a new screen for a person to have seen it (b); nothing on the host makes a lost press (c) reach it, but a
shorter round trip helps (the relay's 50 ms batches for plain channels, the Link app's own forwarding). Both are
click handling with their own risk and tests (a native joiner without the runtime's click rule, a delayed
connection), so they belong on their own branch.

## 11. Only plain joiners (18 December 2026)

The first build laid out every joiner's screen as Classic and gave every joiner three columns. The orchestrator asked
that both apply only to the standard PC game, so that browser (Bosman) friends keep today's layout and the Hidden
attributes column. The host knows which connection is which:

- `net_core.c`: a joiner's connection is plain when the relay marked its channel plain (`host_net.h` `hn_plain`,
  `host/net_web.c`): CM01/02.app Link with the standard game, let in without the `BOSMAN HELLO` join check
  (`check_pending`). `nc_plain(handle)` gives it. `RECOMP_TEST_PLAIN_CHANNELS=1` (tests only) takes every joiner's
  connection as plain, for a LAN test.
- `display.c` `display_plain_joiner`: from the slot being built to its connection, as the original sends to it. The
  slot record's +0 is the manager's network slot n (stored at 0x7ff6ef); `Network::send_packet` 0x77ac30 sends to slot n
  through the connection index at Network +0x4b8 + 2n (0x77adad; the Network object at 0xb77c90); and
  `TcpIp::send_to_connection` 0x8ae8d0 takes the socket from the table at TcpIp +0 (0x8ae8d1..0x8ae8f6), which is the
  runtime's handle.

A host on a computer (native build) has no plain connections (`hn_plain` gives 0 in `net_posix.c` and `net_win32.c`),
so its joiners keep today's screens. A Bosman joiner in Classic mode of a widescreen host still sees the cut texts
(the host cannot see a Bosman joiner's mode): a known limit, as on main. Section 12 lifts it.

## 12. A Bosman joiner tells its mode (19 December 2026)

A player's report: a friend in the browser game set to Classic mode joined a host in Widescreen mode and saw the cut
texts of section 1 ("29. Matthew" for "29. Matthew Ghent (Barnsley)", "Born <date> (Age"). The limit of section 11.

**What travels.** The join block of a Bosman joiner (`net_core.c` `hello`, the runtime's, not the original's: the
original sends nothing before its first packet, reading note `2026-10-27-network-code-reading.md`, section 3) has one
more line, its display mode:

    BOSMAN HELLO 1\nversion=<v>\npassword=<p>\ndisplay=classic\n\n      (or display=wide)

The mode comes from `settings.txt` at the start (`display.c` `win_read_settings`, `nc_set_classic`); it applies at the
next start (options_screen.c), so it cannot change during a game. The block is at most 153 bytes with net_core.c's
limits (version 31, password 71), within its 192-byte buffer, a host's 256-byte read (`check_pending`) and the PC
bridge's `HELLO_MAX` (256).

**The host.** `check_pending` reads `display=` with `block_value`, as it reads `version=` and `password=`, and the
accepted connection keeps it (`Sock.classic`). `nc_classic(h)` is 1 for a plain connection or one whose block said
`classic`. `display.c` lays out a joiner's screen the classic way of section 8 when `nc_classic` is 1
(`display_classic_joiner`, used by the wraps of 0x4aeaf0, 0x55f990 and 0x5e5ad0); the three-column profile of section
9 stays a plain joiner's only (`display_plain_joiner`, groups.c), so a Bosman joiner in Classic mode keeps the Hidden
attributes column. The slot to connection walk is section 11's, read again for this change in the clean exe:
0x7ff6d3 (`mov edi, 0xb77c94`), 0x7ff6ef (the network slot into the record), 0x7ff724/0x7ff729 (Display 1 0xca72f5
into record +0x28), `Network::send_packet` 0x77ac30 at 0x77adad (`mov ax, [esi + edx*2 + 0x4b8]`), and
`TcpIp::send_to_connection` 0x8ae8d0 at 0x8ae8d1..0x8ae8f6 (the socket from the table at TcpIp +0).

**Old versions, both ways.**
- An older joiner (before this change) sends no `display=` line: `block_value` gives an empty value, the connection is
  not classic, and the host lays out its screens as before (the host's layout, the cut texts in Classic mode).
- An older host reads the new block as before: it checks the first line, then takes only `version=` and `password=`
  (`block_value` looks for its key in each line and skips the others) and waits for the empty line. The extra line is
  ignored, and the joiner gets today's screens.
- The join check stays version-strict (`BOSMAN VERSION`), so in practice a host and its joiner run the same release;
  the two cases above are what a mixed pair would do.
- The PC Bosman desktop by address (`web/onlinepc.mjs`): the bridge answers the block and takes it out, and the
  connection goes on as a plain channel. A plain channel is already laid out as Classic (section 11), so a Classic PC
  Bosman joiner gets it; one in Widescreen mode gets classic text widened, as from a classic host (section 6, notes),
  and the three columns, both as before this change. The bridge's test sends the longest block with its display line.

**Not changed.** A Bosman joiner in Widescreen mode, the host's own screen, a game without joiners (no Display 1 slot,
so same-save runs the same code) and every joiner of `RECOMP_NET_HOST_LAYOUT=1`.

**Tests.** `tests/net/test_net_core.c`: the block names `display=classic` or `display=wide`. `tests/net/test_relay.c`:
a block without the line is not classic, `display=classic` is (and not plain), `display=wide` is not.
`web/test/onlinepc.test.js`: the longest block with the line passes the PC bridge. `tests/smoke/network_text_run.py`:
run `bosman` (host in Widescreen mode with the Hidden attributes column, a Bosman joiner in Classic mode) must have the
news heading, the Please Confirm text, the profile's title and header line and the nation's link of the `classic`
run, and keeps the 4th column; `bosman-older` (`RECOMP_TEST_OLD_HELLO=1`, a joiner that sends no mode) equals
`bosman-old` (the old layout); `bosman-wide` (a Bosman joiner in Widescreen mode) equals `bosman-wide-old`.
