# The main site's next version: what changes, what is needed, the way back

24 December 2026. Live: `ba81dd92` (the branch deploy/main; release 289 of the app). Read and tried: main as it will be with `dd658b20` (the
orchestrator's merges of 24 December). First written for `da724388`; what came since is in parts 1, 4 and 6. Nothing here is live, and
the owner decides. From the code and git; what was tried and what was only read is said in part 4.

## In short

1. 28 new features, and **none of them shows to any player by itself**: since `claude/release-days` a new feature is not released until the owner
   releases it, to Club Legends and then to everyone, on the admin page's Early access tab (part 3, A). So the version can go live on any day,
   and the features come out in waves.
2. For everyone at once: saves are safer (a full disk, two devices, a browser that keeps nothing), and the game's own rules are nearer to real life.
3. The privacy page needs the owner's yes (part 2).
4. The way back works. Going back to `ba81dd92` can lose a newer save or data set after a full disk; **going back to `claude/live-small-fixes`
   (`c15a1278`) loses nothing** (part 4). So best is to put that on the main site first. Its way into main is prepared.
5. What to look at in the first hours, and when to go back: part 6.

## 1. What changes for a player

"Early" is the key in `web/features.js`: hidden from players until the owner releases it, then Club Legends first, then everyone, under the usual
levels. "Everyone": from the first minute.

### New, early

| What | Where | Key |
|---|---|---|
| **Careers**: a diary of every career, kept also when its save is gone; notes, trophies, a picture to share | Saved games, a new tab | `career-diary` |
| **Squad planner**: your squad by position, contracts, loans and gaps | Squad Hub of a save, the new tab Planner | `squad-planner` |
| **Injuries and bans**: who can't play for you and for your next opponent | The same tab | `injuries-bans` |
| **Add leagues**: more countries in a career you already have, as a new save beside the old one; Chrome, Edge and Firefox (from 115) on a computer | Squad Hub, its start | `add-leagues` |
| **Progress**: who grew and who faded between two saves | Squad Hub of a save, a new tab | `squad-progress` |
| **Install the game** as an app | Help; the tip on a phone | `install-app` |
| **Your reports**: what you sent, and how each report stands | Help | `my-reports` |
| Scout: **value for money**, and **export to a spreadsheet** | Squad Hub, Scout | `value-for-money`, `scout-export` |
| Nine game options: positions in every tactics view; scores in the middle; compare without asking; attributes as stars or hidden; clear Future line; bids up to 175m; no price complaints; squad status of every player; training facilities as a number | Settings, Patches | `tactics-positions`, `middle-scores`, `compare-without-asking`, `attribute-display`, `clear-future-line`, `more-offer-amounts`, `no-price-complaints`, `any-squad-status`, `facilities-number` |
| Nine rules for a new game: more substitutes; 30 players for European cups; bigger national squads; Basque clubs sign any player; no foreign limits in a country; loans can be ended at any time; restricted tactics; your manager's potential is 200; a limit of marking and positioning | Settings, Patches, Rules of a new game | `substitutes`, `european-squad-30`, `national-squads`, `basque-any-player`, `foreign-limits-in`, `loans-end`, `restricted-tactics`, `manager-potential-200`, `marking-limit` |

All 18 options are off by default, and off is the original game. Players below Club Legend see each feature locked, with its day.

### For everyone, at once

**Saves**
- A save stays in the browser until its new version is stored whole. Before, a tab closed about 2 seconds after a save could lose it.
- No room on the disk: the game says so, keeps the older version, and offers Download and Make room.
- A browser that keeps nothing (some private windows): "NOT saved in this browser", with Download. Before it said "Saved".
- An older browser (Chrome and Edge before 137, for example), with the game's Save Safely turned off: a tab closed in the middle of the game's own save no
  longer loses the save there was (`midsave.js`, C342 to C344).
- Two devices: a save that a later one replaced is kept 30 days, and Saved games has a way to bring it back.
- Two devices that send the same save at the same moment no longer lose one, also between the site's two machines.
- Older copies of a save no longer all become the same copy.
- Download all says what is missing from the zip.

**The game**, whatever its options
- A look at the Home or Away table no longer changes who plays a play-off or who goes up or down.
- The Assistant's picks stay inside the next match's limits on foreign and older players.
- **Not fixed yet, and the same on today's live version** (so the big version makes nothing worse): a career that starts in 2005/06 can stop in its first autumn, about late October to
  November, at the play-off between Asia and Europe for the World Cup. The game reads a leftover value there, and stops only when that value is bad. The same read was seen in careers from 2009/10
  and 2013/14, and is expected from 2017/18. Seven careers from 2001/02 went through that autumn without a stop (part 4). A fix is on its way; these facts are from the session that works on it and not final.
- New games that stopped at the start now start: some data sets with an earlier season (Italy, the MLS of 2001, October 2021).

**The game with changing rules on**
- A new game on the data of another year finds more clubs of a season's real league lists (Zenit, Dynamo Moscow and many more were left out).
- Scotland: League Two's 10th plays off against a club from outside, from 2014/15 (new games only). The ground that promotion asks for follows the season.
- England: Wembley stays closed until March 2007. No club comes into the FA Cup or the EFL Trophy twice.
- The Polish Cup's rounds, and every nation in Euro qualifying, season by season. Fixes in Turkey, Ireland, Belgium, Portugal, Brazil and Russia.

**The page**
- Season review is right for leagues with two tables a year or a calendar year (Argentina, Brazil, Poland, Croatia, Japan), and shows trophies as pictures.
- Squad Hub's Clubs, Scout and Staff are drawn by the new screens, with the same fields and texts (no English text gone or new, compared in git).
  What is typed into a box replaces what it had.
- Squad Hub: one row of tabs over the whole window; its start scrolls when the list of saves is long.
- Saved games on a phone: the tabs keep to two rows. Tabs no longer move when another is chosen.
- Help: how the game's own Auto Save works. Answers to reports are marked as read also on Safari and iPhones before iOS 26.
- A report can be answered by email too.

### What goes away or moves

Nothing that a player has today was found to be taken away. What is different:
- **Season review, and Squad Hub's Clubs, Scout and Staff** are drawn by the new screens. If they do not load, the page says so, with Try again.
- **Saved games**: Careers is the second tab, so Tactics and those after it move one place.
- **Squad Hub**: Planner and Progress stand among the tabs, so Staff and Clubs move.
- **A season's name**: "2002" for a league played in one calendar year, "2002/03" for the others. Before: always the second form.
- **Fewer "sudden stops" in Admin**: a tab that was closed as usual, or on a phone in the background, is no longer reported as one. The number falls without
  the game being better.
- **Sent reports**: at most 20 a day from one person. Before: no limit of one's own (200 a day for all).
- **After 1 January**: see part 3, A. This is the one case where players see something and lose it again.

## 2. The privacy page: every new sentence

Word for word from `web/privacy.html`. The live page is the one of `ba81dd92` (compared on 24 December).

**The preview**
- "The test version of the site keeps its own data in your browser, apart from the main site's." and "A report also says whether it came from the
  test version of the site." *Why:* players may be on the preview, whose storage is another one, and its reports say so.

**Error reports**
- "If the game stops on an error, its message, the last lines of the game's log **and the version of the site's page you had open** go to the server too."
  and "… and the versions of the engine **and of the site's page**." *Why:* the page's version is sent now, to tell whether a fix was there.
- "One person can send 20 reports a day: when a report comes with neither the random id nor an account, the server counts it by a scrambled form
  of the IP address, in its memory only, until the day ends." *Why:* the new limit needs a count.
- "What you wrote in a report that was not sent stays in your browser for up to a month, so that you can send it later." *Why:* the kept draft.

**Usage statistics: how visits end** (approved by the owner for the preview, 26 December 2026; asked again for the main site before the big version)
- "When you come back, the page also tells the server, once and with no id, how your last visit ended (you closed it, it was closed in the background, or it
  stopped while on the screen), whether the game ran as a tab or as the installed app, of the saved game in play its size, its number of leagues, its season and
  its data set, and how much memory the game took in the tab. Until then your browser keeps this, and from which data set each of your saved games was made. The
  server only counts it for the day, with your browser's system." *Why:* to see which games and devices stop more often, against the visits that closed
  normally.

**Chrome's crash reports** (approved by the owner, 26 December 2026)
- "We keep only the kind of crash (for example out of memory), the page, the browser's name and version and the system, for example "Chrome 142 · Android", the time,
  whether the tab was on screen, **and what the game's page was doing at that moment (for example starting, or opening a saved game, and whether it had just been
  loaded again)**." *Why:* the page leaves one of its own fixed words in that report. It goes to the main site as a small change of its own.

**Answers by email**
- "When you send a report from your account, or the game sends one after an error, the developer may send the answer to your email too. That email
  repeats what you wrote in the report, or the error's message. Each of these emails has a link that stops them; we then keep a note of that with
  your account's id, until you start them again or delete the account." *Why:* a new use of the address, and a new note.

**Shared pictures**
- "When you press Share on a picture of a season (Season review) **or a career** while signed in …" and "We keep your last 100 shared **seasons**".
  Before: "shared pictures". *Why:* careers can be shared too, and have a hundred of their own.

**Your careers** (a new part)
- "The Careers page in Saved games keeps a diary of the careers in your saved games: the manager's name, clubs, seasons, results, trophies and players,
  and the notes you write. If other people play in the same saved game, their careers are kept too, with the names they typed."
- "The diary is kept in your browser. It stays there when you sign out, also on a shared computer. Clearing the site's data in the browser
  removes it, and the saved games in that browser too. If you have Cloud Saves, a copy is kept in your account, in the same storage as your cloud
  saves, so your devices show the same diary. The copy in your account starts only once we switch it on; until then the diary stays only in your
  browser. The diary is not public. When you press Share, the picture and its text get a link, as with shared seasons. We keep your last 100
  shared careers; they are deleted when you delete your account. Your notes are never in a picture or its text. A note you have not saved yet is
  kept only in this browser."
- "When you remove a career, its names, seasons and notes are deleted from this browser and from your account, and from your other devices when
  they next connect. We keep only a code for the career and its seasons, without names, so that it doesn't come back by itself. Links you shared stay."
- "When Cloud Saves end, the copy in your account is deleted with your cloud saves, after the same two weeks, and may stay in our backups for up
  to 30 days. The diary in your browser stays."
- *Why:* new personal data (names, notes), also of other people in the same save.

**Polls (only if you answer)** (a new part, 26 December, the branch `claude/site-poll`; not on main yet)
- "Sometimes the page asks players a few questions about what they would like next. When you press Send, your answers go to our server, which only
  adds them up: how many players gave each answer, in all and by the page's language, by membership level (or signed out) and by computer or phone,
  how many gave the same two answers together, and how many answered on each day. No name, account, email, IP address or random id is kept with
  them. The counts do not say who answered, so an answer cannot be changed or deleted later. Against floods, the server counts how many answers
  come from one IP address by a scrambled form of it, in its memory only, for at most an hour. Your browser keeps a note that a poll was shown,
  closed or answered, so that the page does not ask again."
- *Why:* the poll about online worlds sends the player's answers, and its limit against floods needs a count.

**When Cloud Saves end, and deleting the account**
- "… your cloud saves, data sets, tactics **and career diary** in the store are kept for two weeks, then deleted …" *Why:* the diary's copy goes too.
- "Deleted cloud saves, **and versions of a save that a later one from another of your devices replaced,** may stay in our backups for up to 30 days,
  then are removed." *Why:* these versions are kept now.
- "… removes your account, all of your cloud saves, **your career diary in the account** and your account's usage statistics …", "The career diary is removed
  from the browser you delete the account in. In other browsers it stays until you clear the site's data there." *Why:* what the deletion does to the diary.

The terms, refunds, pricing and draw rules pages do not change.

## 3. What the owner decides or does

### Before the deploy

**A. Which features come when.** After the deploy the 28 new features stand under Not released on Admin, Early access: only admins see them, with a
"Not released" badge, so the owner can try each on the main site. The 41 the site has now keep their days exactly.
- Release one, or several as a wave, to Club Legends: now or on a day (00:00 UTC). The day for everyone is filled in 14 days later; change it or
  leave it empty.
- A wave before 2 January goes to every signed-in player, for the Christmas week makes each a Club Legend (`christmas.js`, until 2 January 00:00
  UTC); those below Club Legend then lose it until its day for everyone. From 2 January on nobody loses anything.
- An option on Settings, Patches needs Game options, and some parts of online play need Online play: the page asks before releasing half a feature.
- **A proposal for the waves** (a suggestion, by judgement and not by any count of what players ask for; the owner changes it as they like). A week apart, each for everyone
  14 days after Club Legends. The 28 keys, each once:

  | Wave | Club Legends | Everyone | What | Why together |
  |---|---|---|---|---|
  | 1. Your career | 2 January | 16 January | `career-diary`, `squad-planner`, `injuries-bans`, `install-app` | The biggest new screens. Injuries and bans is on the Planner tab, so the tab comes whole |
  | 2. Know your players | 9 January | 23 January | `squad-progress`, `value-for-money`, `scout-export`, `my-reports` | Squad Hub and the Scout; Your reports is small and goes along |
  | 3. Rules for a new game | 16 January | 30 January | `substitutes`, `european-squad-30`, `national-squads`, `basque-any-player`, `foreign-limits-in`, `loans-end` | All chosen when a new game starts: one reason to start one |
  | 4. What you see in the game | 23 January | 6 February | `attribute-display`, `middle-scores`, `tactics-positions`, `clear-future-line`, `facilities-number`, `any-squad-status`, `auto-save-own-file`, `compare-without-asking` | Small options for a career that already runs |
  | 5. Money and a harder game | 30 January | 13 February | `more-offer-amounts`, `no-price-complaints`, `restricted-tactics`, `manager-potential-200`, `marking-limit` | They change how hard the game is |
  | 6. More leagues in a career | 6 February | 20 February | `add-leagues` | The strongest, and the only one that makes a new save out of a career: alone, so a fault is seen at once and taken back alone |

  Wave 6 stands last so that the dates of the other five stay; it needs none of them, so the owner can move it to any earlier day.

  All the options need `game-options`, which the site has already. If the version goes live later than 2 January, every day moves with it.
- **The days can be planned before the deploy**, on the preview's admin page, Early access: for the 28 new features only, one or a wave. A plan does nothing until the big
  version is on the main site; a day that has passed by then means that the feature comes out with it, and to all
  players at once if the day for everyone has passed too. **Before the big version goes live, look at the plan and ask the owner about every planned day that has passed or falls
  within the next days.** The version that goes
  live must have this in it (`withPlans` in `web/early.mjs`; `--promote` of the preview has): one from before takes the file with the plan for unreadable.
- **Right after the deploy**, look that the list Not released holds what it should: a day that somebody saved on the preview's admin page for a new
  feature before then counts as released.

**B. The privacy text** of part 2: a yes.

**C. The mail service.** `RESEND_API_KEY`, `CM_PUBLIC_URL`, `CM_SESSION_SECRET` and `CM_CONTACT` are set on the main app (their names seen, no value). So answers by email
work there from the first minute, each only when an admin presses Save answer with "Also send it by email" ticked. That box is ticked by itself for a
report that the player sent and that has no answer yet.

**D. The store's word on its conditions**, in the preview's log: "the store moves a file only to a free name" is good. "does not move files on a condition"
means that two machines can still, rarely, write over each other's direct uploads.

### Settings of the server

| Name | What to do |
|---|---|
| `CM_DIARY_SYNC` | **Leave unset.** The diary's copy in the account stays off until the owner says so. It is the only setting of the server that is new. |
| `CM_CLOUD_GRACE_FROM` | Nothing. Without it 29 December 2026, as the terms say, and the same on the live version: from that day Cloud Saves that ended are deleted after two weeks, with an email first. This starts with or without the deploy. |
| `CM_CHRISTMAS` | Nothing. Unset is on; the week ends by itself on 2 January, 00:00 UTC. |
| `CM_ADMIN_MCP_CLIENTS` | Leave as it is. The admin tools for Claude stay off on the main site while it is not set. |
| `CM_CHANNEL` | Never on the main app: it would become a preview. |

### At the deploy

- The game's engine changes, so it is built again (`--build-engine`), or the preview's tried image goes over with `--promote`, which builds nothing.
- The new screens are built with it (Node.js 22.22.3 or later in 22, 24.15 or later in 24). `--no-app` is only for an emergency, and not for this first deploy: the
  main site has no such screens yet, so Careers, Planner, Progress, Season review and Squad Hub's Clubs, Scout and Staff would not open.
- Early access days that others wait for, from the live site: online play and four more on 28 December, `online-phone-host` on the 29th, three on the 30th,
  `online-pc-address` on the 31st, `user-files`, `contract-back` and `quick-result-button` on 1 January. The deploy does not move them.
- **No What's new entry with a later id than `2026-12-24b` before the big version** (claude/live-next-texts): who saw such a one would never get this version's note.
- **After it: `cloud-deploy.sh --back --dry-run` at once** (part 4), so that the way back is known.

## 4. The way back

### What was tried

One browser profile (Chromium 158 on Linux; a second one for the whole page), one address and one store, with the real server and page of each version: today's version, then main,
then the older one again, then main again. The engine was a stand-in, and the store and the sign-in too. Tried with main at `da724388`, and again with `dd658b20` against `ba81dd92` and `c15a1278`: the same
results. The script: `docs/investigations/live-readiness/` (`back.mjs`, `serve.mjs`).

| What main left | Back on `ba81dd92` | Back on `2a32f9fb` | Back on `83c8f3e8`, and on `c15a1278` |
|---|---|---|---|
| Saves in the browser (the vault) | open, byte for byte | the same | the same |
| Saves in the cloud, on another device too | come down, byte for byte | the same | the same |
| Data sets, here and in the cloud | open, the same files | the same | the same |
| Tactics | there, both | the same | the same |
| **A save changed on main in Squad Hub**: a club's balance and reputation (Clubs), an attribute and a contract's end (Staff), a star (Scout) | opens; the same values on its own screens; a change made there is there again on main | not tried | the same, with `c15a1278` |
| The page, its settings and its kept offline copy | starts, no error; Careers is not shown | the same | the same |
| The diary in the browser | stays, not shown; there again on main | the same | the same |
| Versions kept for 30 days | stay in the store, not offered; offered again on main | the same | the same |
| Statistics | load | the same | the same |
| Early access days | stay, and so does what the owner released (`early/release.json`, which the older version does not read) | the same | the same |
| **A save made on main with a full disk, the tab then closed** | **the older save goes up over the newer one in the cloud** | the cloud's newer one comes down | the same |
| **The same with a data set** | **the older one goes over the newer one** | **the same loss** | the cloud's newer one stays |

- Both cases are the live version's own faults. `2a32f9fb` is the live version with the save's fix (reviews C292, C295); `83c8f3e8` is that with the data
  set's fix too (claude/set-sync-keeps-live). `c15a1278` (claude/live-small-fixes) is that, with Firefox's start that no longer waits for the question about the
  storage, and one line of a check that the Christmas note broke.
- Both need Cloud Saves, a disk with no room, and a tab closed before room was made: rare, but then the newest version is gone from the cloud.

### The real engines, one career in turn

Another session played real careers on main's engine (`776a0773`), then on today's live one (`ba81dd92`), then on main again, and some the other way round, both built for Linux: 15 chains, 44 legs of 10 to 380 days.
The whole account: `docs/investigations/two-engines-one-career.md` (claude/two-engines-trial).

- **Nothing broke:** no error box of the game's, no stop, and every save opens in the next engine. With changing rules off and none of the new rules, both engines play the same game, byte for byte.
- **The nine new rules** are not played on the older engine, stay in the save, and main has all nine on again (restricted tactics and the managers' potential did not come up in these games).
- **What a player notices after going back:**
  - Clubs register 25 players for European cups again, not 30. A club with 30 keeps them until the registration of the later rounds.
  - Whoever does that registration by hand then reads a wrong sentence in the news, about additional players that there is no room for (read in the code, not seen on screen).
  - A Scottish career loses the new play-off, for good.
  - A career with changing rules on whose Greek Cup of 2025/26 or later was begun in the new league phase (`claude/cup-league-phases`): that cup stands still, with no error
    and no winner, until main plays it again, and it then stays a season late. The Turkish Cup goes on. Played: 2025 start, saved in January 2026, then 240 days on the
    older engine, then main again (`docs/research/2026-12-24-cup-league-phases.md`). It counts only when that branch is in the version that goes live.

### What was only read in the code

- **The year story's ledger:** an older page keeps the seasons and drops the new marks, which main puts back (`yearledger.js`; its own tests run against a page of 22 December).
- **settings.txt:** the older engine leaves the lines of options it does not know as they are (`options.c`).
- **A game with one of the nine new rules:** the older engine plays it without the rule, keeps the rule in the save, and main plays it again with it (`rules.c`: "stay in the
  game and go back into its saves").
- **A Scottish game made on main:** goes on without the new play-off, for good. The session that built it played such a save in an older engine
  (`docs/research/2026-12-23-scottish-pyramid-play-off.md`).
- **Delete account on the older version** leaves the diary in the browser. The copy in the account would stay too, but there is none while `CM_DIARY_SYNC` is unset.
  One more thing stays: the note that this player stopped the emails with answers (`reports/nomail.json`, by the account's id). Main removes it, also at its
  next look for deleted accounts once it is live again (`answermail.mjs` tidy).
- **Restore of a kept 30-day version from the admin page:** the older server refuses it. Nothing is written wrongly.
- **A tab that still has main's page open after the way back:** when its save goes over another device's, it asks the server to keep that one for 30 days. The older server
  does not know this and keeps no copy, as on the live site today. It ends when the tab loads again.
- **States of error reports:** the older server writes its own files; the causes and versions wait in files that it does not open.

### What could not be tried

- **The browser's own build of the two engines, and a player who plays by hand** (transfers, the registration screen, matches watched on screen). The trial above used Linux builds of the same sources.
- Safari, iPhones, Android and Firefox.
- The real store and its conditions, and a real mail.

### How to go back

Two commands, once `claude/deploy-way-back` is in main (`web/deploy/README.md`, Going back):

```bash
web/deploy/cloud-deploy.sh --back --dry-run
web/deploy/cloud-deploy.sh --back
```

- Each main deploy first notes what the site runs, so nobody has to look for an image. Nothing is built.
- **Tried:** the note and the dry run with the real app and the real registry, read only; the whole `--back` with a stand-in for `fly`, up to the site check and
  the branches. **Not tried:** the real `fly deploy --image` on the main app (`--promote` has used the same command there).
- `cloud-deploy.sh --from <an older commit>` is no way back: the engine guard refuses it once main's engine is live ("is not an ancestor").
- **By hand, if `--back` does not work.** Both steps **need the owner's yes**: the first is a forced push, the second changes the main site. The branches go
  first, so that no other deploy can come between (review C508). To today's version, release 289, whose image was in the registry on 24 December:

  ```bash
  git fetch origin && git push --force-with-lease origin ba81dd92^{commit}:refs/heads/deploy/main ba81dd92^{commit}:refs/heads/deploy/engine
  fly deploy --wg=false -a cm0102-web --image registry.fly.io/cm0102-web@sha256:6778b8bf0ec53fa888ef292bf2d18e8a024894455a468f3df25cd11dca390900
  ```

  The second runs in a folder with the app's own `fly.toml` (`fly config save -a cm0102-web`). For another version: `web/deploy/way-back.sh read` prints its digest and the two commits.

**Advice, in this order:**
1. `claude/deploy-way-back` into main, so that the next deploys are noted.
2. `claude/live-small-fixes` (`c15a1278`) on the main site, **with the owner's yes**: `cloud-deploy.sh --from c15a1278`. It is the live version with three fixes: the save, the data
   sets, Firefox's start. No engine is built for it. `--back` then returns to it from the big version. It has no fix for two machines (C424); that comes only with main.
   With a yes for the save's fix alone, `2a32f9fb` goes in its place, and going back to it can still lose a data set.
3. **Then it goes into main, and the preview is deployed again,** before the big version (review C507). Without it `--promote` refuses, and a plain deploy of main goes
   live but cannot move its two branches. Prepared: `claude/live-small-fixes-into-main` (`e6e9a1ae`, on main `26360725`), a merge that changes no file of main; its message has the
   proof, file by file. On a newer main an ordinary merge of `e6e9a1ae` is enough (`git merge e6e9a1ae`): tried by the reviewer, it leaves main's files as they are. Do not
   repeat `-s ours`, which would drop a later commit of the live branch without a word. It holds `2a32f9fb` and `83c8f3e8` too, so it serves whichever goes live.
4. The big version on the owner's day, and `--back --dry-run` at once after it.

**Who says so:** `--back` changes the main site, and it moves deploy/main and deploy/engine backwards, which is a forced push of these two branches. So it runs on the owner's word.
A yes in advance, for the days after the big version, saves the time when it matters. Without the two branches set back, a later small fix of main would go live on the old
engine, unnoticed by the guard (review C508); `--back` sets them itself.

## 5. The What's new note

Written in ten languages on `claude/live-next-texts`, "Your careers now have a home"; not to be merged before the owner agrees to the text.
**As written it no longer fits, and must change before it is merged:** it names Careers, Planner, Progress and the 18 game options, which no player sees
until the owner releases them, and it takes its date and its last line from "14 days after the deploy", which is no longer so (a feature may
have no day yet). Two ways: the note comes with the wave that releases those features, or it says only what is for everyone at once (safer saving). The
new features list themselves in What's new when they are released, without a note.

## 6. The first hours after the deploy

The levels are a proposal; **the owner confirms or changes them before the day.** They are judgement, not measurement: nobody has counted the usual level of each.

### For the owner

- **Deploy in the morning of a quiet day**, so that somebody looks during the hours after it, not at night.
- **Three things mean: go back at once.** The page does not open, or the game does not start, for everybody. A player lost a save because of the new version. Players
  can't sign in.
- **Going back takes a few minutes and loses no save** if the three small fixes went live first (part 4). Players then don't see the new features until they come again.
- **Everything else can wait for a fix**: a wrong text, a new screen that does not open, one browser with a fault. The older version is not needed for that.
- **Where you look**: Admin, Overview, the panel Versions. Compare "Error reports per 100 visits" of the newest line with the last line, the week before. Up to twice as many is
  no reason to worry: players try new things, and the new version may report more. On a phone the table moves sideways.
- **Say before the day**: may the orchestrator go back by itself in the three cases above, when you do not answer within 30 minutes? Otherwise it waits for you.

### For the orchestrator, in this order

| When | Look at | Good | Not good |
|---|---|---|---|
| **At once** | The script's own check of the site; then open the page yourself, start the game, open Saved games and Squad Hub's Clubs, sign in | All open | One does not, twice, in a fresh private window too: **go back** |
| | `cloud-deploy.sh --back --dry-run` | It names the version before | Find out why now, not when it is needed |
| **After 15 minutes** | Admin, Overview: "To look at", reports sent by players | None about saves | Read each about a save **first** (below) |
| | Admin, Error reports, Causes: the ones with no state, newest first | Causes known from before | A new one from three or more people: read its log |
| **After 1 hour**, then 3, 6 and 24 | Overview, Versions: the newest line | See the levels | See the levels |
| | The three signs of a lost save (below) | None | One: stop and look |
| **The next morning** | The same, and Early access: the 28 new features stand under Not released, or on the days the owner gave; the older ones have their days as before | They do | Correct them on that page |

**Levels, by the Versions panel** (at least 50 visits; below that the panel says so itself, and only single reports count):

| Number | Go on | Look for the cause now | Go back |
|---|---|---|---|
| Error reports per 100 visits, against the week before | up to 2 times | 2 to 3 times | over 3 times, **and** most are one new cause that stops the game, with no fix ready in 2 hours |
| Reached the game | about the same from hour to hour | falls by 10 points between two looks, or is under 70% | under 50%, and the game does not start for you either |
| Sudden stops per 100 visits | falls or stays | more than an hour ago and still rising after 6 hours | only together with a new cause in the reports |

The week before also has the few visits of admins on the preview. It has no number for "Reached the game" and for sudden stops: the live version does not count them. So at this first deploy these two have only
themselves to be compared with. From the deploy after it, the version before has its own line.

**The signs of a lost save.** One that is confirmed, and is the new version's doing, is enough to go back:
1. A player writes that a save is gone or old. Ask which save and when; look at the report's log for the lines `page: cloud saves:`,
   `saves are not in the browser's storage (…)` and `page: the user folder was not saved:`. The person's page in Admin shows their cloud saves, and
   the versions kept for 30 days: **give the save back first**, then look for the cause.
2. Overview, the card Saves: the total falls. It normally only grows slowly; it also falls when Cloud Saves end (from 29 December), so look at Members too.
3. One of these two log lines from several people whose browser is not a private window and whose disk is not full (the reason stands in the line). The words the player sees,
   "NOT saved in this browser", are never in a log: do not search for them.

**What cannot be seen in Admin:** how many players were shown "NOT saved in this browser" (only who sends a report tells it; a count would need new data from the page, and a sentence in the
privacy page); players who did not allow statistics; a page that does not open at all, for it sends nothing: then the newest line's visits hardly grow between two looks
an hour apart (Admin has no visits by hour).

**Know when reading the numbers:**
- With the site's two machines a visit can be counted by both, so visits are somewhat too many and "Reached the game" somewhat too low, on every line alike.
- A sudden stop is told at the player's next visit. In the first hours most of them happened on the version before, but the panel counts them with the new one.
- The new version reports fewer false stops, and has more kinds of reports. So the number of all reports can move either way without the game being better or worse.
- A small fix that changes only the page brings no new engine, so its visits count with the line of the version before it.
- **Going back takes the panel away**, for the older version's Admin has none: write its numbers down first (a picture of Overview).

### If you go back

1. The word of the owner, or their yes given before the day (above). 2. A picture of Overview, and the logs of the cause. 3. `cloud-deploy.sh --back`, then the checks of "At once" again.
4. Tell the players only if they saw something break. 5. The older version does not have the features that wait, so none comes out. When it goes live again the releases stand as
they were (`early/release.json`): change the days on the admin page if the time away was long. Who saw the What's new note already does not get it again.
