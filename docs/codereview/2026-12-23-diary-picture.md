# Review: claude/diary-picture @ 481cdcee

23 December 2026 (UTC). The Career diary's S5: a career's picture and text, `web/sharing.js` moved out of review.js, share links of a career in
shares.mjs. Against its base ef24f321.

**Verdict:** ready to merge. No finding.

**Read:** the whole diff; sharing.js line by line against what left review.js; what the deletion of an account and the store's list do with the new objects.

**Run:** shares, diarycard, career, seo and i18n tests (50, pass); review-check whole, on a phone and a computer (all ok). Season review's picture drawn by the old and the new code in one Chromium, four
seasons (no trophy, one with all three numbers, five trophies with names of 60 letters, a lost final): the same pixels. The career's picture with 1, 11, 12, 30 and 75 seasons and names of 60 wide letters: looked at,
all inside the picture. **Not run:** the full `npm test`, a real phone, a real store.

## What was asked

- **Season review's sharing:** nothing is different. The key of a link, the title, the text, the file's name, the log lines and the order of link, clipboard and picture are the
  same; review-check shares, shares again, shares without a link and leaves before a slow link comes, on both devices.
- **The gate of `kind=career`:** a Club Legend only, while the diary is early and also while `features.js` doesn't know it; signed out 401. An unknown `kind` is a season, with the season's gate.
- **What it gives away:** the years, the number of seasons, the manager's name, the last three clubs, titles and cups, the place of each season, wins, the best scorer. No note and no draft (its test), no save's name.
  The page's log has the career's code only, without the link.
- **The live site's present code on the same store:** it counts both kinds together, as known. It deletes a career's links with the account like any other, and shows `/s/<id>` the same.

## Small points (no answer needed)

1. `careerTitle` throws for a career with no season (run): one just brought back, until its save is read. The interface must not offer Share or Save picture there.
2. Its texts are in English only so far; the author says they come into the ten languages with the interface. diarycard.js isn't among the page's files yet, so no check asks for them.
3. privacy.html names Season review for shared pictures. It needs the career too, before the interface.
4. A test merge with claude/diary-sync conflicts in server.mjs, in the list of the page's files: both sides stay.

## What can a player no longer see or do after it?

Nothing. A shared career counts in the 30 links a day, and has 100 of its own beside the seasons' 100.
