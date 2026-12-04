# Engine in a Web Worker

System improvement · Speed and the engine · size L (more) · folder `engine-in-a-worker`

## What it gives

The game runs in a Web Worker instead of the page's main thread: while it plays a day of matches or saves, the page
answers.

## Why

`web/README.md` "Not yet": the engine runs on the main thread; long work freezes the page (the progress during long
waits works around it).

## What it builds on

- The engine loader (`web/loader.js`, `web/engine.js`), SDL's drawing to the canvas, the user folder (`web/vault.js`).
- OffscreenCanvas in the supported browsers.

## How it would work

The worker runs the engine and draws to an OffscreenCanvas; the page sends input and receives file changes and
messages. Every page part that calls the engine (FS reads by Squad Hub, saves, reports) talks through messages.

## Where to start

List every place the page touches the engine or its FS (`grep FS web/*.js`); a design note with the message list.

## Checks

- Every browser check (page-check, cloud-check, editor-check) passes with the worker; speed measured before and after.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- Safari's OffscreenCanvas and the Asyncify engine in a worker.
