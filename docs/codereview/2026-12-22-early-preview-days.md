# Review: claude/early-preview-days @ eb92b6fa

22 December 2026 (UTC). The preview never starts a new feature's 14 days (C232), against origin/main cb84d71b.

**Verdict:** ready to merge. No finding. It must be in the image of the preview **before or together with** the first build
that has a new key (`career-diary`): a preview without it still writes the day.

**Read:** the whole diff; early.mjs and early.js whole; every use of the days: `/api/me` (cloud.mjs `earlyFor`, server.mjs),
shares.mjs, whatsnew.js, the admin page's Early access tab, the admin MCP's `early` and `opening`; `--preview` and `--promote` in cloud-deploy.sh.

**Run:** early.test.js (9, pass); early-check.mjs whole (exit 0, "all ok", with the new check). A script with this early.mjs as the preview,
main's present early.mjs as the live site and this one as the promoted site, on one stand-in store, over 10 days.

**Not run:** the full `npm test` (the author's: 1126, 0 fail). GitHub shows no check run for this head. No real store.

## What was asked

- **Days already running do not move.** Run: the preview writes nothing while it reads, and a day the live site sets
  meanwhile stays. The preview's features.js and the live site's have the same 41 keys today, so no feature has begun its days on the preview.
- **A promote of the preview's exact image.** The server decides by `CM_CHANNEL`, which is a secret of the preview's app, not in the
  Dockerfile or the image. The promote deploys the image with the main app's own settings, so it runs as the main site. Run: promoted 10
  days later, the feature gets 14 days from that day, written once; the preview then shows the same day.
- **An admin on the preview** counts as a Club Legend (`planOf`, cloud.mjs:492), so they have the feature. The admin page
  says that its days have not started and leaves the box empty; Save with an empty box does nothing.
- **A locked player on the preview** sees the locked line. The game doesn't start there for them, as before.

## Small points (no answer needed)

- **The day in the locked line is not a real one on the preview.** "Club Legends have it now · everyone from {date}", and What's
  new's "Coming soon", show today + 14, which moves by a day each day. Only someone who opens the preview's address and is
  no Club Legend sees it. A line without a day would be right, but it is a new text in ten languages.
- **Open now on the preview** writes today's day for both sites (run): the live site then opens the feature to everyone at its first
  build, with no Club Legends period. The README and the skill say so; the page's question ("Open … to everyone now?") does not.

## What can a player no longer see or do after it?

Nothing. A new feature is early on the preview, as it was; on the live site nothing changes.

## The old code beside the new

The live site's present code doesn't know a new key, keeps it when it writes another feature's day (run), and never lists it. If
the store can't be read, both count every feature as open and write nothing, as before.
