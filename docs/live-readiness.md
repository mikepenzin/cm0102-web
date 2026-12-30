# The main site's next version: what changes, what is needed, the way back

**It went live on 30 December 2026 at 06:33 UTC:** `8f822c3a3dddb591011092450724462fbda6a9e7`, with `cloud-deploy.sh --promote`. Before it the main site ran
`9e845b71f9e2263fd8da40456f21fb53449e5223`, since 27 December 19:18 UTC. **That is the version to go back to**, `--back 9e845b71`: the branch deploy/back holds its note, and
the dry run after the deploy was ok. The rest of this page was written before the day; where it says "live", "today" or "main", it means the versions of then.

26 December 2026. Live then: `2cc642fa` (the branch deploy/main). Read and tried: main at `9df26e4e`, with claude/release-days on top. Nothing here was live yet, and
the owner decided. From the code and git; what was tried and what was only read is said in parts 3 and 4.

**The day (the owner, 26 December): Wednesday 30 December 2026, in the morning (UTC+2).** The final version is on the preview by the evening of 28 December. The first features go to
players after the middle of January.

## In short

1. 31 new features, and **no player sees anything of them until the owner releases them**: only admins do. The owner releases each on the admin page's Early access
   tab, to Club Legends and then to everyone (part 3, A). Tried with the real server, for every kind of player, in the Christmas week and after it.
2. **Days planned on the preview are the exception:** they count from the main site's first minute. The steps before the deploy are in part 3, A.
3. For everyone at once: 15 options of the game's own box also on the Settings page, safer saves with two devices, and the game's rules nearer to real life (part 1).
4. The privacy texts have the owner's yes (part 2).
5. The way back works, and going back from `8f822c3a` to `9e845b71` lost nothing in the trial of 30 December (part 4). Testers need one step before it (part 4, How to go back).
6. What to look at in the first hours, and when to go back: part 6.

## 1. What changes for a player

"Early" is the key in `web/features.js`: hidden from every player until the owner releases it, then Club Legends first, then everyone, under the usual
levels. "Everyone": from the first minute.

### New, early

| What | Where | Key |
|---|---|---|
| **Careers**: a diary of every career, kept also when its save is gone; notes, trophies, a picture to share | Saved games, a new tab | `career-diary` |
| **Career timeline**: the story of a career, with a PDF and a picture | Season review and Careers | `career-timeline` |
| **Squad planner**: your squad by position, contracts, loans and gaps | Squad Hub of a save, the new tab Planner | `squad-planner` |
| **Injuries and bans**: who can't play for you and for your next opponent | The same tab | `injuries-bans` |
| **Add leagues**: more countries in a career you already have, as a new save beside the old one; Chrome, Edge and Firefox (from 115) on a computer | Squad Hub, its start | `add-leagues` |
| **Progress**: who grew and who faded between two saves | Squad Hub of a save, a new tab | `squad-progress` |
| **Install the game** as an app | Help; the tip on a phone | `install-app` |
| **The newest save after a stop**: the next start names it, with Open it | The start, after the game stopped on the screen | `stop-save` |
| **A poll about online worlds**: asked once; one day, for every player at once | A card, and a line in Help | `poll-online-worlds` |
| **Your reports**: what you sent, and how each report stands | Help | `my-reports` |
| Scout: **value for money**, and **export to a spreadsheet** | Squad Hub, Scout | `value-for-money`, `scout-export` |
| Ten game options: the Auto Save in a file of its own; positions in every tactics view; scores in the middle; compare without asking; attributes as stars or hidden; clear Future line; bids up to 175m; no price complaints; squad status of every player; training facilities as a number | Settings, Patches | `auto-save-own-file`, `tactics-positions`, `middle-scores`, `compare-without-asking`, `attribute-display`, `clear-future-line`, `more-offer-amounts`, `no-price-complaints`, `any-squad-status`, `facilities-number` |
| Nine rules for a new game: more substitutes; 30 players for European cups; bigger national squads; Basque clubs sign any player; no foreign limits in a country; loans can be ended at any time; restricted tactics; your manager's potential is 200; a limit of marking and positioning | Settings, Patches, Rules of a new game | `substitutes`, `european-squad-30`, `national-squads`, `basque-any-player`, `foreign-limits-in`, `loans-end`, `restricted-tactics`, `manager-potential-200`, `marking-limit` |

All 19 options are off by default, and off is the original game. Once a feature is with Club Legends, the others see it locked, with its day (the newest save after a stop shows them nothing).

### For everyone, at once

**Settings: 15 options that have no key** (the owner's choice: they said that all new features wait)
- Text size, Side bar text, Rating colours, Card icons, Assist icons, Goal difference, Star players, Position colours, Key attributes, Clean sheets, Last scout rating, Plan with
  injured, Hide unavailable, Squad columns, Load every player. Players have them on the live site already, in the game's own Options box; on the Settings page they are new.
- With them comes a search, "Find an option", and "Missing a player?" in Help. To hold them back too, they need a key first: a small change before the deploy.

**Saves**
- An older browser (Chrome and Edge before 137, for example), with the game's Save Safely turned off: a tab closed in the middle of the game's own save no
  longer loses the save there was (`midsave.js`, C342 to C344).
- Two devices: a save that a later one replaced is kept 30 days, and Saved games has a way to bring it back.
- Two devices that send the same save at the same moment no longer lose one, also between the site's two machines.
- Saves that the browser deleted by itself are told, with what to do.
- Safer saving on a full disk, and the card "NOT saved in this browser", are live already.

**The game**, whatever its options
- A look at the Home or Away table no longer changes who plays a play-off or who goes up or down.
- The Assistant's picks stay inside the next match's limits on foreign and older players.
- Gold Cup qualifying: the right teams, each once, on their days. The World Cup of 48 teams and the Nations League finals are played on their real days.
- Brazil's state championships have the clubs and the year of their season.
- A key pressed too early on the start screen, or in Save Game and Load Game, no longer sends the name into the wrong place.
- The stop in Asia's World Cup play-off (careers from 2005/06) is fixed, and live already.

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
- Saved games: the long warning is behind an info button (ⓘ).
- Answers to reports are marked as read also on Safari and iPhones before iOS 26.
- A report can be answered by email too.

### What goes away or moves

Nothing that a player has today was found to be taken away. Compared on 26 December: every English text of the live page is still there, but for 19 sentences that now say it in other
words. What is different:
- **Season review, and Squad Hub's Clubs, Scout and Staff** are drawn by the new screens. If they do not load, the page says so, with Try again.
- **Once released:** Careers is the second tab of Saved games, so Tactics and those after it move one place; Planner and Progress stand among Squad Hub's tabs, so Staff and Clubs move.
- **A season's name**: "2002" for a league played in one calendar year, "2002/03" for the others. Before: always the second form.
- **Fewer "sudden stops" in Admin**: a tab that was closed as usual, or on a phone in the background, is no longer reported as one. The number falls without
  the game being better.
- **Sent reports**: at most 20 a day from one person. Before: no limit of one's own (200 a day for all).
- **After 1 January**: only if a feature is released to Club Legends before 2 January (part 3, A). This is the one case where players see something and lose it again.

## 2. The privacy page: every new sentence

**The owner said yes on 26 December 2026** to these texts on the main site with the big version, as they stand in main `51643436`; nothing in the page changed since. A sentence that changes
later needs a new yes.

Word for word from `git diff 2cc642fa origin/main -- web/privacy.html` (26 December). **The page is public, so it tells of Careers, shared careers and Polls while these still
wait.** It can stay so: a text that comes before the feature does no harm, the other way round does.

**The preview**
- "The test version of the site keeps its own data in your browser, apart from the main site's." and "A report also says whether it came from the
  test version of the site." *Why:* players may be on the preview, whose storage is another one, and its reports say so.

**Error reports**
- "If the game stops on an error, its message, the last lines of the game's log **and the version of the site's page you had open** go to the server too."
  and "… and the versions of the engine **and of the site's page**." *Why:* the page's version is sent now, to tell whether a fix was there.
- "One person can send 20 reports a day: when a report comes with neither the random id nor an account, the server counts it by a scrambled form
  of the IP address, in its memory only, until the day ends." *Why:* the new limit needs a count.
- "What you wrote in a report that was not sent stays in your browser for up to a month, so that you can send it later." *Why:* the kept draft.

**Usage statistics: how visits end** (approved by the owner, 26 December 2026)
- "When you come back, the page also tells the server, once and with no id, how your last visit ended (you closed it, it was closed in the background, or it
  stopped while on the screen), whether the game ran as a tab or as the installed app, of the saved game in play its size, its number of leagues, its season and
  its data set, and how much memory the game took in the tab. Until then your browser keeps this, and from which data set each of your saved games was made. The
  server only counts it for the day, with your browser's system." *Why:* to see which games and devices stop more often, against the visits that closed
  normally.

**Chrome's crash reports** (approved by the owner, 26 December 2026)
- "We keep only the kind of crash (for example out of memory), the page, the browser's name and version and the system, for example "Chrome 142 · Android", the time,
  whether the tab was on screen, **and what the game's page was doing at that moment (for example starting, or opening a saved game, and whether it had just been
  loaded again)**." *Why:* the page leaves one of its own fixed words in that report. It comes with the big version.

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

**Polls (only if you answer)** (a new part)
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

**Testers** (approved by the owner, 27 December 2026)
- Privacy, With an account: "If we made you a tester of the site, your account also keeps that and since when, until you delete the account." *Why:* the tester's role is kept with the account.
- Draw rules, 3. Who can join: "Not open to testers of the site either: a player we made a tester has the Club Legend level free while they test, and is not drawn while they are one." *Why:* the prize would give them nothing.
  The page's date is 30 December 2026.

The terms, refunds and pricing pages do not change.

## 3. What the owner decides or does

### Before the deploy

**A. Which features come when.** After the deploy the 31 new features stand under Not released on Admin, Early access: only admins see them, with a
"Not released" badge, so the owner can try each on the main site. The 41 the site has now keep their days exactly.

**Steps, so that nothing comes out by itself:**
1. Before the deploy, open the **preview's** admin page, Early access. The panel "What comes when on the main site" says how many are not released and how many of them are planned.
2. Under "Not released" a planned feature has a yellow mark, "planned for" a day or "comes to Club Legends with the new version". On each one that should not come out by itself,
   press **Clear the days**. A day given on an older preview shows here too, and goes the same way.
3. Reload the page. It should say "0 of them planned", and no line "With the new version" should be there.
4. Do not plan again until the deploy is done.
5. Right after the deploy, open the **main site's** admin page, Early access: **Not released should show 31.** If one is not there, press Take back on it.

What a plan does if it stays: a day ahead counts as planned. A Club Legends day that has passed: the feature comes out with the version. Both days passed: it opens to every
player at once.

**Tried on 26 December** (`web/test/mainsite-check.mjs`, which stays in CI, so a later feature is checked too): the real server and page as the main site, over a store as the live version leaves
it. Signed out, free, Squad Player and Club Legend, on 28 December and on 8 January: no window, text, What's new, answer of the server or note in the browser names one of the 31.
An admin has them all. Releasing now, on a day, a wave to everyone and taking back were each right at the player's next load. Two small leaks were found and closed, and by the review a large one (C385):
the new page showed nearly all of the 31 when its first answer came from the live version's server, in the minutes of a deploy or after a way back. Both cases are in the check now. What stays readable for
who looks into the page's own files or the answer of `/api/me`: the keys' names. The engine and the store were stand-ins.

**Time alone releases nothing**, so the features can wait for weeks. A feature that waits has no day, and only a person on the admin page gives it one. Tried in a test
(`web/test/early.test.js`): from 30 December over half a year, at 00:00 UTC and in the evening of each day, past the 14 days, the end of the Christmas week and each new month, with the server started
again every third day, two days in ten without an answer of the store, and once with the record of the releases lost. The same 31 stayed hidden for every level. A day that was planned is
the exception: it comes.

- Release one, or several as a wave, to Club Legends: now or on a day (00:00 UTC). The day for everyone is filled in 14 days later; change it or
  leave it empty.
- A wave before 2 January goes to every signed-in player, for the Christmas week makes each a Club Legend (`christmas.js`, until 2 January 00:00
  UTC); those below Club Legend then lose it until its day for everyone. From 2 January on nobody loses anything.
- An option on Settings, Patches needs Game options, and some parts of online play need Online play: the page asks before releasing half a feature.
- **A proposal for the waves** (a suggestion, by judgement and not by any count of what players ask for; the owner changes it as they like). The first on
  Monday 18 January 2027, as the owner wants none before the middle of January; then a week apart, each for everyone
  14 days after Club Legends. The 31 keys, each once, 30 in the waves:

  | Wave | Club Legends | Everyone | What | Why together |
  |---|---|---|---|---|
  | 1. Your career | 18 January | 1 February | `career-diary`, `career-timeline`, `squad-planner`, `injuries-bans`, `install-app`, `stop-save` | The biggest new screens. The timeline is also in Careers. Injuries and bans is on the Planner tab, so the tab comes whole |
  | 2. Know your players | 25 January | 8 February | `squad-progress`, `value-for-money`, `scout-export`, `my-reports` | Squad Hub and the Scout; Your reports is small and goes along |
  | 3. Rules for a new game | 1 February | 15 February | `substitutes`, `european-squad-30`, `national-squads`, `basque-any-player`, `foreign-limits-in`, `loans-end` | All chosen when a new game starts: one reason to start one |
  | 4. What you see in the game | 8 February | 22 February | `attribute-display`, `middle-scores`, `tactics-positions`, `clear-future-line`, `facilities-number`, `any-squad-status`, `auto-save-own-file`, `compare-without-asking` | Small options for a career that already runs |
  | 5. Money and a harder game | 15 February | 1 March | `more-offer-amounts`, `no-price-complaints`, `restricted-tactics`, `manager-potential-200`, `marking-limit` | They change how hard the game is |
  | 6. More leagues in a career | 22 February | 8 March | `add-leagues` | The strongest, and the only one that makes a new save out of a career: alone, so a fault is seen at once and taken back alone |

  `poll-online-worlds` has one day, for every player at once, and is in no wave: on whichever day the owner wants to ask, from 18 January on.

  Wave 6 stands last so that the dates of the other five stay; it needs none of them, so the owner can move it to any earlier day.

  All the options need `game-options`, which the site has already. The waves can be planned on the preview before the deploy or given on the main site's admin page after it; after it is simpler, for then nothing is planned on the day.
- **The days can be planned before the deploy**, on the preview's admin page, Early access: for the 31 new features only, one or a wave. A plan does nothing until the big
  version is on the main site; a day that has passed by then means that the feature comes out with it, and to all
  players at once if the day for everyone has passed too. **Before the big version goes live, look at the plan and ask the owner about every planned day that has passed or falls
  within the next days.** The version that goes
  live must have this in it (`withPlans` in `web/early.mjs`; `--promote` of the preview has): one from before takes the file with the plan for unreadable.
**B. The privacy text** of part 2: done, a yes on 26 December.

**C. The mail service.** `RESEND_API_KEY`, `CM_PUBLIC_URL`, `CM_SESSION_SECRET` and `CM_CONTACT` are set on the main app (their names seen, no value). So answers by email
work there from the first minute, each only when an admin presses Save answer with "Also send it by email" ticked. That box is ticked by itself for a
report that the player sent and that has no answer yet.

**D. The store's word on its conditions**, in the preview's log: "the store moves a file only to a free name" is good. "does not move files on a condition"
means that two machines can still, rarely, write over each other's direct uploads.

### Settings of the server

| Name | What to do |
|---|---|
| `CM_DIARY_SYNC` | **Leave unset.** The diary's copy in the account stays off until the owner says so. |
| `CM_SUPPORT_ANSWERS`, `CM_ANSWER_FROM` | New. **Leave unset:** answers to reports by the support token stay off. |
| `CM_ASYNCIFY_READS` | New. `web/deploy/server-settings.txt` gives the main site `webkit`, which is what it does today. |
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
- **After it: `cloud-deploy.sh --back 9e845b71 --dry-run` at once** (part 4), so that the way back is known. Done on 30 December, ok.

## 4. The way back

**Tried again on 26 December: main, then back on `2cc642fa`, then main again: every line passed (34).** The saves, data sets, tactics, changes made in Squad Hub, the early access
days and the kept versions are there, byte for byte. After a full disk the cloud keeps the newest save and the newest data set too, for the live version has those fixes now. So the losses of
`ba81dd92` in the table below no longer count; the table is of 24 December, for the versions it names.

**And on 30 December with the version that went live: `8f822c3a`, then back on `9e845b71`, then `8f822c3a` again: every line passed (34).** Run by the reviewer with the same script
(Chromium; the engine, the store and the sign-in were stand-ins; `docs/codereview/2026-12-30-readiness-after-the-day.md`).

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

Another session played real careers on main's engine (`776a0773`), then on the live one of 24 December (`ba81dd92`), then on main again, and some the other way round, both built for Linux: 15 chains, 44 legs of 10 to 380 days.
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

- The real engines were not played again with `2cc642fa` and today's main; the careers above are of 24 December.
- **The browser's own build of the two engines, and a player who plays by hand** (transfers, the registration screen, matches watched on screen). The trial above used Linux builds of the same sources.
- Safari, iPhones, Android and Firefox.
- The real store and its conditions, and a real mail.

### Known points, accepted for 30 December

- **A returning player's browser has both engines for a while:** about 50 MB more (59 with the Asyncify engine) from the first start of the new version until a game has run, then the old one goes. The live version lets it go soon after
  the start. It matters only for a browser that promised nothing on a disk just above 2 GB free, where Chromium deletes a site's storage. A fresh install takes about 5 MB more (1,048 and 1,052 MB in all). Accepted by the
  orchestrator, 27 December (`docs/research/2026-12-27-one-copy-on-disk.md`, part 4, with a way to let it go earlier).
- **Open fault, live too: a connection that goes between the page and its scripts leaves the bare page**, with the words of `index.html` and no error, though the browser may have a whole copy: the worker gives a page from the server no
  file of the copy before the page has said its release (`web/sw.js` file). Loading the page again helps. It may be what one red page check showed on 26 December; not proved.

### How to go back

**First, the testers.** `9e845b71` does not know the tester's role: about an hour after the way back it would write a tester with no Cloud Saves of their own the goodbye email, and delete, with no email and no backup, the year ledger
of one who has nothing else in the cloud. Before `--back`: Admin, People, the filter **Testers**; on each line with **Give Club Legend**, press it. Only a signed-in admin can. So the owner presses it **on the same day as Make tester**,
and an emergency then needs nothing. If Admin does not open: go back, then the same within the first hour, by the testers' emails. All of it: `web/deploy/README.md`, "Testers and going back".

Then two commands (`web/deploy/README.md`, Going back). **Always name the commit that was live before the big version**, straight after `--back`: `9e845b71`.
Without a commit, `--back` goes to what ran before the last deploy: after a small fix on top of the big version that is the big version itself (review C386).

```bash
git fetch origin deploy/back
web/deploy/cloud-deploy.sh --back 9e845b71 --dry-run
web/deploy/cloud-deploy.sh --back 9e845b71
```

- Each main deploy first notes what the site runs, so nobody has to look for an image. Nothing is built.
- **Tried:** the note and the dry run with the real app and the real registry, read only; the whole `--back` with a stand-in for `fly`, up to the site check and
  the branches. **Not tried:** the real `fly deploy --image` on the main app (`--promote` has used the same command there).
- `cloud-deploy.sh --from <an older commit>` is no way back: the engine guard refuses it once main's engine is live ("is not an ancestor").
- **By hand, if `--back` does not work:** `web/deploy/way-back.sh read 9e845b71` (the same commit) prints that version's image digest and its two commits. The two steps (the branches
  first, then the image, review C508) both **need the owner's yes**: the first is a forced push, the second changes the main site.

  ```bash
  git fetch origin && git push --force-with-lease origin <its deploy/main>^{commit}:refs/heads/deploy/main <its deploy/engine>^{commit}:refs/heads/deploy/engine
  fly deploy --wg=false -a cm0102-web --image registry.fly.io/cm0102-web@<the digest>
  ```

  The second runs in a folder with the app's own `fly.toml` (`fly config save -a cm0102-web`).

**The order on the day:** the preview with the commit that goes live, the steps of part 3, A, the deploy or `--promote`, and `--back 9e845b71 --dry-run` at once after it. The live version's
own fixes are all in main already.

**Who says so:** `--back` changes the main site, and it moves deploy/main and deploy/engine backwards, which is a forced push of these two branches. So it runs on the owner's word.
The yes of 26 December covers three cases, after 30 minutes without an answer (part 6). Without the two branches set back, a later small fix of main would go live on the old
engine, unnoticed by the guard (review C508); `--back` sets them itself.

## 5. The What's new note

Written in ten languages on `claude/live-next-texts`, "Your careers now have a home"; not to be merged before the owner agrees to the text.
**As written it no longer fits, and must change before it is merged:** it names Careers, Planner, Progress and 18 game options, which no player sees
until the owner releases them, and it takes its date and its last line from "14 days after the deploy", which is no longer so (a feature may
have no day yet). On the main site today it would name features that nobody may see. Two ways: the note comes with the wave that releases those features, or it says only what is for everyone at once (safer saving). The
new features list themselves in What's new when they are released, without a note.

## 6. The first hours after the deploy

The levels are a proposal; **the owner confirms or changes them before the day.** They are judgement, not measurement: nobody has counted the usual level of each.

### For the owner

- **The deploy is on 30 December in the morning**, so that somebody looks during the hours after it, not at night.
- **Three things mean: go back at once.** The page does not open, or the game does not start, for everybody. A player lost a save because of the new version. Players
  can't sign in.
- **Going back takes a few minutes and lost no save in the trial** (part 4). Players then don't see the new features until they come again.
- **Everything else can wait for a fix**: a wrong text, a new screen that does not open, one browser with a fault. The older version is not needed for that.
- **Where you look**: Admin, Overview, the panel Versions. Compare "Error reports per 100 visits" of the newest line with the last line, the week before. Up to twice as many is
  no reason to worry: players try new things, and the new version may report more. On a phone the table moves sideways.
- **You said yes on 26 December:** in these three cases only, the orchestrator goes back by itself (`cloud-deploy.sh --back 9e845b71`, the version before it) when you do not answer within 30 minutes. In every other case it waits for you.

### For the orchestrator, in this order

| When | Look at | Good | Not good |
|---|---|---|---|
| **At once** | The script's own check of the site; then open the page yourself, start the game, open Saved games and Squad Hub's Clubs, sign in | All open | One does not, twice, in a fresh private window too: **go back** |
| | `cloud-deploy.sh --back 9e845b71 --dry-run` | It names that version | Find out why now, not when it is needed |
| **After 15 minutes** | Admin, Overview: "To look at", reports sent by players | None about saves | Read each about a save **first** (below) |
| | Admin, Error reports, Causes: the ones with no state, newest first | Causes known from before | A new one from three or more people: read its log |
| **After 1 hour**, then 3, 6 and 24 | Overview, Versions: the newest line | See the levels | See the levels |
| | The three signs of a lost save (below) | None | One: stop and look |
| **The next morning** | The same, and Early access: the 31 new features stand under Not released, or on the days the owner gave; the older ones have their days as before | They do | Correct them on that page |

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

1. The word of the owner; in the three cases above their yes of 26 December holds after 30 minutes without an answer. 2. A picture of Overview, and the logs of the cause. 3. The testers (part 4, How to go back): each has Club Legend as a gift or by a membership; the orchestrator
alone cannot give it, and does not wait for it. 4. `cloud-deploy.sh --back 9e845b71` (never without the commit, part 4), then the checks of "At once" again.
5. Tell the players only if they saw something break. 6. The older version does not have the features that wait, so none comes out. When it goes live again the releases stand as
they were (`early/release.json`): change the days on the admin page if the time away was long. Who saw the What's new note already does not get it again.
