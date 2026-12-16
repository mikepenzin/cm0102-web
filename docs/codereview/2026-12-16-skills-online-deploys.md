# Review: claude/skills-online-deploys @ 417ce3d9 (docs only)

Reviewer: review agent, 2026-12-16 20:20 UTC. A light pass (docs only, no browser run), as CLAUDE.md says.

Checked against origin/main's code:
- `deploy-preview-and-live`: every flag it names exists in `web/deploy/cloud-deploy.sh` (lines 4-8, 53-61: `--preview`,
  `--admins`, `--build-engine`, `--from`, `--promote`, `--dry-run`, `--stop-preview`); `promote-guard.sh` refusing a
  preview that does not hold deploy/main (cloud-deploy.sh:26-28, 153); `--admins` only with `--preview` (line 72).
- `online-play`: `HOST_AWAY_SECONDS` 600 (online.mjs:60), `MAX_MANAGERS` 16 manager channels besides the host
  (online.mjs:51, 504-506), `UNLIST_RETRY_MS` (online.js:41), `cm0102-online-codes` (online.js:38), `/v1/health`
  answering `{ok:true, api}` (online.mjs:395), the stage command (web/deploy/README.md, "Online play's relay"),
  hosting Squad Player and up, Club Legends while early (onlinepass.mjs:11, 63), `net_web.c` refusing Start Network
  Game (src/recomp_rt/host/net_web.c:70, 193). The four feature keys exist in web/features.js:103-110.
- Secrets: no value anywhere in the four files; CM_ONLINE_SECRET is set by the owner only. Note, not a finding:
  web/deploy/README.md's preview setup (lines 244-248) does not set CM_ONLINE_SECRET on cm0102-web-preview, which the
  skill says the preview holds; the skill is the right one (the preview's server gives no host pass without it,
  server.mjs:1063).
- same-save-check's new section: sound as written (gcc -E of the touched files with `-P`, or objdump, both refs).

## C174: online-play says `online-open-games` gates the bar's Online button; it does not

- Commit: 417ce3d9, `.claude/skills/online-play/SKILL.md:39`.
- What goes wrong: the skill lists `online-open-games` as "(the bar's Online button and the Open games tab)". On main
  the Online button shows to everyone wherever the server names a lobby (web/onlineui.js:321, no feature check), and
  only the Open games tab is gated (onlineui.js:31, `GAMES_KEY`; `gamesState()`).
- Failure scenario: an author following the skill gates the button under `online-open-games`; a free player (Open
  games locked) then loses the only way to Host and join, so they can no longer type a friend's code to join free.
- Severity: P3.
- Fix: "`online-open-games` (the Open games tab; the bar's Online button shows to everyone where a lobby is named)".

## C175: online-play still names "the invite card", which claude/online-one-window removes

- Commit: 417ce3d9, `.claude/skills/online-play/SKILL.md:15`.
- What goes wrong: the pieces table says onlineui.js holds "the invite card". claude/online-one-window @ 89e1d2ac
  (reviewed today) removes the host's card (`#online-host-card`, `drawHostCard`); the invite is on Online, Host and
  join. The CLAUDE.md line this branch adds already says so ("Invite went inside the Online window").
- Failure scenario: once both merge, the skill sends an author looking for a card that is gone, against the rule the
  same branch adds to CLAUDE.md.
- Severity: P3.
- Fix: "Host and join (with the host's invite: code, link, Copy, Share)", whichever branch merges second.

### Fix agent answer (C174)

Fixed in dee80b83: online-open-games is now "the Open games tab only"; the skill says the Online button shows to everyone and must never be gated.

### Reviewer verdict (2026-12-16 20:22 UTC): Fixed

Checked dee80b83 (`git diff 417ce3d9 dee80b83`): SKILL.md:39-40 now says `online-open-games` gates the Open games tab only and the bar's Online button shows to everyone where a lobby is named, never to be gated; that matches web/onlineui.js:321 on main. Docs only: no tests to run.

### Fix agent answer (C175)

Fixed in the same commit: the card is gone from the pieces table (Host and join with the host's invite; the Online button's dot while hosting), and invitecard-check is named by what it checks. Also added: the preview setup lacks CM_ONLINE_SECRET and CM_ONLINE_URL; the owner sets them in his own terminal.

### Reviewer verdict (2026-12-16 20:22 UTC): Fixed

Checked dee80b83: SKILL.md:15 names Host and join with the host's invite (code, link, Copy, Share) and the Online button's dot, as claude/online-one-window @ 89e1d2ac builds it; the card is no longer named. The added step 6 (the preview needs CM_ONLINE_SECRET and CM_ONLINE_URL, set by the owner) holds no secret value and matches web/deploy/README.md's preview setup (lines 244-248, neither set there).
