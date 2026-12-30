# Buy Me a Coffee post, Wednesday 30 December 2026

What's new since the post of 22 December: the big version of 30 December (8f822c3a) and the fixes that went live between
the two. Paste the title and the text into a new post. Visibility: public. No pictures. The days are the live site's
(`/api/me`, 30 December). **Post it by 1 January**: the Club Legend week in the text ends that night (UTC). Later, take
out that paragraph and change "On 1 January, for everyone".

---

**Title:** What's new: careers that go on, safer saves, and a Happy New Year

Hi everyone,

A big update is live, much of it from your reports. Thank you! 💚 **Please refresh the page before you play.**

**⚽ Careers and cups**
- Some careers that stopped on a certain day, such as in June 2005 or summer 2024, now go on. Load a save from before the stop.
- Dutch leagues that got stuck start their next season again.
- Winners of Gold Cup qualifying now get their place in the cup.

If your game still stops, please tell us in *Help*.

**💾 Saves**
- A cloud upload that gets stuck now tries again by itself.
- On iPhone and iPad, uploads no longer leave spare copies filling your storage.
- Played on two devices? Cloud Saves keeps a replaced version for 30 days: *Saved games*, ⋯.

**🖥 The site**
- *Settings* has more of the game's own options, and a search (start the game first).
- *Squad Hub* opens saves faster.
- *Create club*: a player you created in a club stays when you make it your own.

**🌐 Now open**
Squad Players can now host online games too, also from a phone (experimental). *Open games* and *My games* are open to everyone, and joining is free.

Until the end of 1 January every signed-in player is a Club Legend, so anyone can try hosting. 🎁

On 1 January, for everyone: *Training*, *Searches* and *Printouts* in *Saved games*, and the options *Contract back* and *Quick Result button*.

New features follow from mid-January, one after another, Club Legends first.

Happy New Year, and may your wonderkids stay fit! 🎆
The CM 01/02 Web team

---

## Sources (for the team, not in the post)

Read in the code of 8f822c3a. On 30 December the live site named that commit on `/source`, and its settings.js, direct.js
and ownclub.js were the same files. "Before" is 9e845b71 (live 27 December) and acfde39b (the last post).

- Days: live `/api/me`, signed out, 30 December. online-play and online-plain-pc 28, online-phone-host 29,
  online-open-games, online-my-games and online-reload-pause 30 December; online-pc-address 31 December; user-files,
  contract-back and quick-result-button 1 January. Also open since 28 December, not in the post: squad-size-limit,
  rules-this-game, plain-pc-download. The same answer lists 31 hidden keys; none is named in the post.
- Hosting: after the early days it needs a Squad Player membership or higher (web/onlinepass.mjs minLevel); joining is
  free. So the post does not say that hosting is open to everyone.
- The Club Legend week: web/christmas.js CHRISTMAS.level, 24 December to 1 January 24:00 UTC; web/cloud.mjs planOf. The server can switch it off
  (`CM_CHRISTMAS`), which cannot be seen signed out: not checked on the live site.
- Careers (docs/faults/faults.tsv): June 2005 F181 (live since 25 December), summer 2024 F201 (a career begun in 2019 with
  *Changing rules* off; new in this version; a save from before 30 June 2024 plays on). Also F153, October 2005 (live
  since 24 December). Dutch leagues: F160 (live since 24 December; repairs careers that are already stuck).
- Gold Cup: F187 and F189, new in this version, with *Changing rules* on. A Gold Cup that is already drawn stays as it is.
- Stuck uploads: web/direct.js PATIENCE, commit c3af2565; a version that the store refuses: 7908920f. New.
- iPhone storage: web/disk.js, commit bd51d86b, web/README.md ("Not in WebKit"). New. Copies left by earlier uploads are
  not removed: no page can delete them. Measured in WebKitGTK, not on an iPhone.
- The replaced version, 30 days: web/saves.js backItems, web/cloud.mjs keepReplaced. Cloud Saves only. New.
- Settings: web/settings.js GROUPS (rows with no key of their own) and the search `settings-find`, hidden until the
  engine runs. New.
- Squad Hub: commit 963f3bdf, 1.78 s to 0.52 s to read one save of 45 MB on a slowed processor. New.
- Create club: web/ownclub.js makeClub, web/dataset.js createdAt. New. Only a player the person *created* stays; one
  moved there from another club still leaves.
