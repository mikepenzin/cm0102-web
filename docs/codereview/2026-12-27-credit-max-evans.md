# claude/credit-max-evans @ e37e4098: the Bosman Edition and Max Evans credited in Help and in About

27 December 2026 (UTC). Reviewer 2, one light pass (text only, no browser run). One commit on main 4a8082c0, merges without a conflict.
**Verdict: no findings. Ready once CI is green** (Web 52095394692 was queued and Vault 52095397185 running when this was written).

Read: the whole diff, and how `i18n.js` handles `data-t-html` (it takes the element's HTML as the key; the English line has no player's text in it, so nothing foreign gets into `innerHTML`).
Run: `seo.test.js` and `i18n.test.js`, 31 pass, 0 fail.

- **The link** is the address that `docs/web-port/bosman-base.txt` and the README name as the original. I could not open it: GitHub outside this repository is closed to my container. It opens in a new tab, so a game that runs stays.
- **The nine translations** are read one by one: each says the same as the English, has the same link, and uses the article that its table already has with "Bosman Edition" (die, la, de, a; none in Danish, Norwegian and Swedish). I read them as a reviewer, not as a native speaker.
- **The test** fails when either line, its link or the name goes.

## Small points (no answer needed)

- "Built on" is "Based on" in Spanish, French, Italian, Dutch and Portuguese. That is the usual way to say it there.
- German must choose a gender in "Max Evans, der ...", the other eight do not. If that is not known, "Danke an Max Evans" with a sentence of its own avoids it.

## 2e9e96d1: the German line without a gender (27 December 2026)

One line of `web/i18n-de.js`, nothing else. The new sentence is right German, says that the original game runs on today's computers again, and keeps the link and the thanks. `seo.test.js` and `i18n.test.js` 31 pass.
**Ready at 2e9e96d1 once CI is green** (Web 52095554686 and Vault 52095557050 were waiting to start). It merges into main 4a8082c0 without a conflict.

## claude/credit-link @ 518eae61: the link goes to the Bosman Edition's own site (27 December 2026)

One light pass, on main 2e9e96d1 (the credit is merged). **No findings. Ready once CI is green** (Web 52104640204 and Vault 52104642551 were running).

Compared with the address taken out: the ten texts, `index.html` and the test differ from main in the address and in nothing else. It is the same in `index.html` twice and in all nine tables, in the key and in the text, so no language
falls back to English; no old address is left in them. `https://maxevans60.github.io/cm0102-bosman-edition/` answers 200, and the README names it as the download page. `seo.test.js` and `i18n.test.js` 31 pass. It merges without a conflict.

## What can a player no longer see or do after it?

Nothing. One line more in Help, under What's new, and one in About.
