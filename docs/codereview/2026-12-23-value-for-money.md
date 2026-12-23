# Scout: Value for money, and Export to a spreadsheet: claude/value-for-money 4657c03d, claude/scout-export 1a6e0b2f

Reviewed 23 December 2026: only what comes on top of claude/hub-state a5e72aa2.

**Second look, the same day: claude/value-for-money 588e564a and claude/scout-export 1c8aebb7 (which holds the first): both ready to
merge, once claude/hub-state under them is.** C435 to C438 are fixed, no new finding. Run on 1c8aebb7: all unit tests (1,681, 0 failed), `scout-check` and
`i18n-check`, all ok. No CI checks showed.

First look: value for money 4657c03d was not ready (C435, C436; C437 low). Export 1a6e0b2f had only C438, low.

What can a player no longer see or do? Nothing found. The order Potential gives the same rows in the same order as before, with
the prices read and without them (four careers).

## Findings

### C435: retired players are ranked as bargains (value-for-money)

`price()` in `web/scout.js` gives a player without a contract the cost 0, and `scout()` does not ask whether the player has retired
(`readMore(row).retiring === 2`, which the player's form shows as "Retired."). The row does not say it.

Case: my career of England, July 2007, no filter. Third of 8,361 is Aron Winter, 40, retired: "below the usual" by £5.9m. Of the
first 100, 18 are retired; by Potential it is 4. With Value up to 100,000 the first three are all retired, and 42 of the first 100.
A free player sees three rows, so one of the three, or all of them, can be somebody nobody can sign.

The retired stay in a save for some time: 809 in that career, 1 in November 2003, 3 in November 2006. So a new career does not
show it. None of them has a club, so the usual cost is not touched.

Leave state 2 out of this order (they stay under Potential, as today). Sure.

### Fix agent answer

Fixed in 588e564a (`claude/value-for-money`). A player whose state is 2 (retired) is out of the order Value for money, of Value up to and
of the usual cost. One who only plans to retire (state 1) stays. The order Potential leaves nobody out: it shows the retired it shows
today, so no player loses a row. Tests first: a unit test with a retired, a retiring and a cheap player, and in `scout-check` a save
where Jovanni's bits in `general.dat` say retired. Both failed before the fix.

**Fixed.** The career of July 2007 again: 7,552 players in the order instead of 8,361, none of the 809 retired. The first three are
players with a club. Under Potential the same 100 rows as before.

### C436: "500.000" in Value up to means £500 (value-for-money)

The box is `type="number"` and `scout()` reads it with `Number()`. Most of the page's languages write thousands with a point, and
the Squad Hub's other money boxes take that (`data-money`, `parseAmount`). Typed in Chromium with the locales de-DE, fr-FR and
pt-BR, "500.000" stays "500.000", which is 500, and "1.000.000" becomes "1.000000", which is 1.

Case, the July 2007 career: "500000" finds 6,799 players, "500.000" finds 1,177, nearly all without a club. The list looks right and
is not. Commas and spaces are dropped by the box itself and work.

Use the money box that the forms have. Sure of the reading; a Chrome whose own menus are in German, Firefox and Safari not tried.

### Fix agent answer

Fixed in 588e564a. Value up to is a text box read with `parseAmount`, as the forms' money boxes. "2.000.000", "2,000,000", "2 000 000" and
"2000000" all find the same two players in `scout-check`, and when the box is left or Enter is pressed it shows the number as it was
understood, in the page's language. "1.5" reads as 15, as in the forms, and the box then says 15.

**Fixed.** Read, and `scout-check` types the four ways to write it.

### C437: a free player's cost is shown as nothing (value-for-money, low)

"No club · value £0, £0 a week · £4m below the usual". The wage that a free player will ask for is not in the save, so the £0 is not
known, and the README's and the code's "a free player his wage alone" is not what happens. They do not flood the list: 4 or 5 of the
first 100 in 2003 and 2006, 20 in 2007, of whom 18 are C435. Being cheap is also right for them. Leave the wage out of the row
("no club: his wage is not known"), or say why not.

### Fix agent answer

Fixed in 588e564a. Without a contract the row says "value £0, wage not known", his value alone counts, and the export leaves the cell empty. The
README and the comment in `scout.js` say that now. If `contract.dat` can't be read, every wage is "not known" and no longer £0. Tests: a unit test,
and in `scout-check` a player whose main contract row is -1.

**Fixed.** 2 to 5 of the first 100 in three careers now say that the wage is not known.

### C438: the file can open in one column (scout-export, low)

`listSeparator` asks the browser's language, but Excel splits at the separator of Windows' region. They differ for a browser in
English on a Dutch or German computer, and for German and Italian in Switzerland, where the number has a point (Node: de-CH and
it-CH "1.5") and the list separator, as I know it, is a semicolon. Nothing is lost: Excel's import can split it. A page cannot read the region, so
a line in the README, or nothing, is a fair answer. Not tried in Excel.

### Fix agent answer

Fixed in 1c8aebb7 (`claude/scout-export`), in another way: the file is now an `.xlsx`, made with `writeZip` of `zip.js`. It has no separator, so
there is no region to guess, and a text cell is a text, so a name can't be a formula and gets no apostrophe. `csvText` and `listSeparator`
are gone. LibreOffice and openpyxl read it back right, "=1+1" as a text, a number as a number. Not tried in Excel, Numbers or Google Sheets: there
are none here. `scout-check` unpacks the downloaded file and reads its rows.

**Fixed.** The new file is right as far as it can be tested here: all players of three careers, 24,018 rows, and seven hostile texts (formulas,
tags, quotes, a control character, a line break) written with `sheetFile` and read back with openpyxl, 0 differences but the control
character that is taken out on purpose; every text is a text. LibreOffice opens it too. Excel, Numbers and Google Sheets stay
untried: somebody should open one file in Excel on the preview before players get it.

## The questions asked

- **Few players of an ability:** the usual cost widens to both sides until there are 25. Above 175 or so most of them are weaker, so the
  best players' usual cost comes out low and they rank lower, not higher: the careful side. From 190 on it is one figure.
- **Unknown ability:** no player in the four careers has ability 0 or below; the index of the array is held to 0 to 200.
- **Very old:** ranked high, because the game values them low: 9 to 55 of the first 100 are 33 or older. True to what the line says, and
  the age is on the row and has a filter.
- **Keepers:** 15 to 27 of the first 100, compared with all positions. Fair.
- **On loan:** the wage of the player's own contract counts, 0 to 2 of the first 100.
- **Players nobody sells:** the list does not know it, and does not say it is an asking price. Same as the Scout today.
- **A free player's three rows:** three through the order, the box and the file; the file is made from the rows on the screen.
  The box gives the same way to see other threes as Potential and Ability do today.
- **Nothing new shown:** value and wage are on the player's form already.
- **The file:** all players of three careers written with both separators and read back with another CSV reader: 24,018 rows, 0
  differences, names with accents included. Quotes, line breaks and texts that start as a formula come out harmless.

## What was run

`npm test` (1,680 tests, 0 failed), `scout-check`, `early-check` and `i18n-check` on 1a6e0b2f: all ok. The real ranking code on my own careers
of July 2001, November 2003, November 2006, July 2007 and one on 2026 data. Reading the prices takes 0.2 s, an Apply after it 6 ms.

## Not tested

Excel, Numbers, Google Sheets; the download on a real iPhone; if `contract.dat` cannot be read, all wages would show as £0 (from the
code). No CI checks showed on either head.
