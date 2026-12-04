# Security headers

System improvement · The server · size S (days) · folder `security-headers`

## What it gives

The server sends a Content-Security-Policy (scripts from the site, Paddle and Google sign-in only) and the other usual
headers (X-Content-Type-Options, Referrer-Policy, frame-ancestors).

## Why

The page sends none today: an injected script would run freely.

## What it builds on

- `web/server.mjs` (`sendFile`), the page's outside scripts (Paddle, Google).

## How it would work

Start in report-only mode for a week (reports to a route the admin page shows), then enforce.

## Where to start

List every outside script, style, image and connection the page uses (the browser's network list).

## Checks

- server.test.js checks the headers; page-check, cloud-check and the payment checks pass with them.

Players see nothing new here unless the idea says so; one that adds something players see goes through the skill
`early-access` as any feature, with its texts in ten languages (skill `web-languages`). Before pushing a change of
`web/`: skill `web-checks`. A change of the server's settings or the deploy: `web/deploy/README.md`. Mike deploys
(`web/deploy/release.sh`).

## Open questions

- The engine's wasm needs 'wasm-unsafe-eval': check each browser.
