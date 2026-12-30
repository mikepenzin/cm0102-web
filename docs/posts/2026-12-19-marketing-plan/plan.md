# YouTube channel plan, 19 December 2026

Channel: "CM 01-02 in Browser" (@cm0102inbrowser, id UCm5e-jw2OKRwtdcC-qe19Hg), read through the Zapier connector today.
It has 2 videos (both public, 21 November: how to play, 412 views; save editor, 145 views) and 13 subscribers.
Nothing has been uploaded, changed or posted. Every public step below waits for the owner's yes, through the orchestrator.

Facts used come from `web/features.js`, `GLOSSARY.md`, `web/README.md` and the live `/api/me` and `/api/library`
(19 December 2026). Where the early-access day matters it is written in the text.

## 1. What the channel should have

Today's gap: nothing on the channel shows online play, which is the biggest thing the site has added since 21 November.

| # | Video | Shows, for whom, length | How |
|---|---|---|---|
| 1 | Online: host a game | Network Play, Start Network Game, the Online window's Host a game, Copy link and Share, keep the tab open. For a player who wants a game with mates. 1:30 | `make-videos.mjs online-host` |
| 2 | Online: join a friend's game | The invite link or code, Start the game, the game joins by itself. For the mate. Joining is free, no account. 1:00 | `online-join` |
| 3 | Online: find a game in Open games | Open games, My games, Host again. For a player with no friends online. 1:00 | new film (a short script, no relay faking beyond the others) |
| 4 | Online: a friend on the standard PC game | Friends on the PC game may join, with the address (no download) or CM01/02.app Link. For PC players. 1:30 | `online-pc-address` (rendered by make-videos.mjs online-pc-address, not kept in git), `online-pc` |
| 5 | Squad Hub tour | Players, Scout and a short list, a player's details, manager attributes, club finances, Create club. For the save-editing crowd. 2:00 | new script |
| 6 | The Patches options | Contract back, Quick Result button, attributes above 20, squad size limit, pause on injury. For players who know the PC game. 1:30 | new script |
| 7 | How to play, updated | Replaces nothing yet: a new version of video 1 of 21 November (new start, Squad Hub, Online). 2:00 | `make-videos.mjs app` |
| 8 | Save editor, now Squad Hub | The 21 November editor film shows a button that is now called Squad Hub (glossary: its bar button "was called Editor"). 2:00 | `make-videos.mjs editor` |

Order of work, cheapest first: 1, 2, 4 (the films exist or run from the script; about 15 minutes of render for the online set),
then 8 and 7 (need a Juventus save, `CM_VIDEO_SAVE`), then 3, 5 and 6 (new scripts: the heavy part). Videos 3 to 6 and 7 to 8
should be asked about before any recording, as the brief says.

Honesty about early access (from `/api/me`, 19 December): online play and Friends on the PC game open to everyone on 28
December, hosting from a phone 29 December, My games, Open games and the reload pause 30 December, PC friends joining by
address 31 December, Contract back and Quick Result button 1 January 2027. Until then they are Club Legends first.
One thing must be said in the films' words: hosting is part of Membership, joining is free (the site's FAQ: "Anyone can join a game with a link or a code. Hosting a game is part of Membership (Club Legends first)").
The orchestrator should confirm that wording is still true on the day each video goes public.

## 2. Title, description, tags

Common footer of every description (keeps the channel's line):

```
Unofficial fan project, not affiliated with Sports Interactive, SEGA, Eidos or Square Enix. Championship Manager is a trademark of Square Enix.
Music: "Matchday Manager", made with Suno.
```

Chapter times (0:00 ...) are added from each film's `steps.json` when it is rendered; they are not guessed here.
Every upload goes unlisted first.

### 1. Host

Title: `CM 01/02 online: host a network game in your browser, and invite friends`

```
Host a Championship Manager 01/02 network game in your browser, with no LAN, no VPN and no router settings.

In this video: Network Play and Start Network Game, then the Online window, Host a game: your invite link and 8-letter code, Copy link and Share. Keep the tab open while your friends play.

Friends join free, with no account. Hosting is part of Membership, and for Club Legends first until 28 December.

Play: https://cm0102.app

<footer>
```

Tags: championship manager 01/02, cm 01/02 online, cm0102 multiplayer, championship manager multiplayer, cm 01/02 network game, cm 01/02 in browser, play cm 01/02 with friends, retro football manager, cm0102

### 2. Join

Title: `CM 01/02 online: join a friend's game from your browser (free, no account)`

```
A friend hosts, you join, you each manage your own club in the same career. Open the invite link, or click Online and type the 8-letter code in Join a friend's game. Click Start the game: it joins by itself.

Joining is free for everyone, signed in or not. Nothing to install.

Play: https://cm0102.app

<footer>
```

Tags: cm 01/02 join online game, championship manager 01/02 multiplayer, cm0102 online, play cm 01/02 free, cm 01/02 browser, championship manager, retro football manager

### 3. Open games

Title: `CM 01/02 online: no friends? Find a game in Open games`

```
Click Online, then Open games to see games other players have listed, and join one. My games keeps the games you hosted and joined, so you can host or join again, mostly with the same code.

When you host, your game is listed by default; untick it to keep it to friends. A career with other human managers is not listed unless you tick it. If your career was listed before and you now host it unlisted, it gets a new code: send your friends the new invite. Open games and My games are Club Legends first until 30 December, then for everyone.

Play: https://cm0102.app

<footer>
```

Tags: cm 01/02 open games, find a cm 01/02 game online, championship manager multiplayer, cm 01/02 lobby, cm0102 online, cm 01/02 browser

### 4. PC friends

Title: `CM 01/02 online: friends on the standard PC game can join your browser game`

```
A friend on the standard PC game (CM 01/02 3.9.68) can join your browser game, with no extra download.

You, the host: click Online, then Host a game, and tick "Friends on the PC game may join". Send your friend the invite link or the code.

Your friend, on the PC where they play CM 01/02:
1. Open the invite link in a browser (or type the code on cm0102.app: Online, Join a game).
2. Click "Join from the PC game". The page shows an address.
3. Within 10 minutes, start CM 01/02 in a window: Network Game, Join Network Game, type that address and click Join.

Each click lets in one try, and only from that PC's internet connection: no VPN, phone or other network in between. Not connected? Click "Join from the PC game" again.

Hosting is for members (Squad Player and higher). Joining is free, no account needed.

Play: https://cm0102.app

<footer>
```

Tags: cm 01/02 pc online, championship manager 01/02 network play, cm 01/02 3.9.68, cm0102 lan online, championship manager multiplayer pc, retro football manager

### 5. Squad Hub

Title: `CM 01/02 Squad Hub: edit players, staff and clubs of your save in the browser`

```
Squad Hub is where you change a saved game: Players (filter by nation, league and club), the Scout, a player's details, reputation, personality and contract, any manager's or coach's attributes, any club's record, stadium and finances, and your own club with new players.

Several of these are Club Legends first; each opens to everyone on its own day. Your old save is kept as an older copy.

Play: https://cm0102.app

<footer>
```

Tags: cm 01/02 save editor, cm 01/02 editor, championship manager 01/02 editor, cm 01/02 squad hub, cm0102 scout, cm 01/02 browser, cm 01/02 create club

### 6. Patches options

Title: `CM 01/02 options you can switch on: Contract back, Quick Result and more`

```
The page's Settings has a Patches tab with the game's extra options. In this video: Contract back (change the contract you offered a player you are buying, before he answers), the Quick Result button on the match screen (on by default; turn it off so it is not pressed by accident), attributes above 20, Pause on injury and the squad size limit.

Contract back and the Quick Result button are Club Legends first until 1 January, and the others by day on the Early access list. Each option says in the game what it changes.

Play: https://cm0102.app

<footer>
```

Tags: cm 01/02 options, cm 01/02 patch, cm 01/02 contract, championship manager 01/02 tips, cm 01/02 quick result, cm0102, cm 01/02 browser

### 7. How to play (updated)

Title: `Championship Manager 01/02 in your browser: how to play (free, nothing to install), 2026 update`

Description: the existing text of the 21 November video with the three fixes in section 4 below (link, price, chapters from the new steps).

### 8. Save editor (Squad Hub)

Title: `CM 01/02 Squad Hub: change any player's ratings, club and contract in your saved game`

Description: the existing text with Editor replaced by Squad Hub, the link and the Squad Hub features of video 5.

## 3. Posting plan

- **Where**: the channel first. Every upload unlisted (Zapier `youtube_upload_video`, privacy unlisted). The owner makes it public.
- **When**:
  - Now: record 1, 2 and 4 (online set) unlisted; ask for the owner's yes on the three corrections of section 4.
  - 28 December (online play opens to everyone): 1, 2 public. 31 December: 4 public (the PC routes).
  - 30 December: 3 public. 1 January 2027: 6 public. Squad Hub (5) and the updated 7 and 8 when recorded.
  - The weekly Tuesday Buy Me a Coffee post (docs/posts) and the Reddit thread can carry the link on the same day; the owner posts them.
  - Forum (champman0102): one post for online play, drafted in the release-posts style (BBCode, no asterisks), posted by the owner. Not before 28 December, when it opens to everyone.
- **Zapier**: what can run on its own without a public change:
  1. A weekly read of the channel (subscribers, views of each video) sent to the orchestrator: read only.
  2. A reminder on each opening day (28, 30, 31 December, 1 January) to the owner: "make video N public".
  3. Upload of a finished render as unlisted, from a file the agent names. Never public, never a channel change.
  Making a video public and changing a description stay with the owner's yes.

## 4. Outdated links and text found

Read on 19 December 2026.

1. Both videos' descriptions link to `https://cm0102-web.fly.dev`. The site is `https://cm0102.app`. (A public change: needs the owner's yes.)
2. The how-to-play description says "Optional Cloud Saves (£5 a month)". The site's offer today is "$5 a month" (`/api/me` `offer.price`), and the plan's name is Membership (Cloud Saves and the Scout).
3. The editor video's description says "Editor, at the top of the page", and the film shows that button; it is Squad Hub now. This film is outdated on screen too, so it needs a new recording (video 8).
4. Both videos' tags include "cm 01/02 2025 database"; the Library now goes to 2026 (October 2026 Data Update). 26 databases is still right.
5. The GitHub fork's About link is `https://cm0102-web.fly.dev/`; the site is `https://cm0102.app`. The README's line "The current release is 0.8.0. It is the last planned feature release" is the original's text; the base of this fork is 0.8.1 (`docs/web-port/bosman-base.txt`). The owner decides whether either changes.
6. The site's Help line says "Two short videos show how to play here and how to edit a saved game". Changed on `claude/video-words` (23 December 2026) to "New here? Watch our video guides on YouTube.", which stays true with any number of videos.
7. The site's page text has no stale old-domain or "no online play" claim. Its Christmas line ends 1 January.

Not reachable: Reddit (the fetch tool refuses reddit.com), the champman0102 forum (not tried: the owner's account side), the channel's public page (returned only page chrome). So any link in the Reddit post of the original author, or on the forum, is not checked.

## Needs the owner

- The corrections in section 4.1 to 4.4 (public text of two public videos).
- Which of videos 3, 5, 6 may be scripted and recorded (heavy).
