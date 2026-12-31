# All friends connected, and Finish stays grey

31 December 2026. A host's report: a network game hosted again, everyone connected, every manager but their own Not Playing, Finish grey.
Follows 2026-12-30-host-reload.md. Its log ends before a friend joins, so what the friends did is not known.

## Answer

As the original. Connecting takes no manager: a friend who joins gets Manager Status (0x838a80), and only the click on their own row
(command 0x18, 0x820b9d), with the password if it has one, takes it (0x8230b0; with none 0x823660). Finish is live when no manager is
computer controlled (0x8206a5) and none On Holiday has a password (0x82034a..0x8203b8, 0x8206ae).

## Played (real game, eight managers, two friends in their own browsers, local relay)

| Case | Result |
|---|---|
| Both friends connected, nobody clicked | eight rows Not Playing, Finish grey; their pages said nothing |
| A friend at the password box types at once | nothing is typed until the field is clicked; the host's field takes it at once. The original's own rule: the click that opened the box still counts as held when the box arrives, and a press outside a field ends its typing (0x5617c0). With a slow link the button can be up by then, and the field may take the typing |
| Ok after typing | grey until Enter or a click elsewhere |
| A wrong password | "The password entered is incorrect.", and the box again |
| A friend with a password took their team and left | On Holiday, no "(locked)" in the row, and it still holds Finish |
| A friend clicks a row that says Playing | the club's screen opens (0x7d5); nobody loses their team |
| The host takes every other manager, passwords included | Finish works, the game goes on |

## Going on without a friend

The host clicks that name; with a password, the host needs it. The host then plays both teams, and the friend cannot take theirs
(0x8231e4..0x823269) until the game is hosted again.
