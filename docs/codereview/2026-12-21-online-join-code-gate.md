# Review: Join a game code gate and live step states (claude/online-join-code-gate)

Reviewer, 2026-12-21 11:57 UTC. Head 393b0a4cf31f822094daa809102c53fbd069c78e (09d1b2ce, 393b0a4c) on main cf494dcec. Page code, player-visible UI.

## What was read and run

- **Read:** the diff of web/onlineui.js (stepHtml and setStep, hostSteps and applyHostSteps, joinSteps, drawJoin and its input handler, pcChoiceHtml, the invite card), web/index.html (step and disabled-button CSS), and the two checks' new cases.
  - How the host steps follow the live state: the tick redraws the panel on every state change (onlineui.js, `key !== lastState`). The Copy/Share handlers call applyHostSteps.
- **Checks at 393b0a4c:**
  - online-check: all ok (146).
  - invitecard-check: all ok (53).
  - phonehost-check: all ok (29).
  - i18n-check: all ok.
  - `npm test`: 1074 tests, 1067 pass, 0 fail.
- **Phone width:** a throwaway probe on an iPhone 13 (Playwright device), Join a game tab, thrown away afterwards.

| Field | Join button | Red line | Step states (1, 2) |
|---|---|---|---|
| empty | off | none | current, wait ("Waits for step 1…") |
| "k7m2" | off | none | current, wait |
| "k7m2 q9rt" | on | none | done, current |
| "hello!" | off | shown | current, wait |
| "K7M2Q9RTX" | off | shown | current, wait |

- No horizontal scroll and no page errors in any state.
- The disabled button is plainly grey. The enabled one is the usual green once its 0.14 s transition ends: a shot taken mid-transition looked dim, the computed style after it is the normal primary.
- From the online-check shots: Host a game at phone width (steps-host-online-phone.png) shows step 1 done, step 2 current with its accent bar, and every control of step 2 usable.

## Findings

None.

## What can a player no longer see or do?

Nothing is taken away.
- Join and Join from the PC game are off only while the field holds no code. Before, a click on an empty field only showed the red error, so no working path is lost. Enter in the field with a valid code still joins.
- The field takes more than before: spaces and small letters, and 16 characters.
- From an invite link (?join=), the field now starts with the code.
- A waiting step is only dimmed. Its controls work: List in Open games, players, nickname and the PC box are usable before the game is online, as the comment and the shot show.

## Notes (not findings)

1. **Host step 2 counts as done only after Copy link, Copy code or Share in the window**, as the author says. The mark is held in page memory per hosting session (`inviteSent = info.session`).
   - A host who reads the code out, or copies the link field by hand, keeps seeing step 2 as current and step 3 as "Waits for step 2: your invite sent (Copy or Share)".
   - The same happens after a reload, which forgets the mark.
   - Nothing is blocked, since step 3's text and controls show anyway, but its wait line can say something untrue. The owner may want step 3 shown as current once the game is online, whatever was clicked.
2. **The red line shows for one character that is not in the code alphabet** (for example "0", "O", "1", "I" or "L"), as soon as it is typed. That is what `notACode` intends ("a sign that is not in a code"). A player reading a code off a screen who types a zero for an O gets the line at once, which helps.
3. **features.js:** this refines the Online tabs that are already behind their early-access keys (online-play, online-plain-pc). It adds no new option, so no new key seems needed. The orchestrator decides, as for the tabs.
