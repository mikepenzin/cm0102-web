# cm0102-web PC join reproducer

Start with the review. Everything here uses synthetic traffic and ephemeral local ports. No live game, Fly access, Windows executable, account, production secrets or game assets are needed. The patch is a proposal for the two relay failures. The folder named `combined` is the reviewed main revision plus this patch.

## Replay the two regressions

Use Linux with Bash, Git, tar, GCC, GNU ld, Node 24 and npm. Run in the extracted bundle. Supply a local clone containing the commits in `revisions.json`. Staging reads a subset of each commit into a fresh temporary directory and installs ws 8.18.3 there. It does not check out a branch, update the clone, or run deployment tooling.

```bash
ROOT=$(bash stage.sh /path/to/cm0102-web) || exit 1
bash verify.sh "$ROOT"
```

The verifier requires the expected failures to occur on the affected revisions. It exits successfully only if the comparisons behave as expected and both patched project suites pass. Individual probes print one JSON object and exit 1 on a failed join, so failures in the commands below are expected. Run each independently.

```bash
bash build-host.sh "$ROOT/468e05280" "$ROOT/host"
node join.mjs "$ROOT/6e9c5766d" "$ROOT/468e05280" away "$ROOT/host"   # passes
node join.mjs "$ROOT/b77fe209a" "$ROOT/468e05280" away "$ROOT/host"   # host_not_connected
node join.mjs "$ROOT/combined" "$ROOT/468e05280" away "$ROOT/host"   # passes
node arming.mjs "$ROOT/9f65d2782" stale  # passes
node arming.mjs "$ROOT/7af7ef0d0" stale  # pc_busy
node arming.mjs "$ROOT/combined" stale   # passes
```

For a direct view of the three added tests on the original code, apply only the test hunk to another disposable copy. Two tests should fail and the rejection control should pass.

```bash
PATCH="$PWD/pc-admission.patch"
cp -R "$ROOT/main" "$ROOT/tests-only"
(
  cd "$ROOT/tests-only" || exit 1
  git apply --include=web/test/onlinepc.test.js "$PATCH"
  node --test --test-name-pattern='PC admission waits|a removed game releases|the PC connection still closes' web/test/onlinepc.test.js
)
```

## What was measured

- `join.mjs RELAY HOST MODE [NATIVE_HOST [NATIVE_PC]]` runs the two page networking instances and local relay. The silent client sends no game data until it sees a synthetic screen. In `away` mode the page intentionally loses its host socket while the bridge is classifying the join. `upgradeMs` is time from the successful arming response to the upgrade request, `openMs` is when the harness takes the link, and `firstMs` is when the test sees all of the first group of frames. In `away` mode the harness waits for host recovery before taking the link. Use `upgradeMs` for the admission timing.
- `arming.mjs ROOT MODE` uses a controlled clock. Modes include `stale`, `live`, `repeat`, `expired`, `toggle` and `race`. The last two also check that the plain-ticket relay protocol can deliver a frame in the same game. The `arm` field contains an HTTP status on success or the API reason on refusal.
- `build-host.sh` compiles the C network probes. The host uses a socket pair, the page's plain flag and selected layout predicates with synthetic memory. The PC route adds a synthetic TCP4 header before the actual Bosman networking code sends its HELLO. To exercise a native PC, use `node join.mjs "$ROOT/72a6f099e" "$ROOT/468e05280" native "$ROOT/host" "$ROOT/host-pc"`. Use `native-late` to delay the first byte by 700 ms. The older PC variant comes from building `0bc9d391e` into a separate output name. The `clientSource` field in the saved native results was added by the test driver.
- The reported site version in the probe is fixture input. The probe does not fetch or identify a deployed build. If a local machine is unusually busy, compare the actual event times before interpreting a timing result.

## Captured evidence

| File | Contents |
|---|---|
| `reconnect.jsonl` | Three runs for each of five relays with the host held at the same revision |
| `arming.jsonl` | Removed and live game controls, expiry, same-code refresh, late enable and registration race |
| `paths.jsonl` | 16 stable silent-client checks, then mixed-revision, input, timeout and HELLO variants |
| `paired.jsonl` | Eight ordinary paths on main and eight on patched main |
| `pc-native.jsonl` | Two C client revisions, five relays, immediate and delayed first bytes |
| `test-results.txt` | Selected original, tests-only and patched results with native controls |
| `github.json` and `revisions.json` | Repository metadata, ref snapshots, selected comparisons and exact source revisions |

The review used pinned source files retrieved directly and ran `verify.sh` on those snapshots. `stage.sh` is a convenience for a full local Git clone. Its syntax was checked here. The complete clone and npm install route was not exercised. The C relay, scaling and queue experiments in the text log are separate from `verify.sh`. The 32 KiB send-buffer override in `small-buffers.c` was linked only into the separate queue control with `-Wl,--wrap=socket`.
