# Review: claude/sound-rest-wake (12 December 2026)

Branch `claude/sound-rest-wake`, head `10304bac`: one commit (`10304ba`) on main `455b022d`. It changes the page
check's sound test, adds a probe (`tools/research/idle-memory/wake_probe.mjs`) and a paragraph in
`docs/research/idle-memory-growth.md`. Nothing in the page changes. This is a light review (test and docs only),
written 2026-12-12 10:54 UTC. It answers R8 of `2026-12-12-admin-memory.md`. There are no findings.

## The question: does the loosened check still catch a real loss in the page's own code?

Yes. The check now judges "whole and in order" by what the node's own events carry (`carried`: a listener added
after the page's handler, reading each event's `outputBuffer`). It keeps the recorder only for "at least 90% heard".
- **Order.** The page's wrapper (`ui.js` `restingSound`) installs its `onaudioprocess` through the prototype's setter
  inside `createScriptProcessor`, before the test adds its listener, so the listener reads every event's final
  output. That includes the kept block the wrapper writes on the first event after a wake.
- **Pulls.** The page's own pulls during the rest (`handler.call(node, ask)`) go into the page's private buffers,
  not into an event, so the listener never counts a block the page took and did not output.
- **Mutations.** I ran the test's body as written in the branch, against `ui.js` in Chromium (a probe of mine,
  served from the branch, not pushed), with two changes to the page's code that each lose a block:

  | `ui.js` | carried | heard | new check | old check |
  |---|---|---|---|---|
  | as on the branch | 40960 | 40960 | pass | pass |
  | the kept block not written to the event (`kept = null; return;`) | 39936 | 39936 | **fail** | fail |
  | a second pull after each non-silent pull while resting | 39936 | 39936 | **fail** | fail |

  A loss in the page's own path, anywhere before the event's output buffer, is caught exactly as before.
- **The probe** (`wake_probe.mjs`) starts busy `node` processes to load the machine and kills them at the end (line
  39). It only reads pages served on localhost. It is fine as a research tool, and in no CI.

## Remark

- **R11.** The recorder's floor of 90% (`r.heard.length >= want * 0.9`) allows 4,096 samples, four whole blocks, to
  go missing after the node's output: for example, a wake that wrote the right blocks while its node was not yet
  connected. The flake seen in CI was one 128-sample step (40832 of 40960). A floor of `want - 2 * 128` would allow
  Chrome's one or two steps and still fail a lost 1024-sample block. It is a small tightening, if the author agrees.

## Checks

- My mutation probe, above.
- CI Web run 48964684032 on `10304bac`: success, all 6 jobs, the page check included.
