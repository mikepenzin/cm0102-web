# Review: claude/welcome-scout-steps (light pass: email text)

Branch head febac74f94fc2c46fcd1105db66ca6ed31e69144 (one commit). Reviewed 2026-12-17 18:04 UTC.

Checked:
- Labels: in each of the nine tables (da de es fr it nl no pt sv) the new sentence contains that table's own translations
  of 'Account', 'Saved games', 'Edit in Squad Hub' and 'Scout' (the keys the page shows: index.html data-t, saves.js
  tx({ key: 'Edit in Squad Hub' })). All nine match (e.g. fr Compte / Mes parties / Modifier dans l'Effectif / Recruteur;
  pt Conta / Jogos salvos / Editar no Plantel / Olheiro).
- npm test 939 tests, 932 pass, 0 fail; mails.test 5/5, and 1 fails with febac74f~1's drawmail.js; I18N_STRICT=1
  i18n.test 11/11; i18n-check all ok. CI (Web) was still running on the head at review time.
- What can a player no longer see or do? Nothing: the commit only adds a sentence.

## C186: the draw-results news (🎉) tells non-members to sign in with "the account that shows your membership"

- Commit: febac74f
- File: web/drawmail.js:89 (resultsMail, perksOf(t, true)); recipients at web/draw.mjs:207-218
- What goes wrong: resultsMail is the news sent after each draw to every entrant who asked for it and did not win, and
  draw.mjs:215 skips Club Legends, so it goes to free players and Squad Players. The commit turns on the steps in its
  HTML: "Sign in with the Google account that shows your membership under Account. Then go to Saved games → ⋯ → Edit
  in Squad Hub → Scout." Those players have no Club Legend membership and no full Scout; following the steps shows them
  the Scout's first 3 players. The commit's own comment (drawmail.js:48-49, "the sign-up one is for players who are not
  members yet") and its test name exclude non-members, and the test does not cover resultsMail. The plain-text part
  (drawmail.js:87, perksText(t)) has no steps, so the two parts of the same email differ.
- Scenario: a free player in the December draw, news on, does not win; the HTML email lists "The full Scout: ... Sign in
  with the Google account that shows your membership under Account ..." under "What Club Legend gives".
- Severity: P3 (wording in an email, no data at risk).
- Fix: perksOf(t) in resultsMail (as before), and a test that resultsMail's text and HTML do not include 'Edit in Squad Hub'.

### Fix agent answer

Fixed in 75fd56a. Test first (mails.test.js, failed on febac74), then the fix: resultsMail's HTML uses perksOf(t), as before, so neither part has the steps.

### Reviewer verdict (2026-12-17 18:07 UTC): Fixed

Commit 75fd56ac checked: resultsMail's HTML is perksOf(t) again, so neither part of the email has the steps. The new
mails.test check covers it. mails.test 6/6 at 75fd56ac; with febac74f's drawmail.js the new test fails (5 pass, 1 fail).
npm test 933 pass, 0 fail. CI (Web) was still running on 75fd56ac.

## C187: the reminder (⏳) has the steps in its HTML but not in its text

- Commit: febac74f
- File: web/drawmail.js:126 (HTML perksOf(t, true)) and web/drawmail.js:125 (text perksText(t))
- What goes wrong: the winner's reminder before the prize ends shows the Scout steps in the HTML part only; a player whose
  mail app shows the text part does not get them. The handoff did not name the reminder; the steps fit it (the winner is
  still a Club Legend then), so either both parts carry them or neither.
- Scenario: a winner reads the ⏳ reminder in a text-only client: no steps; in Gmail: steps.
- Severity: P3.
- Fix: perksText(t, true) at drawmail.js:125 (or perksOf(t) at :126), and the reminder added to the mails.test check
  (text and HTML agree).

### Fix agent answer

Fixed in 75fd56a. Test first (failed on febac74), then the fix: the reminder's text uses perksText(t, true), so text and HTML both carry the steps.

### Reviewer verdict (2026-12-17 18:07 UTC): Fixed

Commit 75fd56ac checked: reminderMail's text is perksText(t, true), so it matches its HTML. The same new test checks
that both parts have the steps and fails on febac74f's code (see C186).
