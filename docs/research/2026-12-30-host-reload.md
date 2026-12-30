# A host who comes back to a network game sees only Restart Game and Exit Game

30 December 2026. A player's report: they saved an online game, opened it again, and could only press Restart Game or Exit Game.

## Answer

The save is not lost. The original restores a network game to its **Manager Status** screen and waits there until its human managers are
taken back. The side bar there has only Restart Game and Exit Game, Finish is grey, and nothing says why. The host clicks their own name,
types their manager password if they set one, and friends do the same; Finish then works. The live version (9e845b71) and main (8f822c3a)
behave alike, and as the original. That the reporter stood at this screen is what the report's words fit; their save was not opened.

The page now says it (web/README.md, "Online play"): a box in Host a game, a message over the game, and a question before Play opens a
network game's save for one player.

## The code of the original (cm0102.exe 3.9.68)

- `setup_assign_restored_network_managers` 0x8387e0 makes the restored managers computer controlled (0x83888d..0x8388a5).
- `setup_build_manager_status_screen` 0x81ff10 builds the screen. Finish is live when no manager is computer controlled (0x8206a5) and no
  manager on holiday has a password (0x82034a, 0x82039e..0x8203b8, 0x8206ae).
- What the page reads, and where each value is in memory: the comment of `web/managerstatus.js`.

## Runs with the real game

Host and guests in Chromium, a local relay, a three-manager career ("aa" the host's password, "bb" one guest's, none for the other).

| Case | Result |
|---|---|
| Host again, both friends return (8f822c3a) | all Playing, Finish, everyone at their news, the online save written |
| The host alone, the friend with a password On Holiday, the other Not Playing | count of the page 3, 2, 1, 0; the friend's password is needed; Finish live at 0; one day played (21 to 22 July 2001) |
| A friend without a password On Holiday (joined, took their team, closed the page) | their row stays On Holiday and does **not** hold Finish; the host goes on without it |
| The message over the game | once for each hosting, also after the password box |
| The game runs, a friend with a password drops, the host opens Game Options, Manager Status (C632) | the friend On Holiday, no Finish (0x8205d9); the page says nothing |
| Play on the save | the question; Yes opens it for one player |
| A new network game, the host confirms Take Control while two guests stand at theirs | no guest is stuck; all three reach their news (the fix of 2026-12-28-guest-stuck-loading.md) |

The runs after the first used the engine of `claude/host-reload` (JSPI); the box and the count were seen on Asyncify too.

Consequences for a host whose friend cannot come: a friend with a manager password must give it to the host, or Finish stays grey.
Not run: Firefox and Safari, a real phone, a friend on the PC game, the public relay.
