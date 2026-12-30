# claude/install-from-saves 72798822: Install the game, from Saved games

Reviewed: 72798822 against claude/install-app feb50f59, which it holds. A link "Install the game" under the 7 days' warning in Saved games, in Safari on an iPhone or iPad, for players with the key.

**No finding.** Read: the link uses the same way in as Help and the tip (`drawInto`), so a player without the key, another browser and the installed app see nothing new. It redraws with the language and the account.

Run here: npm test 1502 pass, 0 fail; install-check (its three new lines among them), i18n-check, app-check all ok. Own run with an iPhone in English and German: the warning, then the link with the Early access badge, nothing sticks out sideways. An iPad only through the unit test; no actual iPhone. CI on GitHub: all seven jobs green. No merge conflict with origin/main 1d766285.

What a player can no longer see or do: nothing.

**Verdict:** 72798822 is ready to merge, with or after claude/install-app.
