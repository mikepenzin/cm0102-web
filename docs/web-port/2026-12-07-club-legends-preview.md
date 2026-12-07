# Club Legends preview of a Bosman Edition update (design, 7 December 2026)

The owner chose (a), and that the `preview` key stays the Club Legends' for good (7 December 2026). Built on
`claude/club-legends-preview`: web/deploy/README.md, "Preview", and web/README.md, "The preview of an update".
Differences from this design, as built: the preview's statistics are not counted apart (only its reports are marked);
the Errors tab marks Preview reports but has no filter; the main site's save of the same name is renamed before the
game starts (while the game runs it waits, not sent); the preview takes the repository's `fly.toml` under its app name.

The rule (commit 765f133a, skill `bosman-update` step 7): a new release of the Bosman Edition goes to Club Legends on
the preview for at least a day before everyone gets it. Today there is one site, `cm0102.app` (Fly app `cm0102-web`),
deployed from `main` by `web/deploy/cloud-deploy.sh`. This picks how the preview is made. Step 2 (the build) waits for
the owner's go.

## What the code says today

- **Saves.** The old engine refuses a save of a newer release only when one of the runtime's parts in the save has a
  higher version: `season.c` load wrap (0x82a9c0) shows "comes from a newer version of the Bosman Edition", then the
  game exits (0x81c67d, `save_last.c`). A release that changes the save without raising a part's version is read by
  the old engine without a word, and the next save there writes it back in the old form. So the engine is no guard;
  the cloud has to know which release made each save.
- **Cloud saves** are newest-wins (`account.js` `planSync`): a save made on the preview goes up and replaces the
  cloud's; on the main site it then comes down into the user folder and the old engine meets it. The bucket keeps
  earlier versions (snapshots), so nothing is gone for good, but a player can't get them back alone.
- **A browser's storage is per address** (web/README.md, "The move to a new address"): saves, the vault, data sets
  and tactics at one address are not seen at another.
- **The page and the engine come together.** A Bosman update changes page files too (`settings.js`, `gameoptions.js`
  rows of new options, texts). The page of the new release with the old engine shows options that do nothing.
- **Reports** carry `engine` (the engine's suspend and version, `stats.mjs`), not the release or the site.
- **Every Club Legend has Cloud Saves** (Club Legend includes Squad Player, `levels.mjs`).

## The options

### (a) A second Fly app, `preview.cm0102.app` (recommended)

App `cm0102-web-preview`: the same image, built from the commit to preview, with `CM_CHANNEL=preview` in its
`fly.toml` `[env]`. It shares the bucket (accounts, levels, gifts, cloud saves, reports, statistics) with the main app.

- **Who gets it.** The preview's server answers `files.json`, the engines and `/game/` only to a signed-in Club Legend
  or admin (`cloud.planOf(user).level === 'legend'`); everyone else gets the page with one box: "The preview is for
  Club Legends" · Sign in · Back to cm0102.app. One sign-in at the new address (cookies are per address); the main
  site's Account dialog shows Club Legends a "Try the preview" link while a preview is on (`files.json` `preview`).
- **Saves.** Its own browser storage, so the main site's local saves are never touched by the new engine. A Club
  Legend's cloud saves come down at the first sign-in there, as on a new device. Each save goes up with the release
  that made it (metadata `game`, e.g. `0.8.2`, written by the stage into `files.json` from `bosman-base.txt`). The
  main site's page keeps a cloud save of a newer release out of its user folder and never sends over it: Saved games
  lists it as "Made on the preview (0.8.2) · Open the preview", and a same-named save made on the main site goes up as
  "<name> (main site).sav", so both games stay. Saves sent before the stamp count as the main site's release. After
  the promote both sites run the same release and the held saves come down at the next sync.
- **Reports.** The preview's server writes `channel: 'preview'` and `game` into every report and heartbeat; the admin
  page's Errors tab shows a Preview tag and filters by it. Its statistics count apart ("preview visits").
- **Jobs.** With `CM_CHANNEL=preview` the server runs no scheduled work and takes no webhooks (the draw, the Cloud
  Saves end mails, the Buy Me a Coffee webhook, the move; Paddle was removed on 7 December 2026), so nothing is sent twice.
- **Promote without a rebuild.** The preview deploy pushes the same image to the main app's registry as well
  (`registry.fly.io/cm0102-web:preview-<sha>`, no deploy). The promote is `fly deploy -a cm0102-web --image <that
  tag>`, then the usual site check, and `deploy/engine` moves to the preview's commit. The image holds nothing of the
  app: the address and channel come from each app's secrets and `fly.toml`.
- **Cost.** One more shared-cpu-1x 512 MB machine that stops when nobody visits: a few Club Legends a day, well under
  US$1 a month; the certificate of one more name is free or cents. The image (about 700 MB) is stored once more. No new bucket.
- **Once, by the owner** (secrets never pass through a session): `fly apps create cm0102-web-preview`; its secrets as
  the main app's (the Tigris key and bucket, Google client, `CM_SESSION_SECRET` of its own, `CM_PUBLIC_URL=
  https://preview.cm0102.app`, `CM_LEVELS`, admins); the Google client's redirect URI for the new address; the
  bucket's CORS rule for the new origin (or the server sets it); the DNS name (`fly certs add preview.cm0102.app`);
  and a Fly token that reaches both apps in the session's network secrets (an org deploy token, since the proxy sends
  one token per host).
- **Weak points.** Two servers of different commits write the same bucket for a day; their records must stay
  readable by both (the review asks it of the update's server changes). Saves only on the preview's local storage
  (not yet in the cloud) stay there; the preview keeps running after the promote, so they still go up.

### (b) One site, two engines, the server picks

The main app serves a second set (`/engine/preview/`, its season tables and page files) and gives a Club Legend or
admin the preview set in `files.json`.

- Same browser storage for both engines: when a Club Legend stops being one (a membership ends, a gift taken back),
  or the preview is turned off, the old engine opens the new release's saves in that same folder. That is the loss
  this work exists to stop, and here it can't be kept out by the cloud alone.
- The page files differ between releases, so the server would have to serve two pages under one address, one service
  worker (`sw.js`) and one release check (`release.js`) between them: two sites in one, in every page file.
- Cheaper to run (no second app, one token) and promote is a flag, but every page deploy during the preview carries
  both sets, and the image grows by two engines and their page (about 120 MB).

### (c) One app, two addresses

The main app answers `preview.cm0102.app` too and serves the preview's tree by host. Storage is apart as in (a), one
token and one set of secrets. But the two trees are two commits of `server.mjs`: two Node processes and a router in
one machine, and every deploy of either site restarts both. More code than (a) for a saving of a few cents.

## Recommendation: (a)

It is the only one where the new engine never touches the main site's storage, it uses today's server and page almost
as they are, and the promote is the very image Club Legends played.

## Deploy steps (a)

1. A Bosman update is reviewed and merged as today. From then `cloud-deploy.sh` for the main app stops at the engine
   guard with "promote the preview" (`--build-engine` no longer builds for the main app); page-only fixes for the main
   site during the preview go from a branch off `deploy/main` (the commit the main site runs) with `--from <commit>`.
2. `cloud-deploy.sh --preview --build-engine`: builds the engines of `origin/main`, stages, deploys `cm0102-web-preview`,
   pushes the same image as `cm0102-web:preview-<sha>`, checks the preview site, and moves `deploy/preview`.
3. Club Legends play it for at least a day (the admin page shows since when: `deploy/preview`'s time); their reports,
   tagged Preview, come first.
4. `cloud-deploy.sh --promote`: refuses before 24 hours (unless `--now`), deploys that image to `cm0102-web`, checks
   the site, moves `deploy/engine` and `deploy/main`. What's new gets the update's item.

## Checks (step 2, test first)

- Server: with `CM_CHANNEL=preview`, `files.json`, an engine and a game file answer 403 to free, Squad Player and
  signed-out, 200 to a Club Legend and an admin; reports and beats carry `channel` and `game`; no scheduled job
  starts.
- Saves: a cloud save stamped with a newer release is not brought into the main site's user folder, is listed in Saved
  games as made on the preview, and a same-named save of the main site goes up beside it, not over it; once the
  releases match it comes down. Unstamped saves sync as before. (`cloud.test.js`, `cloud-check.mjs`.)
- Deploy: `--promote` before 24 hours stops; the promote deploys the image's digest of the preview (dry run compares).
- Early access: the preview's box and the "Try the preview" link get their line in `web/features.js` (`preview`) and
  an "it is there" check. Unlike other keys it never opens to everyone (it is the Club Legends' for good): the owner
  to confirm. All their texts in ten languages (skill `web-languages`).
- web/deploy/README.md gets a section "Preview" with the once-only steps and the three commands.
