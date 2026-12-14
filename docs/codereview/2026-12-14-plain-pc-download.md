# Review: claude/plain-pc-download at 296a03b5

Commit 296a03b5: "Saved games: Download for the PC game (without the Bosman Edition)". Page only: `web/pcsave.js`, an item in
a save's ⋯ menu (`web/saves.js`), early access `plain-pc-download`. No finding.

## Checked, and holds

- **Container parsing** (`web/pcsave.js`):
  - `SaveFile.open` reads the header (version, archive id, count, rows of 0x10c bytes: offset, size, name of 260).
  - A stored part (version 1) must have `raw.length >= size`. A coded part (version 2 or 4) is decoded with
    `decodeRuns`, and its length must equal the row's size.
  - `splitMerged` checks:
    - the mark `BEPARTS1` and a count of at most 100000;
    - each name: 1 to 259 bytes, no `\ / : NUL`, ending `.tmp`, of the merged part's own type (`typeOf`);
    - each size inside the part, and no bytes after the last file.
  - A name that would clash with another part (case-insensitive) is refused. So is a copy over 999 parts (the
    original's limit, `cmp edi, 0x3e7` at 0x932a3e).
- **Order:** the header rows go in the original rows' order, and the bytes in the original offsets' order. A merged
  part's files go in its place in both. My probe built a save whose rows run in the reverse of its offsets, version 1
  and version 2. The copy's rows were `bosman_rules.dat, bosman_season.dat, staff history.tmp, fixtures_2001..2003.tmp,
  index.dat, general.dat`, each part's bytes equal to the source, and the split files equal to the merged files.
- **A row made for a split file** is zeroed, then given offset, size and a Latin-1 name of at most 259 bytes. A kept
  part's row is copied whole, with only its offset rewritten. Rows past the new count stay as they were. The original
  reads only `count` rows.
- **Damaged input (fuzz, 3000 runs):** truncations, flipped bytes in the parts, and a random offset or size in a row.
  - 2184 were refused with a keyed message.
  - 816 made a copy. 65 of those copies could not be read back: in each, the damage was in a part that is not merged,
    which the copy carries over as it was, as the ordinary Download does.
  - There were no other errors and no hang (5 s limit per run). A damaged merged part is always refused.
- **The original's load** (cm0102.exe):
  - 0x82acb5 pushes 0xa813ac, the string `*.tmp`, and 0x82acbc calls `zextract_matching_files` 0x933320 with it.
  - The name test 0x933a00 compares the text after the `.` (`push 0x2e` and `call 0x946540` at 0x933aac..0x933aaf).
  - So a `*.parts` part, and the `bosman_*.dat` parts, are not extracted by that path.
  - I did not re-trace every exact-name `zopen` 0x9326e0. The claim that the original opens no `bosman_*.dat` by name
    rests on `docs/research/2026-10-17-season-save-part.md`.
- **The ordinary Download** stays as it was. Its handler and its button are not in the diff. The new item has its own
  `data-pc` and reads the save with `readBlob`, and nothing writes the file in the browser. `plainSave` returns the
  save's own blob when it has no merged part.
- **The server:** it imports `saves.js`, which now imports `pcsave.js`, and `pcsave.js` is in `PAGE_FILES` (staged).
  The module uses only `Blob` and `DataView`, which Node has.
- **Early access:** locked, the item shows the name dimmed and the locked line, with no button, and a press is
  ignored (`pc.access().state === 'locked'`). Open, it is a button, with the badge for a Club Legend.
  `account.onAccountChange` redraws the list.
- **What can a player no longer see or do?** Nothing. The ⋯ menu keeps Edit in Squad Hub and Delete, with Delete last
  and in red (review-check, computer and phone).

## Remarks (not findings)

- **R21:** nobody has loaded a copy in plain CM 01/02 3.9.68 yet. The test with real saves is skipped here (no game
  files). The first player who uses it is the proof, so the README or the item could say so while it is in early
  access.

## Evidence

- `npm test` on 296a03b5: 741 tests, 734 pass, 0 fail, 7 skipped. `pcsave.test.js`: 8 ok, 1 skipped (real saves).
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `test/review-check.mjs`: exit 0, with the ⋯ menu checks (computer, phone, open, Club Legend) ok.
- The order and fuzz probe: a temporary file built on `pcsave.test.js`'s builders, deleted afterwards.
- CI run 49289783877 (Web) on 296a03b5 was still in progress when this was written.
