# Review: claude/save-let-go-check @ ba0b017a

24 December 2026 (UTC), by the second reviewer. Only checks change: web/test/editor-check.mjs and the new web/test/heap-holders.mjs.

**Verdict:** ready to merge, no finding. CI green (all seven groups).

**Read:** both files whole. A heap snapshot is walked from its root, weak edges left out, and each SaveGame that is reached is named with its shortest way. The check still wants at least one while the file is open, so a renamed class can't make it pass for nothing.

**Run here:**

- Does it still catch C333? Yes. editor-check passes on the branch; with the call of `letGo()` at Close taken out of web/editor.js it fails for every pane, and names the holder: `leaguesOf`, by way of the listener `dialogKey`.
- Can it miss a real holder? None of the 15 kinds I tried: a global, a symbol, a private field, a closure, a listener, a timer, a waiting promise, an element out of the page, a MutationObserver, a Map, a WeakMap's value whose key lives, a bound function, a generator, a property of an element, a channel. It counts none of the five that hold nothing: no holder, a WeakRef, a WeakMap's key, a WeakSet, and a promise that nothing can settle any more.

**Not run:** the check on a slowed machine.

## Small points (no answer needed)

- As the old count did, it looks for the SaveGame object. Bytes of a save kept without that object would not be seen, nor what a worker holds.

## What can a player no longer see or do after it?

Nothing: no file of the page changes.
