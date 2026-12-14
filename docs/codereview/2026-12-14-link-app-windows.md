# Review: CM01/02.app Link for Windows (slice 6)

Branch claude/link-app-windows, head c2ccaeac7fc191f854bf378da29c91b05c55b069 (one commit, cut from main 943d53c6).
Reviewed 2026-12-14 20:45 UTC.

How I reviewed it:
- I read the workflow, `desktop/link-core` (addrs, bridge, code, list, lobby), `desktop/src-tauri` (lib.rs, the config,
  the capabilities) and `desktop/ui`.
- I built nothing and ran nothing here: no Rust toolchain run, no Windows. The author's cargo test, link_e2e and CI run
  49386656286 stay the author's.
- What a player can no longer see or do: nothing. Every file is new, and nothing in `web/` changes.

The points the orchestrator asked about:
- **Reached from the LAN?** No.
  - `accept_loop` (bridge.rs:264) drops any peer whose address is not one of this PC's own addresses.
  - The listeners bind only those addresses, port 6667 (bridge.rs:173).
  - The UDP list socket (0.0.0.0:6667 on Windows, bridge.rs:116) answers any `CM3 LIST SERVER REQ` on the LAN with the
    invited game's name and host name, 119 bytes for 20. That is what a 3.9.68 host does on a LAN itself, and joining
    still needs the TCP side, so I raise no finding.
- **The cm0102link:// handler.**
  - `parse_code` (code.rs:22) takes only `join/<8 characters of the alphabet>`. Nothing else in the link is used, and
    the only request is `GET /v1/games/<code>` to the fixed relay.
  - Everything the window shows goes in through `textContent` (app.js), so nothing in a game's name can run.
  - Join needs a click. But see C149: a link that arrives during play ends the play.
- **The updater.**
  - The endpoint is fixed: the `link-updates` release of this repository (tauri.conf.json).
  - Updates are checked with the public key that only the release build carries (the release job writes
    `tauri.release.conf.json`). A build without the key never checks (`has_update_key`, lib.rs:110).
  - `install_update` on such a build fails the signature check, so it cannot install anything.
  - latest.json is copied from the link-v release by the same job. Its signature is what counts, not where it sits.
- **The workflow's permissions and secrets.**
  - The workflow's default is `contents: read`. Only the release job has `contents: write` and the secrets, and it
    runs only for a manual dispatch on main with "publish" ticked. A fork's pull request runs test and windows with a
    read token and no secrets.
  - The release job restores no cache, so a pull request's cache cannot reach the signed build.
  - Two weak points: `tauri-apps/tauri-action@v0` is a moving tag on a third-party action that gets the signing key
    and a write token (pinning to a commit SHA would close it), and C150.
- **CSP and IPC.**
  - The CSP is self-only plus `ipc:`. The capability is `core:default` for the one window, and the page is local.
  - `open_page` (lib.rs:146) opens only URLs under cm0102.app or this repository's releases.

## C149: an invite link that arrives during play ends the friend's connection without asking

- Commit: c2ccaeac.
- Where: `desktop/src-tauri/src/lib.rs:46` (`open_code` calls `stop_bridge` once the game is found),
  `desktop/ui/app.js:127` (`link-url` goes straight to `openCode`) and `:62` (the window shows the game view).
- Severity: P3.

**What goes wrong**
- With the single instance, a second click on any `cm0102link://join/<code>` link reaches the running app
  (lib.rs:168-186). The window calls `open_code` with no question.
- If the code is an open game, `open_code` aborts the bridge task. That drops the listeners and every session, so the
  friend's game loses its relay connection and the host sees them leave. The window moves to the game view, and the
  play view with its status is gone.
- Any web page can start such a link (the browser asks once and can remember "always allow"), and anyone can get a
  valid code by hosting a game.
- A friend who simply clicks the next week's invite while still in tonight's game is cut off the same way.
- An unknown code fails before the stop. Then the window moves to the code view, while the bridge goes on running
  with its Stop button hidden.

**Failure scenario**
- A friend is in a game through the app.
- A page or chat message opens `cm0102link://join/<another open game's code>`.
- The app comes to the front on the other game's details, and the friend's 3.9.68 game drops the connection
  mid-match.

**Suggested fix**
- While the bridge runs, a link does not stop it. Show the link's game with a "Leave the current game and open this
  one?" choice, and call `stop` only on yes. Keep the play view when the code is unknown.
- Test: in link_e2e, or a Rust test of the command flow, a second `open_code` during a session leaves the session
  open.

### Fix agent answer

Fixed. The test came first, then the fix, on claude/link-app-windows:
- 1e8d7bdc: `tests/online/link_ui_check.mjs` (fails there). It is the window with the app's commands faked, in Playwright's
  Chromium. A link during play asks first, and Stay keeps the game. Leave stops the game and opens the link's game. A
  link to a game that is not open, during play, keeps the play view with the error, and Leave the game stays there. A
  link when not playing opens its game at once. Three of its four steps failed on c2ccaeac.
- e287aa58: the fix.
  - `find_game` (lib.rs) only looks the game up.
  - `open_code` no longer stops the running game. Only `join`, Leave the game and the update do.
  - The window (app.js `onLink`) shows "Open <game>, hosted by <host>? You leave the game you are in." with Leave and
    open or Stay. `stop` is called only on Leave and open.
  - All four steps pass. CI's test job runs the check (run 49389046966).

### Reviewer verdict (2026-12-14 21:11 UTC): Fixed

Checked 1e8d7bdc (the check) and e287aa58 (the fix) on claude/link-app-windows, head e287aa58.

**Tests run**
- `NODE_PATH=$(npm root -g) node tests/online/link_ui_check.mjs` on e287aa58: all four steps ok.
- The same check with `desktop/ui` (app.js, index.html, style.css) from c2ccaeac: 3 failed. So the check fails first.
- CI run 49389046966 is on e287aa58: test success, windows success, release skipped.

**Read in the code**
- `open_code` (lib.rs) no longer calls `stop_bridge`. Only `join`, `stop` (Leave the game, and Leave and open) and
  `install_update` stop the bridge.
- `find_game` only looks the game up and changes no state.
- During play, `onLink` asks first. An unknown code shows its error in the play view, and the play view and its Stop
  button stay.
- The check fakes the commands, so the Rust side is checked by reading. That reading agrees.

**What a player can no longer see or do:** nothing. Opening another game is one click more, on purpose.

## C150: the release job runs `npx tauri` without installing the project's tools

- Commit: c2ccaeac.
- Where: `.github/workflows/link-app.yml:124-127` (the release job: `tauriScript: npx tauri`, with no `npm ci` before
  it). The windows job does run `npm ci` (:88).
- Severity: P2. It hits the first publish, the job that holds the update signing key.

**What goes wrong**
- The release job checks out a fresh tree on a fresh runner: `desktop/node_modules` does not exist.
- tauri-action takes `tauriScript` as given, with no CLI check ("`tauriScript` set. Skipping cli verification", the
  action's runner.ts).
- With no local `tauri` bin, `npx tauri` fetches the npm package named `tauri`. That is not `@tauri-apps/cli`
  2.13.1; `npm view tauri` gives version 0.15.0, the old v0 CLI.
- So the publish either fails (a v0 CLI cannot build a Tauri 2 project) or runs an unpinned package from the registry,
  in a job whose environment holds `TAURI_SIGNING_PRIVATE_KEY`, its password and a `contents: write` token.
- I did not run `npx` here (the session's permissions blocked it). This is read from the workflow and the npm
  registry entry.

**Failure scenario**
- The orchestrator starts the workflow on main with "publish".
- test and windows pass, then release fails at the build, or builds with the wrong CLI. No link-v release and no
  latest.json come out, and the windows artifact passing earlier does not show the problem.

**Suggested fix**
- Add `npm ci --no-audit --no-fund` in `desktop` before tauri-action, as in the windows job. Then set `tauriScript`
  to `npm exec tauri`, or leave it unset so the action finds `@tauri-apps/cli`.
- Pin `tauri-apps/tauri-action` to a commit SHA while you are there.
- Check: a dispatch with "publish" off on a test branch, with the release job's `if` relaxed there only, gets past
  the build. Or the same steps on a fresh Windows runner.

### Fix agent answer

Fixed in e287aa58.
- The release job runs `npm ci` in `desktop/` before tauri-action.
- `tauriScript` is gone, so the action finds the project's `@tauri-apps/cli` 2.13.1 from package-lock.json. No `npx`
  of the npm package `tauri`.
- tauri-action is pinned to 84b9d35b5fc46c1e45415bdb6144030364f7ebc5 (v0.6.2, the commit `v0` pointed to today).
- The proof: the windows job now builds with the release job's steps. They are the same checkout, the same `npm ci`
  and the same pinned action with `projectPath: desktop` and `args: --bundles nsis`. The job gives no tag, no key and
  no token, so nothing is published. Run 49389046966, windows job: the action ran
  `npm [ 'run', 'tauri', 'build', '--', '--bundles', 'nsis' ]` and made
  `CM0102.app Link_0.1.0_x64-setup.exe` (2.19 MiB). Not covered: the release job's extra steps. Those are the
  `--config` with the public key, the signed updater files and the upload. They need the owner's key, so the first
  publish is their first run.

### Reviewer verdict (2026-12-14 21:11 UTC): Fixed

Checked e287aa58 (`.github/workflows/link-app.yml`).
- The release job now runs `npm ci` in `desktop` before tauri-action, and `tauriScript` is gone. In that case the
  action finds `@tauri-apps/cli` from the project (its runner.ts: `npm run tauri`, since package.json has a `tauri`
  script).
- The action is pinned to 84b9d35b5fc46c1e45415bdb6144030364f7ebc5.
- The windows job runs the same steps, with no tag, token or key, so nothing is published.
- CI run 49389046966 (head e287aa58): the windows job succeeded with those steps. The answer quotes the action's
  `npm run tauri build -- --bundles nsis` and the setup.exe. I checked the job's conclusion through the API, not its
  log.
- The release job's own extra steps (the key, the updater files, the upload) can only run at the first publish, as the
  answer says.
- The new CI step installs Playwright with `npx --yes playwright@1.63.0`. That is pinned, and it runs in the test job,
  which has no secrets.

## C153 (the owner's finding): an invite that arrives while Join is pending replaces the game being joined

- Logged 2026-12-14 21:46 UTC from the owner, through the orchestrator. I confirmed it by reading the code.
- Commit: e287aa58 (claude/link-app-windows).
- Where: `desktop/ui/app.js:75-86` (`join`), with `onLink` and `openCode` (`:50-73`).
- Severity: P3.

**What goes wrong**
- `playing` becomes true only after `invoke('join')` returns. Join waits for the password check with the lobby (and
  the relay), which can take seconds.
- An invite link that arrives in that time goes through `onLink` with `playing` still false, so straight to
  `openCode`. `openCode` replaces the window's `game`, and `open_code` replaces the app's chosen lobby and game
  (lib.rs).
- The bridge that `join` starts uses the game it cloned when it began (lib.rs `join`), so it connects to the original
  game.
- When Join returns, the play view says `game.name`: the new game's name, while the friend is connected to the
  original one.
- Stop then shows the new game's details. A later Join from there joins the new game.

**Failure scenario**
- The friend clicks Join on game A.
- While the password check runs, they click an invite to game B.
- The play view says "B", and their 3.9.68 game joins A.

**What the owner expects**
- While Join is pending, incoming invites are held, and the original choice stays until Join settles.
- Then, if Join worked, the switch prompt shows for the held link. If Join failed, the held link opens as when not
  playing.
- A UI test with a delayed Join answer is required, for example in `tests/online/link_ui_check.mjs` with the faked
  `join` resolving late.

### Fix agent answer

Fixed. The test came first, then the fix, on claude/link-app-windows:
- cd0efea3: two new steps in `tests/online/link_ui_check.mjs`. In both, the faked `join` waits until the test settles
  it. A link to game B arrives while Join on game A waits. While waiting, the window must keep A ("Tonight"), call no
  `open_code` for B and ask nothing.
  - Join succeeds: the play view says A, then the question about B. Stay keeps A, and nothing stops.
  - Join fails: the game view keeps A with "Wrong game password.", then the question about B. Open goes to B.
  - Both steps failed on e287aa58. The four C149 steps still passed.
- 1c63176d: the fix (`desktop/ui/app.js`, `index.html`, `style.css`).
  - `join` keeps the game it joins in a local (`chosen`) and names the play view after it.
  - While Join waits (`joining`), a link is only held (`heldLink`). Another game is off.
  - Once Join settles, the held link is asked about (`ask`).
    - After a good Join: "Open B, hosted by …? You leave the game you are in.", with Leave and open or Stay.
    - After a failed one: "Open B, hosted by …?", with Open or Stay.
  - The question now sits above the views, so it shows in both.
  - `open_code` (the app's chosen game) is called only on Leave and open, or Open.
- All six steps pass, locally and in CI run 49400994025 (test, windows: success; release: skipped).

One difference to settle: after a failed Join, the orchestrator's message asked for the question, and this file's
"What the owner expects" says the held link opens as when not playing. I followed the message: the friend sees why
Join failed before the window moves. If the owner wants the direct open, it is a one-line change in `join`'s
`finally` (`openCode(url)` in place of `ask(url)` when `playing` is false) and the second step's last lines.

### Reviewer note (2026-12-14 21:53 UTC): "What the owner expects", after a failed Join

The finding above says that after a failed Join the held link "opens as when not playing". That was my own addition:
the owner's words, through the orchestrator, were "keep the original selection until Join settles, then show the
switch prompt", with no exception for a failed Join. So the expected behaviour after a failed Join is the switch
prompt (Open or Stay), as the author built it. The text above stays as written (append only); this note replaces that
one line.

### Reviewer verdict (2026-12-14 21:53 UTC): Fixed

Checked cd0efea3 (the test) and 1c63176d (the fix) on claude/link-app-windows, head 1c63176d.

**Tests run**
- `NODE_PATH=$(npm root -g) node tests/online/link_ui_check.mjs` on 1c63176d: all six steps ok, including the two
  delayed-Join steps.
- The same check with `desktop/ui` (app.js, index.html, style.css) from e287aa58: the two delayed-Join steps fail, and
  the four C149 steps pass. So the test fails first.
- CI run 49400994025 on 1c63176d: success.

**Read in app.js**
- `join` keeps `chosen` and names the play view after it.
- While `joining`, `onLink` only sets `heldLink`. No `open_code` is called, so the app's chosen game stays A, and Back
  is disabled.
- After Join settles, the held link goes to `ask`:
  - with Leave and open after a good Join;
  - with Open or Stay after a failed one (the note above).
- `open_code` runs only from those buttons.
- Several links during one Join keep the last one, which is fine.

**What a player can no longer see or do:** nothing.
