# Review: claude/classic-attribute-colours (2026-12-21 20:30 UTC)

Branch claude/classic-attribute-colours, head b6ada48e73bb12df3bed58d8b737372156f3eb1c, one commit on main 10848d722. It
gives the Classic value of attribute_colours the colours of the PC game's "coloured attributes" patch. The changes are in
attr_scheme.h, test_colours.c, the descriptions in options.c and site/index.html, a comment in columns.c, and the research
note. No findings; three notes for the owner and the author below.

## The patch, decoded independently
Source: nckstwrt/CM0102Patcher, Patcher.cs line 49 (master), "colouredattributes". The third HexPatch writes 56 bytes at
file offset 5660904 = 0x5660E8. In our cm0102.exe that is the slack at the end of .text: raw 0x1000..0x567000, virtual size
0x5650E5, so VA 0x9660E8, all zeros before the patch.
- Bytes 0..14 are code: push edx; mov edx,[esp+0x10]; mov cx,[edx*2+0x9660F6]; pop edx; ret.
- Byte 15 is one nop.
- Bytes 16..55 (VA 0x9660F8) are 20 little-endian words: C614 C610 C60F C60E C58C E70B F788 FFC4 FFC0 FFE0 FFE0 FEE0 FE80
  FDE0 FD80 F480 F380 F2C0 F1C2 F162.
- All 20 equal attr_classic[0..19] on the branch, value by value.

Which word is value 1: the first two HexPatches put "call 0x9660E8" at VA 0x87ABF1 and 0x87AFA3. There the original reads
one colour, mov cx/ax,[0xAEBDEC], just after sprintf(0xDE1F64, "%d", value). The strings sit at 0x98806C (file 0x58806C,
"%d"), and the value is pushed as edx at 0x87AF93. At the call, sprintf's three arguments are still on the stack, so after
the routine's push edx, [esp+0x10] is the printed value. It reads [value*2 + 0x9660F6], so value 1 is VA 0x9660F8, the
first word. So index 0 is value 1, as attr_scheme_colour uses it. (Original code read in orig.dis at 0x87AF86..0x87AFBF and
0x87ABE2..0x87AC10.)

## Checks
- colours test, built alone (cc -I src/recomp_rt/win tests/colours/test_colours.c) on b6ada48e: "colours: ok". With
  10848d722's attr_scheme.h put back it prints 27 FAIL lines, as the author says.
- Nothing else reads the Classic table: the browser's Settings row (web/settings.js:36) only names the value, and
  gamecolours.js passes the scheme to the game. Bosman (the default) and Off are untouched (same constants, same test lines).
- Not rerun: the native build, npm test and same-save. These stay the author's, and same-save is still running.

## What can a player no longer see or do
In Classic they no longer see the green of 9 to 12 or the blue grey of 5 to 8. The orchestrator reports the owner agreed to
this. A player who liked the old Classic has no way back to it; Bosman and Off are unchanged.

## Notes (not findings)
- Owner: "nothing of the patcher is copied (no licence)" (docs/features/patcher/README.md:5 and every patcher feature
  page). No code is taken: the branch has its own table lookup in attr_scheme_colour. But the 20 numbers are the patch's
  data, word for word. Whether 20 RGB565 colours, which are facts about how the screen looks, count as copying is the
  owner's call, not a code defect. The source is named in attr_scheme.h and the research note, which is honest either way.
  If the owner says no, the same look can be picked by eye from the player's screenshots.
- Text: 1 to 5 are not quite grey. C614 is (198,194,165) and C58C is (198,178,99): a pale beige that goes to khaki at 5.
  options.c, site/index.html, attr_scheme.h and the research note all say "pale grey". Harmless, but "pale beige" or
  "pale grey-yellow" would be closer.
- site/index.html:367 still says "classic (dark red for 20 down to grey for 1)". It is in the "What it adds" list of an
  earlier release, so it is history, but it describes what Classic looks like.

### Reviewer note (2026-12-21 20:31 UTC)
New head 5ae91035333e068ce402f20e37d047a35f464461 (one commit on b6ada48e). The author's answers to the notes:
- (1) goes to the owner.
- (2) is taken. The commit changes "pale grey" to "pale beige" in the six files, in words only. In attr_scheme.h only the
  comments change; the 20 constants are the same, so the decode above still holds. The "pale grey" left in the repo is about
  other colours (the Best XI research note).
- (3) is left as it is: it is an earlier release's list, which is a fair reason.
Still no findings at 5ae91035. Same-save is still the author's and still running.
