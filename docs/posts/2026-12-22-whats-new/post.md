# Buy Me a Coffee post, Tuesday 22 December 2026

What's new since the online play post. Paste the title and the text into a new post. Visibility: public. No pictures
this time (see the list at the end). The days when everyone gets each thing are the live site's early access days of
22 December (`/api/me`); if one moves on the admin page, change it here before posting. The legend post of the day
(2026-12-22-mark-kerr) is separate.

---

**Title:** What's new: easier online games, PC friends with no download, and fixes

Hi everyone,

Thank you to everyone who played online and told us what went wrong. Much of this week comes from your reports. 💚

**Please refresh the page before your next game, and before an online game host and friends should all refresh.**

**🌐 Online, step by step**
Click *Online*: *Host a game* and *Join a game* are now two tabs with numbered steps, and you can see which are done.
*Join* stays off until you've typed a code. If your page reloads while you're in a friend's game, it now asks whether
to go back to it.

**🖥 PC friends can join with no download**
For friends on the standard PC game (3.9.68, Windows):
1. Host: tick *Friends on the PC game may join*.
2. Friend, on that PC: open your link (or type your code in *Online*, *Join a game*) and click *Join from the PC game*.
3. Within 10 minutes, in the PC game: *Network Game*, *Join Network Game*, type the address shown and click *Join*.

Keep the PC game in a window and use the same internet connection, with no VPN; each click lets in one try. This route needs a Club Legend host until 31 December,
then it's open to everyone who can host. Joining is free.

**🔧 Fixed**
- After an online save, "Saving game data" no longer stays on the host's screen.
- With *Changing rules* on, games in another language had nations missing from the Gold Cup, Copa América, Nations
  League and World Cup qualifying, and could crash. A saved game gets them back from its next draw.
- A Gold Cup or Copa América with a team missing now plays to its end.
- Opening the tables of some added competitions no longer crashes the game. We also fixed the likely cause of a crash
  at the season change with France: tell us if you still see it.
- A save that wouldn't load on iPad because of a damaged cup now loads.
- Tactics upload whatever the file is called, also from a zip.
- A save started on another PC now saves your training schedules, searches and printouts properly.

Not everything is solved: we're still looking into some stops in Firefox. If it happens to you, use *Send to the
developer* in *Help*.

**🎨 Classic attribute colours**
In *Settings*, *Options*, *Attribute colours*, *Classic* now matches the PC game's coloured attributes patch: yellow
where ours was green.

**🆕 Club Legends first, everyone from 1 January**
- *Saved games* has new *Training*, *Searches* and *Printouts* tabs: download, upload or delete your files.
- *Settings*, *Patches*, *Contract back* (off by default): change a contract offer before the player answers. If he
  turns down the squad status, offer another straight away.
- *Settings*, *Patches*, *Quick Result button*: turn it off so you don't press it by accident.

**🎁 Now open to everyone**
*Create club* (in Squad Hub, on a database), more *Pause on injury* levels, *History appearances*, *Board allows any
fee*, *All jobs together*, *Chairmen's attributes* and pinch to zoom on touch screens. Also, the tour (*Help*, *Show
the tour*) now has a step about *Online*.

Merry Christmas, and see you on the touchline,
The CM 01/02 Web team

---

## Pictures (for the team, not in the post)

None: the cloud session that wrote this had no game data. If you want some, take them on https://cm0102.app from a test
career, never a player's save, and add up to these three:

1. *Online*, *Host a game* with the game online and the invite copied: steps 1 and 2 ticked, step 3 current.
2. *Online*, *Join a game* with no code typed: *Join* and *Join from the PC game* off.
3. A player's profile with *Attribute colours* set to *Classic*.

## Sources (for the team, not in the post)

Read on origin/main at acfde39.
- Days: live `/api/me`, signed out, 22 December: online-play and online-plain-pc 2026-12-28, online-pc-address
  2026-12-31, user-files, contract-back and quick-result-button 2027-01-01. Open (`early.opened`): own-club and
  pause-injury-levels 22, history-appearances 21, board-allows-any-fee 19, all-jobs-together, chairman-attributes and
  pinch-zoom 18.
- Steps, Join off: web/onlineui.js (hostSteps, joinSteps, drawJoin, pcChoiceHtml). Reload card: backCard, commit 9106b83.
- PC by address: web/onlineui.js (pcBoxHtml, pcStepThreeHtml); 10 minutes: web/onlinepc.mjs ARM_SECONDS 600, live
  `online.cm0102.app/v1/pc` armSeconds 600. Tried with the real game by the owner and a player (the owner).
- Save box: docs/investigations/online-save-screen-stall.md (commit 96a919d).
- Crashes: docs/research/2026-12-21-memory-crashes.md (the Firefox stops are not fixed; the France one is shown from the
  code and a log, not reproduced in a game). iPad cup: commit faaf6c6, src/recomp_rt/win/original_faults.c.
- Tactics: web/tactics.js (commit 73c7302). Folders of a save from another PC: commit b2a0f8f.
- Colours: src/recomp_rt/win/attr_scheme.h; web/settings.js (Options, Screen).
- Tabs: web/userfiles.js, web/index.html. Contract back and Quick Result: web/settings.js GROUPS (shown on Patches),
  src/recomp_rt/win/options.c. Tour: web/tour.js.
