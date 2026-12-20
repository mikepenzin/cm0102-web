# Testing PC joins by address

Run from the repository root with Node 24. These tests leave the relay configuration and deployment unchanged. Use a **disposable, unlisted game you control** for any live check. A live join takes a manager slot and may change the host's game. Keep the host running in the foreground. Never use a real player's invitation for a test.

## 1. Automated checks in Codespaces

```bash
npm ci --prefix web
node --test web/test/pcjoin.test.js web/test/onlinepc.test.js web/test/onlinepage.test.js web/test/online.test.js web/test/plainclicks.test.js
node tests/online/pc_e2e.mjs
```

The Web workflow runs these tests as part of the web unit suite, followed by the PC end-to-end test. Both pull requests and pushes to main include changes to the smoke client in their path filters. The PC suite uses loopback HTTP, WebSocket and TCP with a synthetic PROXY header. It runs the same client as the live check. The local screen packets contain only test opcodes. A valid run has zero failed tests and ends with `all passed`.

The timing pair documents the current 500 ms classification rule. A matching first byte keeps a fragmented HELLO alive. A HELLO that starts after the standard-game fallback currently closes the connection. The latter test **expects this limitation**. A green result does not mean late Bosman clients work. The tests shorten the timer and synchronize the late send with a real relay upgrade.

## 2. Live Fly route from Codespaces, without a Windows PC

After section 1, open your test game in a separate browser and enable **Friends on the PC game may join**. Use the game's eight-character invite code. The script arms from inside Codespaces. Do not arm from your phone or run a port check first. To avoid displaying secrets or saving them in shell history, run this in Bash.

```bash
(
  read -rsp 'Test game code: ' CM_TEST_GAME && echo
  read -rsp 'Game password (Enter if none): ' CM_TEST_PASSWORD && echo
  export CM_TEST_GAME CM_TEST_PASSWORD
  node tests/online/pc_live.mjs --live standard
)
```

Repeat the block with `bosman` instead of `standard` for a fresh join. Wait for the prior guest to disconnect. There are no automatic retries. Each run fetches the relay metadata, checks the game offer, arms once through the site's PC endpoint, and dials the advertised IPv4 on TCP 6667. Fly supplies the PROXY header. The standard client sends no initial game data. Bosman requires an OK before the screen.

Success requires a framed reset (opcode 0) followed by draw (3) within 20 seconds of dialing. The client disconnects without sending a click. This proves a screen reached the test process. It cannot prove Windows rendering. An arming refusal happens before TCP. A timeout can also mean port restrictions, different HTTPS and TCP egress addresses, or a stalled host. Check the relay's `online pc:` stage messages for that time. Share only the outcome and timing.

## 3. Real Windows client with manual screen confirmation

Use a Windows PC with the authorized 3.9.68 game or Bosman build. Start the game in windowed mode at Join Network Game. In a PowerShell terminal in this checkout, run

```powershell
.\tests\online\pc_windows.ps1
```

The default process name is `cm0102`. For a different binary pass `-ProcessName` with its name without the extension. Use `-WaitSeconds 180` if needed.

1. Wait for the script's prompt. On that same PC open a fresh test invitation and press **Join from the PC game** once.
2. Type the advertised address in the Windows game and join. The script watches for an established connection belonging to the selected process. It never connects to the game port itself.
3. Verify the first screen displays correctly. Open another screen with one click. Confirm with `YES` only if both rendered. The check also requires the same connection to remain established.

This is an attended test. It needs Windows, permission to read TCP connection information and an installed game. No executable, credentials or captures belong in this repository. The ordinary test suite never joins a live game.

## 4. Original Windows 3.9.68 client under Wine in Codespaces

Use a trusted, private folder containing the original `cm0102.exe` and `Data`, without saves or symlinks. The launcher verifies the executable against the 3.9.68 manifest digest and runs a temporary copy. Install the 32-bit graphics drivers even on 64-bit Ubuntu 24.04.

```bash
sudo dpkg --add-architecture i386
sudo apt-get update
sudo apt-get install -y --no-install-recommends --no-remove \
  wine wine32:i386 wine64 fonts-wine libgl1:i386 libgl1-mesa-dri:i386 \
  xvfb xauth xdotool python3-pil
/usr/bin/python3 tests/online/pc_wine.py --self-test
/usr/bin/python3 tests/online/pc_wine.py /private/clean-game
```

The self-test checks Notepad input and capture only. The game uses its own Wine prefix, an 800 × 600 desktop and silent audio. Wine can still access the host filesystem. Use a disposable development environment. Open the printed `preview.png` in the editor. Each action saves a numbered PNG alongside it. Use `shot` after loading, `click X Y` in desktop pixels from the top left, `text Test Manager` for a dummy name and `key Return` to confirm. Check the current screen before every click.

1. Enable **Friends on the PC game may join** in the browser. Choose **Network Play** in Wine. If the preview shows only a minimized title bar at the top left, use `restore` once. Check the preview again and choose **Join Network Game**. A restored window can have a title bar and a partially visible bottom row. Aim inside the visible button above the border.
2. In another Bash terminal **in the same Codespace**, run the section 2 block with its Node line replaced by `node tests/online/pc_live.mjs --arm-only`. This reserves the next connection for the game. A simulator run or port probe can consume it.
3. Click the address field and use `address IPv4` with the printed address. Verify the value, use `key Return`, then click the bottom-right join button if still on the address screen. Make a new reservation before every new connection.
4. Resume your own test manager from **Manager Status**. For a new manager, use **Add Manager** or the **Enter Name** screen, enter dummy names and pick an unclaimed club outside any current match. Confirm it shows **Playing** beside your manager. Leave existing human managers alone.
5. Run the checks below. If other managers show **Waiting** while you are **Playing**, finish the check promptly. Only press **Continue Game** when the host wants to advance. Otherwise use **Game Options → Exit Network Game** and confirm. Check that the guest returns to Network Play and its socket closes.
6. Type `quit` to stop the private launcher. Remove private captures after review. The launcher removes its game copy and Wine prefix on normal exit.

## 5. Player and match regression checks

Use a standard 3.9.68 guest at 800 × 600 with a widescreen browser host. Check the same save and database on both sides. Pick a player at your club, a player at another club and a long hyphenated name from **Find → Player**. Record any differences. Never commit a save, screenshot, invitation or connection detail.

- In the squad and search results, check the last character of the surname and the separation from the next column. Some views deliberately use initials.
- Open **Profile**, **Contract** and **Transfer**. On each, check the full name and club, and the complete biography through the nationality, caps and goals when present. Verify that switching players changes the values. Check a player with **Right Only** on the host. A player whose value is **Right** is a different case.
- Check **Injuries & Bans** and **History** for a player at your own club. Leave terms and tactics unchanged.
- When the host is ready after a match, check **Manager Status**. Have the remaining active manager press **Continue Game** once. Verify both sides progress to the same result. Then exit, reserve again and resume the same test manager.

### Observed on 20 December 2026

The original Windows client under Wine joined the browser host by address. The client exited, rejoined and resumed Blackburn. The three names below fit on **Profile**, **Contract** and **Transfer** in this save. Counts are observations from the test save, not fixed assertions for other databases.

| Player | Observed on the guest |
| --- | --- |
| Giorgi Mamardashvili (Liverpool) | Georgian (43 caps), full surname and initial in the squad, Right Only on Profile |
| Dominik Szoboszlai (Liverpool) | Hungarian (70 caps/18 goals), full title and complete position line |
| Trent Alexander-Arnold (Real Madrid) | Full hyphenated name in Find and on all three tabs, English (37 caps/4 goals), Right Only on Profile |

All five player tabs opened for Blackburn’s Johnsson. Alisson’s profile and contract opened as the assigned guest. At full time other managers were waiting while the guest was viewing a player. One press of **Continue Game** on the guest advanced to the correct result and the host confirmed progress.

**Open case before manager assignment.** From Manager Status with no guest manager assigned, opening Liverpool and then Alisson left the guest on **Contacting**. The browser host showed a `scout_manager` error at line 762. The socket remained established without a new screen for several minutes. Opening Alisson after assigning a club worked. Manager assignment and match state are variables to isolate in a fresh disposable game. The exact cause remains open. Avoid exercising this case in an active shared game.

## 6. Separating failed connections from stalled screens

Record the time and time zone, client type, whether a guest screen appeared and whether the guest already had a manager. Compare with the relay’s `online pc:` stage log. It records outcomes and aggregates unreserved connections. It cannot identify an individual player from a counter.

| Observation | Check |
| --- | --- |
| Reservation refused | Check `host_not_connected`, `pc_busy`, `pc_ipv6`, password, offer and rate limits. Resolve the reason before retrying. |
| Reservation accepted but no screen | Reserve again for each attempt on the same public IPv4 connection as the game. Check for unreserved connections and upgrade failures. |
| `upgrade host_away` or `host_gone` | Check host availability. The relay gives an interrupted host up to two seconds to return during the join. A closed game releases its unused reservation. |
| Guest already saw a squad, then **Contacting** | Inspect the host for an in-game dialog. Compare two readings of `ss -tinp '( dport = :6667 )'` locally and check whether new data arrived. Keep these readings private. |
| **Waiting For Players** | Check who is still **Playing** before assuming a network failure. |

## 7. Offline Windows runner

The **Original PC client menu check** workflow runs on changes to its script or workflow on the coverage branch and supports manual dispatch once available on the default branch. It validates a clean copy of the 3.9.68 files from the pinned Bosman release. On a runner with no audio endpoint it can acknowledge one recognized sound warning and restore the minimized game. Success still requires the settings screen, a real click on OK and the Setup Game screen. It never contacts a game host or uploads captures. For live gameplay use section 3 or 4.
