# Review: claude/owner-zapier-pref (repeating work in Zapier; the YouTube channel)

Reviewed 2026-12-19 15:34 UTC by the review agent. Branch claude/owner-zapier-pref at fc86b98a, on main. Docs only
(one CLAUDE.md paragraph), so one light pass.

**No findings.**

- **The paragraph** records the owner's preference: repeating or self-running work goes in Zapier, through its
  connector, not in a session's scheduled task. The YouTube default is the game's channel, uploads are unlisted
  first, and the owner makes them public.
  - The channel's name is public, and no account detail, address or token is in the text.
  - Nothing in CLAUDE.md, .claude/skills, docs/*.md or web/deploy/README.md uses session scheduled tasks or mentions
    YouTube in a way that this contradicts (`git grep` for scheduled task, send_later, create_trigger, cron, watcher,
    hourly, YouTube).
- **A note on scope, not a finding:** the review agent itself runs on an hourly schedule of its session, and the fix
  agent merges main every 30 minutes. Both are repeating work "as a scheduled task of a session". Read literally, the
  new paragraph covers them too, though the owner set them up that way. If the preference is meant for product work
  (uploads, posts, events) and not for the agents' own loops, one clause would say so, for example: "(the agents' own
  review and merge loops excepted)". The orchestrator may ask the owner.
- **What a player can no longer see or do:** nothing (docs only). No checks run.
