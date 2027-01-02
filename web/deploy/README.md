# Putting the browser build on Fly.io

The server only hands out files; every player's browser runs the game. One small Fly machine serves many players,
and it stops when nobody is visiting.

## Step by step (Mac)

Do `web/README.md` steps 1 to 4 first: the tools, the code, the game files and the engine build
(`build-web/cm0102_recomp.wasm` must exist).

**1. Fly's command line (once).**

```bash
brew install flyctl
fly auth signup            # or: fly auth login
```

Fly may ask you to add a payment card before it lets you deploy.

**2. Stage the files (each release).** From your copy of the repo (for example `~/Documents/Projects/cm0102-web`),
straight from the game folder inside the app:

```bash
cd ~/Documents/Projects/cm0102-web
git pull
web/deploy/on-github.sh HEAD && node web/deploy/stage.mjs --game "/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game"
```

`--game` names the folder that holds `cm0102.exe` and `Data`; a copy of it works too (`--game ~/cm0102-game`).
When `build-web-asyncify` holds the Asyncify engine (`web/README.md`, "Other browsers"), the stage takes it too and
prints `with the Asyncify engine: Safari and iPad browsers can play`; without it only Chrome 137 and later can play
(`--asyncify <folder>` names another folder).

The stage checks every game file against `tools/clean_files/manifest.tsv` (size and SHA-256), copies the server, the
page, the engine, the season tables and the game files into `web/deploy/stage`, writes a brotli copy of each file
that compresses (the first time some minutes: below, "The packed copies"), and adds `Dockerfile` and `fly.toml`. It ends with:

```
749 files, … MB; a first visit downloads … MB (brotli)
new fly.toml: run fly launch once (web/deploy/README.md)
next: cd …/web/deploy/stage && fly deploy
```

The folder holds the game files, so git ignores it. The stage stops when a file here is not as in the commit (below, "Source
and licence"): then deploy nothing from the folder. `--try` stages all the same, to look at the image on this computer.

**3. Create the app (first time only).**

```bash
cd web/deploy/stage
fly launch --no-deploy --copy-config --name <your-app> --region fra
```

App names are unique across Fly: pick your own, for example `cm0102-mike`; the game will be at
`https://<your-app>.fly.dev`. `fra` is Frankfurt; `fly platform regions` lists the others. If it asks whether to
tweak the settings, answer no. A later stage keeps this `fly.toml`.

If `fly launch` objects, this does the same:

```bash
fly apps create <your-app>
sed -i '' 's/^app = .*/app = "<your-app>"/' fly.toml      # on Linux: sed -i 's/…/…/' fly.toml
```

**4. Deploy (each release).**

```bash
cd ~/Documents/Projects/cm0102-web/web/deploy/stage
fly deploy
fly open
```

`fly deploy` uploads the folder (a few hundred MB, so the first time takes some minutes) and builds the server on
Fly. `fly open` opens the address; use Chrome 137 or later.

**A later release** is steps 2 and 4:

```bash
cd ~/Documents/Projects/cm0102-web && git pull
# only if the engine's code changed (no emsdk_env.sh needed: the build folder remembers the compiler):
#   cmake --build build-web --target cm0102_recomp seasons_rules
#   cmake --build build-web-asyncify --target cm0102_recomp      (when you have that build: both engines must match)
web/deploy/on-github.sh HEAD && node web/deploy/stage.mjs --game "/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game" &&
  cd web/deploy/stage && fly deploy
```

`web/deploy/release.sh` does all of it, and stops after the pull when HEAD is the commit of the last successful
deploy (kept in `.git/cm0102-last-deploy`, written only after `fly deploy` succeeds). A commit made and pushed from
this checkout itself is deployed although the pull brings nothing, and a failed deploy is tried again at the next
run. `--force` deploys HEAD even when it is the one last deployed, and builds both engines from scratch (`--clean-first`, as long as a first build; without it a build redoes only what changed). The first run after this change has no record yet
and deploys once. `--no-build` skips the engine builds, `--game <folder>` names another game
folder, and what follows `--` goes to `fly deploy` (`web/deploy/release.sh --no-build -- --wg=false`).

Both engines go out with every deploy: the JSPI one (`build-web`) and the Asyncify one (`build-web-asyncify`, web/README.md,
"Other browsers"), which Safari and every iPad and iPhone browser before iPadOS and iOS 27 need. Without the second
engine `release.sh` and `stage.mjs` stop (a deploy without it locked those players out with "The engine needs JSPI";
a player's report of 29 November 2026). `--jspi-only`, on either, deploys without it on purpose. To see what a live site
serves: `curl -s https://cm0102.app/files.json` lists its `engines`, one of them `/engine/asyncify/`.


**The server's dependency** (`web/package-lock.json`: `@napi-rs/canvas`, the year card's link preview) is installed by
the stage itself, on the machine that stages (`npm ci` for linux x64, the image's platform, also on a Mac), into
`stage/deps/node_modules`. The Dockerfile only copies it, so the image build needs no network. The stage needs npm 9.6
or later (for `--os` and `--cpu`) and the npm registry, and installs again only when the lock changes. It runs `npm ci
--ignore-scripts`, so no package's script runs on the staging machine. `--no-deps` removes the dependencies of an
earlier stage (modules and stamp) and leaves the empty folder. npm skips an optional package whose integrity is bad
silently; the stage's check for the `canvas-linux-x64-gnu` build is what catches it.

**The Angular screens** (`web/app`; `web/README.md`, "Angular screens") are built by the stage too, on the machine that
stages: `stage.mjs` runs `web/build-app.mjs` first (`npm ci` in `web/app` when its lock changed, then the build), and the
scripts go into `stage/web/app/dist`, in the image's last layer. It needs Node.js 22.22.3 or later in 22, 24.15 or later in
24, or 26 and later, and stops with a message on another one. `node -v` tells which one a Mac has. Without the built screens
the stage stops. `cloud-deploy.sh` removes the packages after the stage (about 380 MB).

**A fix that cannot wait while that build is broken:** `cloud-deploy.sh --no-app` or `release.sh --no-app`. Nothing of Angular
is built; the screens the main site serves now go out again, as they are (`stage.mjs --live-app`). If it has none, or does not
answer three times, the deploy goes without them and says so in capitals: a player who opens such a screen then reads that it could not be
loaded. Not for a change of what the page gives the screens (`PAGE` in `web/app/src/page.ts`): the older screens would run in
a page they do not know. Repair the build and deploy again without the option.

## From a cloud session

A Claude Code cloud session deploys without the Mac: `web/deploy/cloud-deploy.sh` (`--dry-run` builds everything and
deploys nothing). It takes the game files and both engines from the live site (`files.json`), stages `origin/main`
with them, packed as the site sends them ("The packed copies"; the stage still checks every game file against `tools/clean_files/manifest.tsv`), builds the image with
Docker in the session and deploys it with `fly deploy --local-only --wg=false`, then checks `/healthz`, the page and
`files.json` (no file missing, two engines). The engines and the season tables go out as they are, with their
versions, so players do not load them again. It deploys page and server changes only. `web/deploy/engine-guard.sh`
compares main with the branch `deploy/engine`, the commit the live engines and season tables were built from, and
stops the deploy when a file changed that may feed them (anything outside `web/`, `site/`, `.claude/`, `docs/`,
`tools/research/` and the top-level `.md` files, and in them `docs/research/` and `web/*.cmake`): then build the
engines on the Mac and use `release.sh`, which moves `deploy/engine` to the commit it deployed after building.
A cloud deploy moves it too, as its engines are that commit's. `bash web/test/engine-guard-test.sh` tests the guard.

With `--build-engine` the cloud builds the engines too, instead of stopping at the guard: `web/deploy/cloud-engine.sh`
builds both engines and the season tables of `origin/main` in Docker with the Mac's tools (`web/deploy/emsdk/Dockerfile`:
Emscripten 7.0.0 as Homebrew's, capstone 5.0.7), in a folder at the Mac's path (`CM_BUILD_PATH`), because the engine
holds the path of some source files. The same commit then gives the same engine to the byte: on 5 December 2026 a cloud
build of 1b4057b2 matched both live engines, `.js` and `.wasm`. A season table whose bytes did not change keeps its
live version. The first build takes about 25 minutes (four cores); later ones reuse the build folders in
`$CM_CLOUD_WORK/engine` and compile only what changed. When the Mac's Emscripten or capstone changes, change the
Dockerfile with it.

Once, in the environment's settings (the cloud environment menu, Edit, Network secrets), the token of
`fly tokens create deploy -a cm0102-web` for three hosts: `api.fly.io` and `api.machines.dev` (a token, sent as
Bearer), and `registry.fly.io` (username and password: `x` and the same token). Fly's remote builder talks gRPC, which
the session's proxy does not carry ("connecting to Depot builder: ... certificate signed by unknown authority"): that
is why the image is built in the session. The first run downloads about 570 MB and takes some minutes; the push sends
only the layers that changed.

The orchestrator session deploys `main` this way after each reviewed merge (CLAUDE.md).

## Going back

The version on the main site is bad and the one before it must return. Two commands, in a checkout of main:

```bash
web/deploy/cloud-deploy.sh --back --dry-run     # to what, whether its image is there, what runs now; changes nothing
web/deploy/cloud-deploy.sh --back               # does it: that image, the site check, deploy/main and deploy/engine back
```

- **The server's settings go back too** (`server-settings.txt`, below): it prints the values of that version. A secret of the same name set by hand stays and wins; it says so.
  When the image runs already but with other values, it is deployed again with them.
- Nothing is built, so it does not meet the engine guard, which refuses `--from <an older commit>` once a newer engine is live.
- **What it goes back to:** each main deploy (`--promote` too) first notes on the branch `deploy/back` what the site runs: the image's digest, `deploy/main`
  and `deploy/engine` (`way-back.sh`). It goes back also when the deploy ended badly and moved no branch.
- **Further back:** `--back <commit>`, one that the main site ran and that has a note. An unknown one lists those there are.
- **It refuses** when nothing was noted, or when the Mac deployed since (`release.sh` makes no note): name the commit then. A deploy that could not
  note says NO WAY BACK WAS NOTED and goes on.
- **It runs on the owner's word:** it changes the main site, and moves deploy/main and deploy/engine backwards (a forced push of these two). They must go back
  with the image: with deploy/engine still on the newer commit, a later small fix of main would go live on the old engine, and the guard would not see it.
- When the site check or the push fails, it says that the two branches are not moved: run it again before any other deploy. It then deploys nothing twice, only
  checks the site and moves them. Run once more it has nothing to do: it never goes forward to the bad version.
- After a deploy whose site check failed, the next one is noted with the way back of before both.
- What players stored under the newer version: `docs/live-readiness.md`, part 4, for the version of the end of December 2026.
- **Before it, a step of its own when that version does not know testers** ("Testers and going back", below).
- Test: `bash web/test/way-back-test.sh`.

### Testers and going back

Every version up to `9e845b71` (live until 30 December 2026), and any other without `/api/admin/tester` in `web/server.mjs`, does not read the tester's role (web/README.md, "Testers"). A tester is at their own level there. If that is Free or Supporter,
that version takes their cloud files for those of ended Cloud Saves (its hourly job, from 29 December 2026; its first look is about a minute after its start):

| What the tester has in the cloud | What happens on the older version |
|---|---|
| A save, a data set, a tactic or a picture | The goodbye email about an hour later. The files go two weeks after that email, never sooner, and stay 30 more days in the backups. When a version that knows testers runs again before that, its first look clears the note and the files stay |
| **Only the year ledger**, or it and the careers of the diary | **The ledger is deleted about an hour later, with no email and no backup** (review C388). A browser that has it sends it again; what only the account had is gone. The careers stay |

The gift Club Legend prevents both, for every version reads it. So:

1. **When you make somebody a tester**, while the version to go back to does not know testers: on the same person's line in the list of Admin, People press **Give Club Legend** too. Then a way back in an emergency needs nothing.
   No such button on the line: they are a Club Legend by a paid membership or a gift already, which is enough while it lasts.
2. **Before `--back`, if you are not sure that it was done:** Admin, People, the filter **Testers** lists them all. On each line with **Give Club Legend**, press it. No line has it: go on.
3. **When the site is down and Admin does not open:** go back first. Within the first hour, on the older version's Admin, People, search each tester by email and press **Give Club Legend**. That page
   does not know testers, so the names must come from who gave the role.
4. **Who can press it:** an admin signed in on the admin page. A cloud session cannot by itself: its support token reads neither People nor gives a level, and an action of the Admin MCP waits for a person's approval.
   So for a way back without the owner, step 1 must have been done.
5. **When the way back is a version that knows testers:** the gift is not needed any more. **Take back** on the line takes only the gift; the role stays.

**The monthly draw** on the older version does not leave testers out, though its rules page there does not say so either: one who joined can win if it runs on the 1st of a month.

The same holds while only the preview knows testers, for both sites share the store: make testers after the main site has this version.


## Preview

A Bosman Edition update goes to Club Legends first, on the preview, for at least a day, then to everyone (skill
`bosman-update`, step 7; design: `docs/web-port/2026-12-07-club-legends-preview.md`). The preview is a second Fly app,
`cm0102-web-preview` at `https://preview.cm0102.app`, with the same image as the main site would get and
`CM_CHANNEL=preview`. It shares the bucket with the main app: accounts, levels, cloud saves, the library, reports.

**Three uses, one site** (preview.mjs `audience`, decided at the preview's start and then each minute):
- **A Bosman update** (the preview runs a newer release than the main site, from `preview/main.json`, which the main
  site writes at its start): for Club Legends and admins. The main site offers it to Club Legends. 24 hours before the
  promote.
- **The owner's beta** (the preview runs the main site's own release: a change of the page, the server or the fork's
  engine): for admins only. A Club Legend gets the box "This is a test version of the site, for admins only", and the
  main site offers no link. It is promoted when the owner says go, with no wait. Its saves are the main site's: the
  same release, so nothing is held, nothing set aside as "(main site)", and a withdraw is refused (C29). The release
  stamp tells Bosman releases apart, not two builds of one: a beta whose engine changes the save (the fork's own
  parts) shares its saves with the main site, so test such a change on a copy of a save.
- **Every signed-in player** (`cloud-deploy.sh --preview --players`), on the main site's own release: a beta that anyone
  with the address may try. Only by that flag; a deploy without it, or with `--admins`, is for admins again, from the
  moment the new server answers (a game already running goes on until its page loads again; a start with no connection,
  or while the server is slow, runs the browser's kept copy). The rules are the main site's: levels, early access, limits.
  The owner (23 December 2026), told that the preview and the main site share cloud saves: "Same restrictions as in main site, just not admin only".
  **What it means:** players share their cloud saves between two builds of one release, which review d refuses for
  `--legends`; a fault in the beta's engine can reach a save the main site then loads. The page
  tells each player before the first game to play a test career. So a change of the engine or of the save goes there only
  after `same-save-check`; the deploy prints a reminder when `src` differs from the main site's
  (`same-save-reminder.sh`; it stops nothing). Refused for a newer release (`preview-audience.sh`, and the server): a Bosman update goes to
  Club Legends first. **Before the test ends**, tell its players: a player without Cloud Saves has the saves made there
  only in their browser, under the preview's address (the note before the game says so; review C326). Back on
  `--admins` the box still gives them (Download all); `--stop-preview` sends everyone to the main site, and then nobody
  can get at them: leave it on `--admins` for a while first. The main site does not link to it, and no search engine lists it (`X-Robots-Tag: noindex`).
- Not knowing the main site's release (`preview/main.json` not written yet): admins only, the safe side.
- `cloud-deploy.sh --preview --admins` keeps a Bosman update to admins (the secret `CM_PREVIEW_FOR`; a deploy without
  a flag clears it). `--legends` is only for a newer release: on the main site's own release it is refused, by the
  deploy (`web/deploy/preview-audience.sh`, before any build) and by the preview's server, so no Club Legend shares
  saves with another build of that release (review d). Prove such a change keeps the same game (skill
  `same-save-check`) and ship it to everyone instead.
- The main site offers the preview from its own release: newer, and not deployed `--admins` (review C42: not from the
  `for` the preview wrote at its start, which may have been before `preview/main.json` was there).

Which changes go to the beta first (CLAUDE.md): those players will notice (new screens, the engine, saves and sync).
Small fixes and server-only changes go straight to main, as before. The orchestrator decides, and asks the owner when
unsure.

- **Who plays there.** Its server gives the game (`files.json`, `/engine/`, `/game/`) to a signed-in Club Legend or
  admin only (or to every signed-in player, `--players`); everyone else sees a box with Sign in and Back to the main site (`preview.js`). The page, the sign-in
  and the account answer everyone. On the main site, while a preview of a newer release runs, Settings, Account shows a
  Club Legend **Open the preview** with the Early access badge, and everyone else the locked line (features.js
  `preview`: the Club Legends' for good, it never opens to everyone; the admin page's Early access tab lists it under
  "Club Legends for good").
- **Saves.** The browser keeps the preview's data apart from the main site's (another address), so the new engine
  never touches the main site's local saves; a Club Legend's cloud saves come down at the first sign-in there. Each
  cloud save keeps the release that made it (metadata `game`, from `build-web/game.txt`, which the stage writes from
  `docs/web-port/bosman-base.txt`). The main site never brings a save of a newer release into its user folder and never
  sends over it (the server answers 409 `newer`): Saved games says "{name} was made on the preview (…)". A save of the
  same name played on the main site is renamed "<name> (main site).sav" before the game starts and goes up under that
  name, so both games stay. After the promote both sites run that release and the saves come down as any other. The
  server also refuses the sync's download of such a save (409 `newer`: the preview may send it after the list the sync
  planned from); Saved games has a **Download** beside each, the player's own copy as a `.sav` file (`?file=1`).
- **Reports** of the preview carry `channel: 'preview'` and `game`; the admin page's Errors tab marks them Preview.
- **No scheduled work there** (an account's deletion is whole there all the same, the draw's and Christmas's files too: `web/README.md`, Accounts). With `CM_CHANNEL=preview` the server runs no draw, no end-of-Cloud-Saves emails and no
  move, so nothing is sent twice. The preview writes `preview/state.json` in the bucket at each start (its address,
  release and since when); the main site reads it.

**The three commands** (from a cloud session, as the orchestrator deploys today):

1. A Bosman update (or a change for the owner's beta) is reviewed and merged into main. For a Bosman update the main
   app's deploy stops from then at `web/deploy/bosman-guard.sh` ("a Bosman Edition update: Club Legends play it on the
   preview first"); for a beta the orchestrator deploys the preview instead of the main site.
2. `web/deploy/cloud-deploy.sh --preview --build-engine` (`--legends` / `--admins` / `--players` to choose who it is for): builds
   the engines of `origin/main` and stages. `web/deploy/preview-image.sh deploy` builds the image here under a tag of
   its own build, `registry.fly.io/cm0102-web-preview:preview-<commit>-<UTC time>`, pushes it and deploys the preview's
   app with `--image`. The script then checks the preview (`/healthz`, the page, `files.json` 403 to a signed-out
   visitor) and moves the branch `deploy/preview`. Nothing goes to the main app's registry yet. Not `fly deploy
   --local-only --image-label`: that pushes but leaves no local image under the label, and the first real preview
   deploy (7 December 2026) stopped at `docker tag` with "No such image" (`bash web/test/preview-image-test.sh`).
3. `web/deploy/cloud-deploy.sh --promote`, at least a day later for a Bosman update, or when the owner says go for a
   beta: reads the preview's latest release (`fly releases`), refuses unless it is that image and, for a Bosman update,
   has run 24 hours (`web/deploy/promote-wait.sh`; `--now`: the owner's call; a beta waits for nothing), and unless the
   preview's commit
   holds what the main site runs (`deploy/main`; `web/deploy/promote-guard.sh`: a `--from` fix made meanwhile would
   otherwise be taken away, so merge it, deploy the preview again and promote after), deploys the very image to the main
   app by digest, no rebuild (review C49). `preview-image.sh running` reads the digest the preview's machines run
   (`fly image show`; one digest, of a build of deploy/preview's commit). Its release in `fly releases` gives since
   when it runs. `preview-image.sh copy` pulls that digest from the preview's registry, pushes it under the main app,
   and checks that the main app's registry holds that very digest. Then `fly deploy --image
   registry.fly.io/cm0102-web@sha256:…`. A tag is never trusted: a redeploy of the same commit whose `fly deploy`
   failed would have moved it to a build nobody played. It then checks the main site and moves `deploy/engine` and `deploy/main` to the
   preview's commit. Then What's new gets the update's item. A tab still open on the old engine is not synced from
   then on: the server answers its sync 409 `reload`, and the page asks the player to reload (`web/README.md`, "The
   preview of an update"); its saves stay in that browser and go up after the reload. A page from before the release header
   (no `x-cm-game`) counts as `PAGES_BEFORE_RELEASE_HEADER` (`cloud.mjs`), 0.8.1: the header came with a deploy made
   while 0.8.1 was live, before any promote (7 December 2026), so every page without it loaded 0.8.1. It never changes.

**Withdrawing a preview** (the update is not going to everyone): `web/deploy/cloud-deploy.sh --stop-preview` sets
`CM_PREVIEW_STOPPED=1` on the preview's app. Its server restarts, marks its release withdrawn in the bucket
(`preview/withdrawn.json`, and `preview/state.json` withdrawn) and sends every visitor to the main site; the script
waits for that and deletes `deploy/preview`, so nothing can promote it. The main site stops offering the preview at
once (within a minute), and the saves made there stay held in the cloud: Saved games says the preview has ended and
offers each as a Download. Give the next build of the update a new number: a withdrawn number is not offered again,
and a site that runs that very number takes its saves as its own (its log says so). The next `--preview` deploy
clears `CM_PREVIEW_STOPPED`. A promoted preview is not withdrawn: the script stops when the main site's `files.json`
`game` is that release already, and the preview's server refuses too (the main site writes its release to
`preview/main.json` at each start), so the main site's own saves are never held once it moves on (review C29). To stop a promoted preview's machine,
`fly scale count 0 -a cm0102-web-preview`.

While a preview runs, a fix for the main site goes on a branch from `deploy/main` (the commit the main site runs; from
`deploy/engine` before the first deploy that sets it), reviewed as usual, and `cloud-deploy.sh --from <that commit>`.
`--dry-run` works with each. `bash web/test/bosman-guard-test.sh` and `bash web/test/promote-guard-test.sh` test the
guards (the second also the wait).

**Once, by the owner** (in a terminal of your own: no secret passes through a session or the chat):

1. The app: `fly apps create cm0102-web-preview` (the same organisation as `cm0102-web`).
2. Its secrets. The bucket's keys are on the main app (`fly storage create` set them): read them in the Tigris
   console (`fly storage dashboard` in `web/deploy/stage`, as for the CORS rule above; the bucket, Access keys; make a new key for the preview if you
   prefer) and set them on the preview with the rest:
   ```bash
   fly secrets set -a cm0102-web-preview CM_CHANNEL=preview CM_PUBLIC_URL=https://preview.cm0102.app \
     AWS_ACCESS_KEY_ID=<key id> AWS_SECRET_ACCESS_KEY=<secret> AWS_REGION=auto BUCKET_NAME=<the main app's bucket> \
     AWS_ENDPOINT_URL_S3=https://t3.storage.dev CM_S3_PATH_STYLE=1 \
     GOOGLE_CLIENT_ID=<the main app's> GOOGLE_CLIENT_SECRET=<the main app's> CM_SESSION_SECRET="$(openssl rand -base64 48)" \
     CM_LEVELS="Supporter,Squad Player,Club Legend" CM_ADMIN_EMAILS=<your email> CM_CLOUD_USERS=<as on the main app> \
     CM_COFFEE_URL=<as on the main app> CM_SELLER="<as on the main app>" CM_CONTACT=<as on the main app>
   ```
   `CM_CHANNEL=preview` is what makes it the preview; without it the app would run the draw and the emails a second
   time. Leave out the webhook secret (`BMC_WEBHOOK_SECRET`): Buy Me a Coffee calls the main app, and the preview reads the
   memberships it kept (keep `CM_LEVELS` the same on both). `CM_REPORT_WEBHOOK` as on
   the main app gives the notices of the preview's reports, and of a fixed error that came back, there too.
3. The bucket's CORS rule for both addresses, on **both** apps (each sets the rule at its start, and one address alone
   would shut the other out):
   ```bash
   fly secrets set -a cm0102-web CM_CORS_ORIGINS=https://cm0102.app,https://cm0102-web.fly.dev,https://preview.cm0102.app
   fly secrets set -a cm0102-web-preview CM_CORS_ORIGINS=https://cm0102.app,https://cm0102-web.fly.dev,https://preview.cm0102.app
   ```
   If the rule was set by hand in the Tigris console (`CM_DIRECT=on`, Straight to Tigris above), add
   `https://preview.cm0102.app` to its Allowed origins there, and set `CM_DIRECT=on` on the preview too.
   The year card's links (web/README.md, "Christmas 2026": `/y/2026?d=…&k=…`) are signed with `CM_YEARCARD_SECRET`,
   the **same** value on both apps, so a card shared from the preview shows on the main site (`CM_SESSION_SECRET`
   differs between them and must stay so; it is only the fallback while `CM_YEARCARD_SECRET` is unset). Once:
   ```bash
   S="$(openssl rand -base64 48)"
   fly secrets set -a cm0102-web CM_YEARCARD_SECRET="$S"
   fly secrets set -a cm0102-web-preview CM_YEARCARD_SECRET="$S"
   ```
   Changing it later makes the links shared before show the plain card.
4. Google: in the Google Cloud console, the OAuth client of the main app, Authorized redirect URIs: add
   `https://preview.cm0102.app/auth/google/callback`.
5. The address: `fly certs add preview.cm0102.app -a cm0102-web-preview`, then at the domain's DNS the record it
   names (a CNAME `preview` to `cm0102-web-preview.fly.dev`, or the A and AAAA it prints); `fly certs show
   preview.cm0102.app -a cm0102-web-preview` says when the certificate is issued.
6. A Fly token that reaches both apps, for the cloud session that deploys: `fly tokens create org` (or a deploy token
   of each app, if you prefer to keep them apart: then tell me, the proxy sends one token per host). Put it in the
   cloud environment's settings (the environment menu, Edit, Network secrets) in place of today's token, for the same
   three hosts as before: `api.fly.io` and `api.machines.dev` (Bearer), `registry.fly.io` (username `x`, password the
   token). Never in the chat.
7. The first preview deploy (step 2 above) makes the machine. Then `fly scale count 1 -a cm0102-web-preview` if Fly
   made two, and `fly logs -a cm0102-web-preview` (in your own terminal, signed in with `fly auth login`) should say
   `the preview: <release>, …` and `preview: https://preview.cm0102.app runs <release> for … since …`.

**Logs and the token.** The cloud session's org token reads and deploys both apps (`fly status`, `fly releases`,
`fly deploy`, the registry), but not their logs: `fly logs` answers `401 Unauthorized` for both apps. Seen on 7
December 2026 with flyctl v0.5.27: `GET https://api.fly.io/api/v1/apps/<app>/logs` gives 401 while `fly status` and
`fly releases` work with the same token. Fly's help names no token kind for logs (`fly tokens create`: deploy,
machine-exec, org, readonly, ssh, wireguard). So the logs are read by the owner, in a terminal signed in with
`fly auth login`, or on the app's Monitoring page in the Fly dashboard. A session reports what the site answers
instead (`/healthz`, `files.json`). `fly tokens create readonly` may read them; it is untested, and it would be a second
token, which the proxy cannot send beside the first for the same host.

Cost: one shared-cpu-1x 512 MB machine that stops when nobody visits (a few Club Legends a day: well under US$1 a
month), the certificate of one more name, and the image stored once more (about 700 MB).

### Answers with the support token

The owner's commands, in a terminal of your own, each line on its own. They let a developer's session answer reports from the preview, which has
the main site's reports too (`web/README.md`, "Answers with the support token"). First the preview must run a version that has this. Each `fly
secrets` command starts the preview again (a minute); no player's game is ended by it, except on the preview.

**Step 1: answers in Help only.** No email can go. The token is made here and never shown; the third line puts it on the clipboard (on a Mac), for the
secure form where the session asks for it (host `preview.cm0102.app`, Bearer), or the cloud environment's settings, Network secrets. Never in the chat.

```bash
T="$(openssl rand -hex 32)"
fly secrets set -a cm0102-web-preview CM_SUPPORT_TOKEN="$T" CM_SUPPORT_ANSWERS=1
printf %s "$T" | pbcopy
```

When it is saved there:

```bash
pbcopy < /dev/null
unset T
```

**Step 2: emails too.** Only when the main site's privacy page has the paragraph "When you send a report from your account, or the game sends one
after an error, the developer may send the answer to your email too …" (Emails from the site). The first line takes the main app's mail key to the
preview without showing it; the second sends a sample to you, from support@cm0102.app; the third turns the emails on.
With the key the preview sends answers to reports and nothing else. The link that stops these emails goes to preview.cm0102.app and works for every player, also while the
preview is stopped (`--stop-preview`), but not when its app is gone.

```bash
fly secrets set -a cm0102-web-preview RESEND_API_KEY="$(fly ssh console -a cm0102-web -C 'printenv RESEND_API_KEY' | grep -o 're_[A-Za-z0-9_]*')"
fly ssh console -a cm0102-web-preview -C "node web/mailtest.mjs you@example.com en answer"
fly secrets set -a cm0102-web-preview CM_SUPPORT_ANSWERS=email
```

**Edit or take back such an answer in the preview's Admin** (https://preview.cm0102.app/admin, Error reports), not in the main site's until that runs
this version too: the main site's Admin does not write down that you took an answer of your own back, so the session could answer that report again.

**Off.** The first line stops only the emails, the second the answers too; the third takes the token away (it also reads the reports). What was answered stays, and is
taken back one by one in the preview's Admin.

```bash
fly secrets set -a cm0102-web-preview CM_SUPPORT_ANSWERS=1
fly secrets unset -a cm0102-web-preview CM_SUPPORT_ANSWERS
fly secrets unset -a cm0102-web-preview CM_SUPPORT_TOKEN
```

## Accounts and cloud saves (optional)

Sign in with Google and cloud saves (`web/README.md`, "Cloud saves") are off until their settings are on the app. Once:

```bash
cd ~/Documents/Projects/cm0102-web/web/deploy/stage
fly storage create                     # a private Tigris bucket; sets AWS_* and BUCKET_NAME on the app
fly secrets set GOOGLE_CLIENT_ID=<client id> GOOGLE_CLIENT_SECRET=<client secret> \
  CM_SESSION_SECRET="$(openssl rand -base64 48)" CM_PUBLIC_URL=https://<your-app>.fly.dev \
  CM_CLOUD_USERS=<your email> AWS_ENDPOINT_URL_S3=https://t3.storage.dev CM_S3_PATH_STYLE=1
```

The last two point the server at Tigris's canonical address with the bucket in the path, the one that lets players'
browsers send and get their saves directly (Straight to Tigris, below): `fly storage create` sets
`fly.storage.tigris.dev`, which answered the browser's preflight without `Access-Control-Allow-Origin` on the live
site (17 November 2026). The server finds a working address by itself either way; with these two it passes at once.

With a key of your own Tigris account instead of `fly storage create`, add `AWS_ACCESS_KEY_ID=<key id> AWS_SECRET_ACCESS_KEY=<secret> AWS_REGION=auto BUCKET_NAME=<bucket>` to the
`fly secrets set` line. The Google client and its redirect URI come first: `web/README.md`, "Set it up", step 1.

To sell Cloud Saves as a Buy Me a Coffee membership (`web/README.md`, "Payments"), make the webhook in Buy Me a Coffee
(Integrations, Webhooks: `https://<your-app>.fly.dev/api/coffee/webhook`, the four `membership.*` events), then add its
signing secret, the levels (lowest first), the monthly price of the Squad Player level, and the seller's name and contact,
which the terms, refunds, privacy and pricing pages show:

```bash
fly secrets set BMC_WEBHOOK_SECRET=<signing secret> CM_LEVELS="Supporter,Squad Player,Club Legend" CM_PRICE='$5 a month' \
  CM_COFFEE_URL=https://buymeacoffee.com/<your name> CM_SELLER="<your name>" CM_CONTACT=<your email>
```

The price in single quotes: in double quotes the shell takes `$5` for a variable and leaves " a month". Players see
`CM_PRICE` as it is (the start box, Account, the tour, the pricing page); keep it the monthly price of the Squad Player
level on Buy Me a Coffee, which the pricing page says it is. No page names the price of another level.

`fly logs` shows `sold as a Buy Me a Coffee membership (levels …)`. The membership page is `CM_COFFEE_URL` +
`/membership`; `BMC_MEMBERSHIP_URL` sets another. Send test event in Buy Me a Coffee: the log says the signature holds.

The admin page's **Members** tab lists every membership the webhook told the server of (email, level, whether it
gives Membership, whether that email has signed in here) and the last notification with what came of it. A supporter
missing there sent no membership event: a one-off coffee is not a membership, or the webhook is not set up. One listed
but "not seen" has Membership waiting until they sign in with Google using that same email.

The levels: `CM_LEVELS` lists the Buy Me a Coffee level names lowest first (Supporter, Squad Player, Club Legend by
default); it replaces `BMC_CLOUD_LEVELS`, which still works alone (`fly logs` says so; `fly secrets unset
BMC_CLOUD_LEVELS` once `CM_LEVELS` is set). Club Legends get new features early, and a season of our own when the library form gives it a day: the admin page's
**Early access** tab, where the owner releases each feature to them and then to everyone, and the library form's day
(`web/README.md`, "Levels and early access"). A new feature is hidden from every player until it is released there.

Paddle, the first way to pay, was removed on 7 December 2026 (no one had a subscription through it). Its settings
are unused; once: `fly secrets unset PADDLE_ENV PADDLE_CLIENT_TOKEN PADDLE_PRICE_ID PADDLE_WEBHOOK_SECRET PADDLE_API_KEY`
(names that are not set are skipped with a warning).

`fly secrets set` restarts the app with them. `fly logs` then shows `accounts and cloud saves: on`; if a setting is
missing it names it. The secrets stay on the app: a later `fly deploy` keeps them.

## The database library

Databases for players to get, each for a season (`web/README.md`, "Database library"): on the admin page, the
**Database library** section takes a zip of a data set (the 20 database files, as Saved games, Data sets, Download
gives it), its name, the season a new game with it starts in, and a note (who made it, what it holds). Players then find
it in Saved games, Data sets, **Get a database**, free and with no account. It is on whenever the bucket is set
(`fly logs`: `database library: on`); the files live in the bucket under `library/`. Offer only databases you may
share: the makers of community updates usually say how theirs may be passed on.

## Statistics and the admin page

The statistics are on by default and kept in the bucket (`web/README.md`, "Statistics and the admin panel"). The admin
page is at `https://<your-app>.fly.dev/admin`; name who may open it:

```bash
fly secrets set CM_ADMIN_EMAILS=<your email> CM_ADMIN_TOKEN="$(openssl rand -hex 24)"
```

Sign in with that Google account on the game's page: its Account dialog then has an Admin panel button, which
opens `/admin` in a new tab. The token is for scripts:
`curl -H "Authorization: Bearer <token>" https://<your-app>.fly.dev/api/admin/stats`. `fly logs` shows
`statistics: on (opt-in: the page asks first), kept in the bucket`: each player is asked once, and only those who allow
them are counted (the admin page shows the share who said yes). `CM_STATS=optout` counts everyone until they turn them
off in Settings, Options, with no question (EU consent rules want the question); `CM_STATS=off` turns them off.

**A notice when a player sends a report.** Set a webhook and each report a player sends (Send to the developer) gives
you a short message: the game's error, the browser, whether there is a note, the save's name and size, and a link to
the admin page. The note, the log and the save stay on the server. It waits up to 90 seconds for the save, so one
report is one message; at most 30 a day, then one that says more came. A fixed error that comes back in a version with
the fix gives one too (once for an error and a version).

```bash
fly secrets set CM_REPORT_WEBHOOK=<the webhook's URL>
```

A Discord channel: Edit Channel, Integrations, Webhooks, New Webhook, Copy Webhook URL. Slack: an incoming webhook
of a Slack app. Telegram: a bot of @BotFather and your chat's id, as
`https://api.telegram.org/bot<token>/sendMessage?chat_id=<id>`. `fly logs` shows `report notices: on`; a webhook that
fails is logged (`stats: report notice not sent: …`), and the report itself is kept all the same. The link goes to
`https://<your-app>.fly.dev/admin`; with your own domain, set `CM_SITE_URL=https://<your domain>`.

## Buy me a coffee

A Buy me a coffee button shows in the bar (next to Help) and a line in Help when the server knows your page:

```bash
fly secrets set CM_COFFEE_URL=https://buymeacoffee.com/<your name>
```

Only an `https` address is taken; without it nothing shows. The button opens the page in a new tab, and it hides in
full screen so it never covers the game.

## The video guides

The game page's footer gets a "Video guides" link and Help a line with a link to them when the server knows
the YouTube channel:

```bash
fly secrets set CM_YOUTUBE_URL=https://www.youtube.com/@CM0102inBrowser
```

Only an `https` address of youtube.com or youtu.be is taken; without it nothing shows.

## Straight to Tigris

Saves and data sets go from the browser to Tigris and back without passing the machine (`web/README.md`, "Straight to
the store"), once the bucket lets the site's page in (its CORS rules). The server sets them at the start when its key
may; the key that `fly storage create` makes may not, and `fly logs` then says `the store's CORS rules were not set
(S3 403 AccessDenied …)`. Saves still work then, through the server. Set the rules by hand, once:

1. `fly storage dashboard` (in `web/deploy/stage`) opens the bucket in the Tigris console.
2. The bucket's Settings, CORS: a rule with
   - Allowed origins: `https://<your-app>.fly.dev` (and your own domain, when you have one)
   - Allowed methods: `GET`, `PUT`, `HEAD`
   - Allowed headers: `*` (the page sends `If-Match` with a download and the metadata headers with an upload)
   - Expose headers: `ETag`
   - Max age: `3600`
3. `fly secrets set CM_DIRECT=on`: the server then goes direct without setting the rules itself. `fly logs` says
   `saves and data sets go straight between the browser and the store (CORS rules set in the store's console …)`.

If the rule is missing or wrong, a page finds out at its first save (its engine log says `did not answer this page
directly`) and goes through the server for that visit, so a mistake costs speed, not saves.

The server now finds out first, at each start: it makes a signed upload link as the pages get them, sends the
browser's preflight for it from the site's address, and puts a small file with it (then removes it). `fly logs` then
says one of:
- `saves and data sets go straight between the browser and the store (…; checked from https://…: a signed upload
  link and the browser's preflight work)`: all is well.
- `the bucket's CORS rules do not let https://… send (the preflight: HTTP …)`: the rule is missing, or names another
  address; fix it as above.
- `the store refused a signed upload link (HTTP 403: …)`: the rule is fine, but the store does not take the link's
  signature (other Fly users saw Tigris refuse links that sign content-type). Send me that line.
**Tigris's addresses.** One bucket answers at two hosts, `fly.storage.tigris.dev` (which `fly storage create` sets)
and `t3.storage.dev` (Tigris's canonical one, docs.fly.io/tigris), each with the bucket in the host name or in the
path. On the live site (17 November 2026) `fly.storage.tigris.dev` answered the browser's preflight with no
`Access-Control-Allow-Origin`, so no page could go direct. When the configured address fails the check, the server
now tries the others in turn (`t3.storage.dev`, then with the bucket in the path, then the other way at
`fly.storage.tigris.dev`) and signs the pages' links with the first that passes; it keeps the configured address for
its own work. `fly logs` then says `… go straight between the browser and the store (…; the links name
https://t3.storage.dev, in place of the configured address, which did not pass)`. To make that address the configured
one as well: `fly secrets set AWS_ENDPOINT_URL_S3=https://t3.storage.dev`.

The check now tries what a page does: the preflight of an upload with a save's headers, the upload, and the download
of that file with the site's `Origin`, which must come back with `Access-Control-Allow-Origin` too. When no address
passes, the log has each one's reason (`cloud: and at …: …`) and the rules as Tigris gives them back
(`the bucket holds: origins …; methods …`, or `no CORS rules`); the server checks again after 1, 5 and 30 minutes, in
case the rules take a while to reach every place of the store, and goes direct at the first that works
(`the check works … after the start`). Tigris's own CORS page speaks of public buckets only, and the bucket of `fly
storage create` is private: if every address fails, send me these lines.
In the last two cases the pages go through the server from the start. Saves a player sends with Send to the developer
then go through the server too: it writes each to a file on its disk (at most two of 400 MB at once) and streams it
to the store, so the machine's memory holds none of it.

## Online play's relay (cm0102-online)

The lobby and relay of online play in the browser (`web/online.mjs`; `docs/specs/2026-12-14-browser-online-play-spec.md`)
run as their own Fly app, `cm0102-online`, so that a deploy of the site never cuts a running game. One machine, always
on (`web/deploy/online/fly.toml`): the games live in its memory, and a host and its human managers must reach the same
machine. Never scale it past one. A restart (a deploy of this app, a change of its secrets, a crash) ends the running
games: each host's game registers again with its code and token, and its human managers join again with their manager
passwords. A deploy of the site (`cm0102-web`, the preview) ends none.

**Deploy it and change its secrets only through its guard**, `web/deploy/online/deploy.sh`: it asks the live relay how
many games are running and refuses while any is.

```bash
web/deploy/online/deploy.sh deploy                    # stage and fly deploy, if no game runs (options after deploy go to fly deploy)
web/deploy/online/deploy.sh --wait deploy             # asks again every minute until none runs (--timeout <minutes>, 120)
web/deploy/online/deploy.sh --force deploy            # now, ending the running games (it says how many)
web/deploy/online/deploy.sh --wait secrets set NAME=value   # fly secrets set -a cm0102-online restarts the machine too
```

The count comes from the site, `GET /api/admin/online-running` (the admin token: in a cloud session the proxy adds it
for `cm0102-web.fly.dev`; elsewhere `CM_ADMIN_TOKEN=… web/deploy/online/deploy.sh …`), which asks the relay's
`GET /v1/running` with a key made from `CM_ONLINE_SECRET` (`onlinepass.mjs` `runningToken`; never public, counts only:
`{"running","games","hosts","managers"}`). A game is running while at least one human manager (a friend on the PC game
too) is connected to it, its host connected or away; a host alone is not counted, as its page registers again after a
restart and nobody is cut off. A count that cannot be read stops the guard (`--force` goes on). The secret itself is set
by the owner only, in his own terminal (skill `online-play`): `fly secrets set` of `CM_ONLINE_SECRET` through the guard
is still his.

Both apps hold the same secret, `CM_ONLINE_SECRET`: the site signs a member's host pass with it
(`web/onlinepass.mjs`, `POST /api/online/host-pass`), and the relay checks the pass when a game registers. Without it
the site gives no pass and the relay will not start. The owner approves the first deploy.

```bash
cd web
fly apps create cm0102-online
SECRET=$(openssl rand -base64 48)
fly secrets set -a cm0102-online CM_ONLINE_SECRET="$SECRET" CM_ONLINE_ORIGINS=https://cm0102.app
fly secrets set -a cm0102-web CM_ONLINE_SECRET="$SECRET"
node deploy/online/stage.mjs                         # the app and its node_modules into deploy/online/stage
(cd deploy/online/stage && fly deploy)
fly certs add online.cm0102.app -a cm0102-online      # then the DNS record fly certs shows
curl https://online.cm0102.app/v1/health              # {"ok":true,"api":1}
```

The stage (`web/deploy/online/stage.mjs`, gitignored) installs the app's one dependency, `ws`, on this computer against
`web/deploy/online/package-lock.json`, so the image build runs no `npm` and needs no network, as the site's stage does.
A later deploy: `web/deploy/online/deploy.sh deploy` (above; it runs the stage and `fly deploy`).

`CM_ONLINE_ORIGINS` lists the pages that may call it (comma-separated; add the preview's address for its tests). A
WebSocket with another page's `Origin` is refused; the PC game sends no `Origin` and is let in. Cost: about $2.19 a
month for the machine, and $0.02 a GB of traffic out (about 4.5 MB for each human manager in a game hour). The desktop
app for friends on the standard PC game (slice 6) uses the same API over the same address: no other port or address.
Joining from the PC game with no download (below) adds one TCP port on a dedicated IPv4.

### Joining from the PC game by address (features.js `online-pc-address`)

The relay app also takes the standard 3.9.68 game's own TCP connection on port 6667 (`web/onlinepc.mjs`): the friend
types the app's IPv4 address in Join Network Game. It needs a **dedicated IPv4** (a shared IPv4 carries HTTP only),
about $2 a month, and a host name with **only an A record** for the friend's invite page to arm the friend's IPv4
(review C129: a name with an AAAA record would arm an IPv6 address, which the game can never connect from). No UDP
port and no `fly-global-services`: the game's list question goes only to its own network's broadcast address, so a
list answer from the internet is never asked for (`web/onlinepc.mjs`, the research it cites). Until `CM_PC_ADDRESS`
and `CM_PC_ARM_URL` are set, the app opens no port 6667 and `GET /v1/pc` answers 404, so the page shows nothing of it.

The orchestrator, once, in this order (the IPv4 costs money: the owner's yes first):

```bash
fly ips allocate-v4 -a cm0102-online                 # dedicated IPv4, about $2 a month; answer yes
fly ips list -a cm0102-online                        # note the v4 address marked dedicated (not "shared"): <IPV4>
# DNS for cm0102.app: an A record pc.online.cm0102.app -> <IPV4>, and NO AAAA record for that name.
fly certs add pc.online.cm0102.app -a cm0102-online  # wait until fly certs show says it is issued
web/deploy/online/deploy.sh --wait secrets set CM_PC_ADDRESS=<IPV4> CM_PC_ARM_URL=https://pc.online.cm0102.app
web/deploy/online/deploy.sh --wait deploy           # fly.toml's [[services]] on 6667
```

Then check:

```bash
curl https://online.cm0102.app/v1/pc                 # {"address":"<IPV4>","arm":"https://pc.online.cm0102.app","armSeconds":600}
curl -4 https://pc.online.cm0102.app/v1/health       # {"ok":true,"api":1}
dig +short AAAA pc.online.cm0102.app                 # nothing
nc -vz <IPV4> 6667                                   # open; the app closes it at once (nothing armed)
```

The friend's join window: "Join from the PC game" arms the friend's IPv4 for `CM_ONLINE_PC_ARM_SECONDS` (whole seconds,
120 to 1800; unset or not a number: 600, ten minutes, the owner's choice of 19 December 2026). `/v1/pc` and the arming
answer it as `armSeconds`, and the invite card's timer and its "within {n} minutes" texts follow it, so changing it needs
no code deploy. Setting it restarts the relay's machine, which ends running games, so through the guard:

```bash
web/deploy/online/deploy.sh --wait secrets set CM_ONLINE_PC_ARM_SECONDS=300   # five minutes
curl https://online.cm0102.app/v1/pc                 # ..."armSeconds":300}
```

The first screen's deadline, `CM_ONLINE_PC_FIRST_SCREEN_SECONDS` (whole seconds, 5 to 120; unset or not a number: 15),
is observed only: past it the relay writes `online pc: first screen not sent within N ms, stage …` and the connection
goes on (web/README.md, "A stalled PC join"). Setting it restarts the relay's machine too: through the guard, as above.

`CM_PC_PROXY_PROTO=0` turns the PROXY line off (only for a test without Fly's proxy: on Fly every connection would
then seem to come from the proxy). `CM_PC_PORT` changes the inside port (default 6667; `fly.toml`'s `internal_port`
must match). To turn the feature off: `fly secrets unset -a cm0102-online CM_PC_ADDRESS CM_PC_ARM_URL` (the page then
shows Link only; an unset restarts the machine too, and the guard takes only `secrets set`: first check that the site's
`GET /api/admin/online-running` answers `"running":0`), and `fly ips release <IPV4> -a cm0102-online` to stop paying for the address.

Limits (in memory, nothing logged with an address): arming 10 tries and 5 failures (unknown code, a game that does not
take PC friends, a wrong password) per address in 10 minutes, one game armed per address at a time, for `CM_ONLINE_PC_ARM_SECONDS` (10 minutes by default),
used by the first connection; connections 3 at once and 10 a minute per address, 300 in all (`fly.toml` concurrency);
the PROXY line within 5 s; 5 minutes with no byte ends a connection; a packet length outside the original's 1 to
49,999 ends it.

## Size of the machine

One shared-CPU machine with 512 MB (`fly.toml`), which stops when nobody is visiting. The server streams the files
from disk, so more players do not take more memory; what does is a cloud upload, which the server holds while it
checks it (a save up to 64 MB compressed, a data set up to 48 MB zipped). Together the uploads in memory stay under
`CM_UPLOAD_BUDGET_MB` (default 160); one past it is turned away and goes at the next sync. `/healthz` answers Fly's
check, and the limits count requests (a first visit asks for several files at a time).

A stage folder from before keeps its own `fly.toml`; the stage then prints `your fly.toml has no health check`. Once:

```bash
cd web/deploy/stage
fly scale memory 512
```

and copy the `[http_service.concurrency]` and `[[http_service.checks]]` parts of `web/deploy/fly.toml` into
`web/deploy/stage/fly.toml` (keep its `app =` line), then `fly deploy`.

`fly launch` may have made two machines (`fly status` lists them). Both serve the same files, and the statistics
add up across them (each write adds what its machine counted). One is enough: `fly scale count 1` leaves one.

## No rollback past one tab at a time

Since one tab at a time (November 2026) the saves' vault in each browser is IndexedDB version 2 (`web/vault.js`,
`VAULT_VERSION`). A page of an earlier commit opens version 1, which the browser then refuses: that page turns the
vault off and lists none of the player's saves. So do not deploy a commit from before it again; fix forward instead.


## The hop (the app's fly.dev address)

A site with a domain of its own (`CM_PUBLIC_URL`) keeps its `https://<your-app>.fly.dev` address working: the page
uses it for the hop (`web/README.md`, "The engine's memory refused after reloads"): `/hop` there redirects straight
back to `CM_PUBLIC_URL`, which gives an iPhone's page a fresh process when the engine's memory is refused. Nothing to
set: the server names that address in `files.json` from `FLY_APP_NAME`. `CM_HOP_URL=https://<another address>/hop`
names another one (it must be another site for a browser, and reach this server); `CM_HOP_URL=off` turns the hop off.

## If something goes wrong

| What you see | What to do |
|---|---|
| `stage: … does not exist` or `… has no cm0102.exe` | `--game` names the wrong folder; the message names the right one when it is below it |
| `stage: 745 files are missing or of another size` | The same: `--game` is not the folder that holds `cm0102.exe` |
| `stage: 15 files are missing or of another size, first: cm0102_GDI.exe` (`cloud-deploy.sh`) | The commit has no `web/gamefiles.js` (it is from before the smaller first download) and wants the files that the live site no longer lists: merge main into it. `--back` and `--promote` are images and need nothing |
| `stage: … are not the clean files` | The folder holds other versions of the files; use the game folder of the Bosman Edition app |
| `stage: the engine is not built` | `web/README.md` step 4 |
| The upload of `fly deploy` keeps failing | `fly deploy --local-only` builds on your Mac instead (needs Docker Desktop) |
| `failed to push registry.fly.io/…` with `_api.internal:5000 … connection refused` | Fly's internal registry did not answer; the image itself built. Try, one at a time: `fly deploy --wg=false` (the push goes over HTTPS instead of Fly's private network), `fly deploy --depot=false` (the other builder), `fly deploy --local-only` (builds on your Mac, needs Docker Desktop). If none works, it is on Fly's side: status.flyio.net and community.fly.io |
| The site does not answer | `fly logs`: a good start prints `game files: 749 (457 MB)` and `open http://0.0.0.0:8080` |
| The machine runs out of memory | `fly scale memory 1024`, or a lower `CM_UPLOAD_BUDGET_MB` (Size of the machine) |
| `fly logs` says `the store's CORS rules were not set (… AccessDenied …)` | Saves still work, through the server. The key of `fly storage create` may not change the bucket's settings: set the rules once in the Tigris console (Straight to Tigris, below) |
| The engine log shows `cloud saves: … up: HTTP 502` | The server, or the store behind it, failed that upload; the page tries it again after 3 and 10 s, then each minute. `fly logs` says which: `cloud: PUT /api/saves/…: <the store's error>`, or `Out of memory` and a restart (the machine is too small: `fly scale memory 512`) |
| `accounts and cloud saves: off, missing …` | Set the named secrets (Accounts and cloud saves) |
| Google says `redirect_uri_mismatch` | The client's Authorized redirect URI must be exactly `https://<your-app>.fly.dev/auth/google/callback` |
| Only some Google accounts can sign in | The Google app is still "Testing": Audience, Publish app |
| Joined, but Cloud Saves stay off | the admin page's Members tab: the last notification says what came of it. `refused` means `BMC_WEBHOOK_SECRET` is not the webhook's signing secret; `not in CM_LEVELS` means `CM_LEVELS` lacks that level's name (it counts as Supporter); a Supporter has no Membership by design; a membership listed but "not seen": they joined with another email than their Google account's (Give Squad Player or Club Legend on the admin page) |

The first visit after a quiet time wakes the machine, which takes a few seconds.

## IndexNow

After a live deploy (and after `--promote`), `cloud-deploy.sh` runs `web/deploy/indexnow.mjs`, which POSTs the sitemap's URLs and the site's public key to `https://api.indexnow.org/indexnow`, so Bing and the other IndexNow engines recrawl without waiting. The key is public by design (the engines fetch `https://cm0102.app/<key>.txt`, served from `web/<key>.txt`); nothing about players goes out. A failure only prints a warning. `node web/deploy/indexnow.mjs --dry-run` prints the body and sends nothing. Not run for `--preview`.

Each URL in `web/sitemap.xml` has a `<lastmod>` (YYYY-MM-DD; Google reads it when it is accurate). Update the date of a page when its text changes (`git log -1 --format=%cs -- web/<page>.html` gives it); `test/seo.test.js` checks each date is real and not in the future.

## Source and licence

The site hands every visitor the compiled engine, so it links to its source code (GPL-3.0). `/source` (`web/source.html`)
names the commit that is served, with the copyright and the parts by others; `/licence` is the repository's `LICENSE`.

- `stage.mjs` writes the commit into the image (`web/commit.txt`, `commitOf`), so a promoted or an earlier image names its
  own. Files that differ from the commit (`sourceProblem`: a changed file, or a new one that git does not ignore)
  stop the stage and say which; `stage.mjs --source` only asks. `release.sh` asks before the engines and again after
  the stage; `cloud-deploy.sh` stages a fresh checkout. Both stop when the stage names another commit than the one they deploy.
- `release.sh --no-build` cannot tell which commit the engines in `build-web` came from: only when no engine file changed
  since they were built here.
- `on-github.sh` stops a deploy of a commit that no branch on GitHub holds; `deploy/main` and `deploy/preview` keep it there after.
- After a deploy `cloud-deploy.sh` looks that `/source` links to that commit and `/licence` answers (`check_source`).
- Another part by others in what a browser gets (a library, a font, another Emscripten or SDL): its row in `source.html` and
  its text in `third-party-licences.txt`.

## What a deploy uploads

Only what changed. The Docker image has one layer per part, from what never changes to what changes most: the game
files, the manifest, the engine, then the server and the page. The stage leaves a file that did not change exactly
as it was (with its time and its brotli copy), so Fly's builder reuses the layers whose files are the same:

| You changed | A deploy rebuilds and uploads |
|---|---|
| The page or the server (`web/`) | The last layer: a few KB |
| The engine (a new `build-web`) | The engine layer and the page layer: the size of the engine |
| How the files are packed (`packs.mjs`) | Everything, once |
| The Asyncify engine (a new `build-web-asyncify`) | Its layer and the page layer: the size of that engine |
| Nothing (a stage again) | Nothing new |
| The game files | Everything (it should not happen: they are the clean files) |

The first deploy uploads all of it, about 500 MB with the brotli copies. The stage prints how many files changed
since the last one. If Fly hands the app a fresh builder (its cache is gone), one deploy uploads everything again.

## The packed copies

`web/deploy/packs.mjs` packs what players download with brotli at quality 11 and a window as large as the file, 16 MB at most (every browser
unpacks that). It takes about six minutes for everything on four cores (one is left free, 700 MB of memory), so a copy is made once:

- It is kept by the contents of its file in `web/deploy/packs` (`CM_PACKS` names another folder; git ignores it). A stage into an empty folder takes it
  from there. A copy no stage used for 30 days goes.
- `cloud-deploy.sh` keeps them in its work folder. In a new container it takes them from the live site, as the site sends them, when the site was packed
  the same way (`packing` in `files.json`, from `web/packing.txt` of the image). A file that came plain the stage tries to pack itself (18 sounds do not pack: some 15 s): a network
  on the way may have unpacked it, and then the game must not go out unpacked (review C657).
- Another setting is another name (`PACKING`), so the next stage makes every copy again, once. A stage that was stopped leaves `packing.unfinished`, and
  the next one looks at all of them.
- Each copy is unpacked and compared with its file (SHA-256) before it is used. The files' versions come from the files, not from the copies, so no
  player downloads a file again.

## What players download

- The first visit: the game files and the engine, brotli-compressed (the stage prints the size).
- Later visits: nothing. The page keeps the game files in the browser's cache storage and the engine in the browser's
  cache, each under its version; only a file that changed is downloaded again.
- Saves stay in each player's browser, and the page asks the browser to keep that storage. Accounts with cloud saves
  also keep them in Tigris: the page and Tigris talk through the server, so a save that goes up or comes down passes
  the machine (a save is some MB, compressed).
- After one good start the page also starts without a connection, and it can be added to the home screen as an app
  (`web/README.md`, "As an app").

Outgoing traffic is the main cost of hosting: each new player downloads the game files once (the stage prints the
size of a first visit), and Fly bills outgoing data by the GB; check Fly's prices for your region before you share
the address widely. A returning player downloads nothing, so a CDN in front adds little at first. The machine itself
is small (shared CPU, 512 MB), and `fly.toml` stops it when idle.

## Notes

- Players need a browser with JSPI: Chrome 137 or later, or Safari 27 or later (an iPad on iPadOS 27, in any browser);
  or, when the stage had the Asyncify engine, any browser with enough memory
  (Safari, iPad: `web/README.md`, "Other browsers"). The page tells a browser that cannot run the game so, before it
  downloads anything.
- The site hands out the files of the 2008 free release with the official patch, and the original's code translated
  to WebAssembly, as the Bosman Edition downloads do: an unofficial fan project (main README, Legal).

## The Asyncify engine's game files (CM_ASYNCIFY_READS)

Since 8 December 2026 the Asyncify engine (iPhones and iPads before iOS 27, Safari) reads the large game files from
the browser's cache instead of holding all 467 MB in memory (`web/README.md`, "The game files out of memory"; report
7ksrt3). The server says where: `webkit` (the default: an iPhone, iPad or Safari, Firefox, and a device of 2 GB or less), `all`, or `memory` (every file in
memory, as before). Each site's value is in `web/deploy/server-settings.txt` (next section). The way back at once, with no deploy:
`fly secrets set -a cm0102-web CM_ASYNCIFY_READS=webkit` (or `memory`; `-a cm0102-web-preview` for the preview). The app restarts with it, and
each page takes it at its next start (files.json). A secret wins over the file, also at later deploys, until `fly secrets unset -a cm0102-web
CM_ASYNCIFY_READS`; put the value into the file then. `fly logs` names the
choice at the start: "the Asyncify engine's large game files: …".

## Game files from a public address (CM_PUBLIC_FILES)

Some game files can come from a public Tigris bucket of their own, not from this server (`web/README.md`, the same name). Off by default. One value:
`<host>_<kinds>_<share>`, e.g. `preview CM_PUBLIC_FILES=<bucket>.t3.tigrisfiles.io_wav_100_admins` in `server-settings.txt`: the address, the kinds (ends of names,
with `-` between them) and the share of visits in %. `_admins` after it is the first step: on the preview only an admin's page is told of
the address; a player, a Club Legend or a tester gets the list of the setting off, and the main site tells no one. Our server keeps every file and gives each one that does not come from there.
**Before it goes on anywhere, the preview too: the owner decides on the privacy page**, as Tigris then sees the IP address of everyone who downloads the game.
Every signed-in player may start the game on a preview deployed `--players`. So until the new text is live it goes on only with `_admins`; then take `_admins` off the line and deploy the preview.

**The bucket and the upload: the owner does these, on a Mac, not an agent.** Lines to paste into Terminal, one at a time. Needed: this repository on the
Mac, Homebrew, Node 20 or later, and the app CM 01-02 Bosman Edition. Tigris's website (console.storage.dev) could do steps 3 to 5, but it shows a new key's secret on the
screen; the commands do not. Never `fly storage create`: that one gives the site's app another bucket and key in place of the private ones.

1. **Install Tigris's command.** `brew install tigrisdata/tap/tigris`, then `tigris --version`. You should see a version number.
2. **Sign in.** `tigris login`. The browser opens; sign in to your own Tigris account there. Then `tigris whoami`: it should name you. If you have more than one organization,
   `tigris orgs select` chooses the one for the new bucket.
3. **Make the public bucket.** `tigris buckets create cm0102-public-files --public`. You should see that it was made. If the name is taken, choose another (small letters,
   digits and `-`, no dot) and use it in every line below. If Tigris asks for a payment method first, add it on its website, not in a chat.
4. **Let web pages read it.** `tigris buckets set-cors cm0102-public-files --origins '*' --methods GET,HEAD --override`. Then `tigris buckets get cm0102-public-files`: its
   access should be public. Every page may read it: the files are free for everyone, and no cookie goes along.
5. **Try the upload; nothing is sent.** First `cd ~/Documents/Projects/cm0102-web && git pull` (your folder of this repository), then:
   `node web/deploy/public-files.mjs --game "/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game" --kinds wav --bucket cm0102-public-files`.
   It may be quiet for some minutes. You should see "135 files of the manifest (wav)" and "the dry run: nothing was uploaded".
6. **Make a key for the upload.** It goes into a file, not onto the screen. Do not open that file, and do not send it to anyone, an agent included:
   `tigris access-keys create cm0102-upload --bucket cm0102-public-files --role ReadWrite --default-permissions disable --for aws --env ~/cm0102-upload.env`.
   You may see the key's id (`tid_...`); that is no secret. If you see anything that starts with `tsec_`, go to step 9 at once and begin again at step 6.
7. **Upload.** In place of PRIVATE put the name of the bucket that holds the players' saves (on Fly's page of the app, or in `tigris buckets list`), so that the tool can refuse it:
   `BUCKET_NAME=PRIVATE node web/deploy/public-files.mjs --game "/Applications/CM 01-02 Bosman Edition.app/Contents/Resources/game" --kinds wav --bucket cm0102-public-files --upload --key-file ~/cm0102-upload.env`.
   You should see "uploaded 135 to cm0102-public-files; 0 were there already". If it stops half way, the same line goes on where it was.
8. **Look at it as a player's browser does.** `node web/deploy/public-files.mjs --kinds wav --check https://cm0102-public-files.t3.tigrisfiles.io`. The last line must be "all ok".
9. **Throw the key away**, also if something failed. `tigris access-keys list` shows the id of `cm0102-upload`; then `tigris access-keys delete tid_...` with that id,
   `rm ~/cm0102-upload.env` and `tigris logout`. The files stay and can be read; nobody can change them with that key any more.
10. **Tell the orchestrator** the bucket's name and the lines that step 8 printed. Nothing else is needed, and no key.

What this rests on: Tigris's pages (web-console, buckets/public-bucket, buckets/cors, iam/manage-access-key, cli) and the help of its command, version 3.21.2, read on
2 January 2027. Nobody has run these lines with an account yet, so the words that Tigris's command prints may differ. ReadWrite may list, read, write and delete files in this one bucket and may not change
its settings; an IAM policy could leave out reading and deleting too, at the price of two more steps, for a key that lives for minutes. The tool never writes over a file.

In a cloud session put `NODE_USE_ENV_PROXY=1` before each, and its network must allow `t3.storage.dev` and the bucket's address. Run `--check` before the
setting goes on, and after each upload. A changed file gets a new name; the old object stays, for pages of before.

**Packed files.** An object has one form: packed with brotli where that saves a tenth, with `Content-Encoding: br`. Tigris's documentation says nothing of
compression or `Accept-Encoding`, so nobody may count on it to unpack for a browser that does not take br; `--check` prints what it does. Such a browser gets
bytes of another size or sha256, and the page asks our server, which looks at `Accept-Encoding`. Every browser that can run the game takes br over https.

**The trial's numbers**, on the preview (with `_admins`, by an admin), in a new private window each time, a few starts with the setting and a few without:

| What | Where |
|---|---|
| Time to the first start | the engine log: `page: <n> files in <s> s` |
| Files that came from our server instead, and why | the engine log: `page: the public address: 135 files from there, 0 from our server`; and `fly logs`: `public game files: <n> … went out from this server`, about a minute after the last one (also an old page, and visits outside the share; with `_admins`, an admin's only) |
| Wrong bytes | `wrong bytes: <n>` in the same line of the engine log, and `--check` |
| Failed starts | the admin page's reports with "A game file did not load": the log in them has the same line |

The page sends no count of these: the privacy page lists what the statistics send, and this is not in it.

**The way back:** `CM_PUBLIC_FILES=off` for the site, or take the line out, and deploy. At once: `fly secrets set -a <app> CM_PUBLIC_FILES=off`. Nothing is to be done in
the browsers. If the bucket itself is the trouble, pages already ask our server.

## Settings kept in the repository (server-settings.txt)

`web/deploy/server-settings.txt` has the server's settings that are not secret, a line each: `preview NAME=value` or `main NAME=value`.
Each deploy gives a site its own lines (`fly deploy --env`) and prints them, at a dry run too: `cloud-deploy.sh` for the preview, the main site,
`--promote` and `--back`, and `release.sh` on the Mac.

- **They come from the commit that is deployed**, never from the checkout (`server-settings.sh`). A promote deploys the preview's commit: to give everyone
  a new value, change the `main` line on main once the owner says so, deploy the preview again, then promote; or deploy main.
- **`--back` puts back the values of the version it goes back to.** A commit from before the file gets the server's defaults, and the script says so.
- **A line taken out** gives the site the server's default. A new setting needs its default in `server-settings.sh` first; one that it does not know stops the deploy.
- **By hand, at once:** `fly secrets set -a <app> NAME=value`. A secret wins on Fly over the value of the repository, also after `--back`; each deploy says when
  there is one. `fly secrets unset -a <app> NAME` ends it.
