# Review: Enter in the join-code field (claude/online-enter-gate)

Reviewer, 2026-12-21 12:17 UTC. Head a831e3662683372a29d63b9b876f750b1e2f39f5, one commit on main 393b0a4cf. Page code, small.

## The guardKeys claim: confirmed

web/keyboard.js:33..48 (guardKeys) adds a capture-phase listener on the window for keydown, keypress and keyup. loader.js:638 calls it before the engine starts.
- For any target that `pageOwns` (keyboard.js:22..25), it calls `e.stopImmediatePropagation()`. That covers every target while any `dialog[open]` exists, and any input, button or link otherwise.
- So the event never reaches the field's own `keydown` listener in the bubbling or target phase. On main, `$('online-code').addEventListener('keydown', …)` (onlineui.js:805 at 393b0a4c) never ran.
- Only the `onPageKey` listeners get the keydown (keyboard.js:44). The Online window is a dialog, so this holds for the Join a game tab every time.
- Typing still works because the default action is not prevented.

## The change

- An `onPageKey` listener (onlineui.js:783..788) takes Enter only when the target is `#online-code`.
  - It runs `codeOf` (spaces removed, upper case) and calls `joinCodeNow` only for a full code.
  - `joinCodeNow` (onlineui.js:630..635) is the same path the Join button takes. It asks first while a game runs (review C152), then reloads to `/?join=`.
  - A half-typed or junk code does nothing and shows no red line, as the owner asked.
- The dead listener is removed.
- The PC password fields' Enter listeners are left as they are. They are also dead under guardKeys, and pressing Join from the PC game is the only way through, so the gate holds.

## Checks

- online-check at a831e366: all ok (147), including both new cases.
- Fail-first: with 393b0a4c's onlineui.js put back, "a valid code: Enter in the field joins as Join does (asked first while a game runs)" fails (exit 1).
- The half-code case passes on both, since Enter was dead before, as the author says.

## Findings

None.

## What can a player no longer see or do?

Nothing. On main, Enter in the field did nothing at all. Now it joins with a full code, after the same question as the Join button while a game runs. With anything else it still does nothing. The iPhone keyboard's Go key sends the same Enter keydown, so it joins too.
