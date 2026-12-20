# Testing PC joins by address

Run from the repository root with Node 24. These tests do not change the game, relay configuration or deployment. Use a **disposable, unlisted game you control** for either live check. A live join takes a manager slot and may change the host's game. Keep the host running in the foreground. Never use a real player's invitation for a test.

## 1. Automated checks in Codespaces

```bash
npm ci --prefix web
node --test web/test/pcjoin.test.js web/test/onlinepc.test.js web/test/onlinepage.test.js
node tests/online/pc_e2e.mjs
```

The new suite uses loopback HTTP, WebSocket and TCP with a synthetic PROXY header. It runs the same client as the live check. The local screen packets contain only test opcodes. A valid run has zero failed tests and ends with `all passed`.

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

This is an attended test. It needs Windows, permission to read TCP connection information and an installed game. No executable, credentials or captures belong in this repository. Neither live check runs in the ordinary test suite.
