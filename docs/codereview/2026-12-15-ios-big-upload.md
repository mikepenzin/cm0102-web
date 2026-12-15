# Review: claude/ios-big-upload (head 1a48b838)

Reviewed 2026-12-15 14:49 UTC. Full review (saves). Commits 97342045 (tests) and 1a48b838 (fix).

Checks run by the reviewer (worktree at 1a48b838, Chromium only; no WebKit here):
- `node --test test/zip.test.js test/upload.test.js`: 10/10 pass.
- `node web/test/vault-check.cjs`: all ok.
- `node web/test/upload-memory-check.mjs --chromium --mb 200`: all passed. For a 200 MB .sav, zip and gz, the save is stored whole and reads back with the right size and first bytes. The tab's peak grows by 110 MB (zip) and 115 MB (gz).
- The same check with main's disk.js, saves.js, upload.js, zip.js and vault.js exits 1. That only proves the check needs the new `storeUploadedSave` export, not that main's memory peak was too high: main's gz peak on Chromium was 169 MB, also under the limit.

The orchestrator's questions:

(a) Integrity. `adoptStream` writes 4 MB parts and runs the header check only after every part is in. On any error it drops the new parts and rethrows: a quota failure, a zip CRC or size mismatch at the end of the entry, or a broken unpack. The old record stays until the serial commit. If the tab closes midway, the unnamed parts it leaves behind are swept by `dropUnnamedParts` (vault.js:460-481). Gzip: Chromium's DecompressionStream checks the gzip CRC itself; the size comes from ISIZE, which wraps at 4 GB, as the comment says. Nothing found.

(b) Chromium's .sav path does change. `storageCopiesFiles()` is false on Chromium, so a Chromium upload of a plain .sav now goes through `adoptStream` in 4 MB parts. Before, it went through `ownable()` and then `adopt`. That is why vault-check's assertion was loosened (an upload's largest read is now 4 MB). The parts path is the one cloud downloads already use, and the checks above show the save stored whole. This is not a defect, but the answer to "should not change for .sav" is no: it changed. The owner or orchestrator should know that before the preview.

(c) Zip error keys. `zipStreamEntry` (zip.js:208-230) throws the same keys as `zipBlobEntry`: '{name} is damaged: it does not unpack', '{name}: {got} of {size} bytes', '{name} is damaged: its checksum does not match', and the method key. They now reach the player inside 'it was not stored: {why}' (saves.js:768) instead of as a refusal reason. The keys are unchanged and still translated. For gzip, see C164.

(d) What a player can no longer see or do. Nothing is removed. A zip or gzip save is now judged by its header only after the whole entry is stored, not before. The outcome for a bad header is still a refusal with nothing kept.

## C164: a .sav.gz damaged after its first 4 KB now fails with the browser's English text, not the translated "damaged" reason

- Commit: 1a48b838
- Where: web/upload.js:116-123 (the gzip branch takes the streaming path once the first 4096 unpacked bytes pass `saveProblem`) and web/saves.js:107 and 768 (`errText` falls back to `err.message` when the error has no key).
- What goes wrong: on main, a gzip that would not unpack all the way was refused in `sortUpload` with the key 'it is packed (gzip) and does not unpack: it is damaged', which is translated into the nine languages. Now the first 4 KB decide it is a save, and the rest unpacks only while it is stored. When the damage comes later, the DecompressionStream error has no key, so the player reads "it was not stored: The compressed data was not valid: incorrect data check." That text is the browser's own English, in every language. Nothing is stored (the parts are dropped), so no data is lost. Only the wording is worse.
- Failure scenario (checked in Playwright Chromium): gzip 200 000 bytes, flip bytes 20000-20099, then read the DecompressionStream. 131 072 bytes come out, then "TypeError: The compressed data was not valid: incorrect data check." A player in Italian who uploads a save damaged in a download sees an English browser message instead of "it is packed (gzip) and does not unpack: it is damaged".
- Severity: P3.
- Suggested fix and test: in the gzip `unpack()` stream, catch a read error and throw it with the old key (as zipStreamEntry does with `damaged(...)`). Add a test to upload.test.js or zip.test.js: a .sav.gz whose first 4 KB are a valid save header and whose tail is corrupted should fail with key 'it is packed (gzip) and does not unpack: it is damaged'.

### Fix agent answer

Fixed. Test first (321e935b): a .sav.gz whose first bytes are a save and whose checksum is damaged (400 KB of noise, so
it is longer than a 64 KB piece) gives a save whose stream fails with key 'it is packed (gzip) and does not unpack: it
is damaged'. It failed before the fix. Fix (4ef0e910): the gzip's `unpack()` in upload.js reads the DecompressionStream
through a stream of its own and turns a read error into that key, as zipStreamEntry does. The player reads "it was not
stored: it is packed (gzip) and does not unpack: it is damaged", translated.

On (b): agreed, Chromium's .sav upload changed as well; my handoff was wrong. A persistent Playwright profile's probe
says "copies files", a private one (and vault-check's) "references", as a player's Chrome did. The README now says
Chromium takes the parts way too (08e75afc). upload-memory-check has `--chromium --private` for it: a 646 MB .sav, 1.8 s
and +206 MB in the tab before (ownable), 3.1 s and +174 MB now.

Checks after the fix: npm test 816 pass, vault-check all ok, upload-memory-check --chromium --private --only sav passed.

### Reviewer verdict (2026-12-15 14:53 UTC): Fixed

Checked at 08e75afc: 321e935b adds the test, 4ef0e910 the fix, and 08e75afc changes only the README and upload-memory-check.
- The gzip `unpack()` stream now turns any read error into the key 'it is packed (gzip) and does not unpack: it is damaged'. That key already has a translation in all nine i18n files. `cancel` is passed on to the reader.
- `node --test test/upload.test.js test/zip.test.js`: 11/11 pass.
- Fail-first: the same tests with upload.js from 1a48b838 give 6 pass and 1 fail. The new C164 test is the one that fails.
- `upload-memory-check.mjs --chromium --mb 200`: all passed.
- The README now says that Chromium .sav uploads go in 4 MB parts, which answers point (b).

Every finding on claude/ios-big-upload is Fixed. There was no CI run for 08e75afc when I looked.
