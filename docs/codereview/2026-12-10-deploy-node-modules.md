# Review: claude/deploy-node-modules @ 7edcbeaf (2026-12-10 20:37 UTC)

Commit 7edcbea: web/deploy/stage.mjs `stageDeps`, the Dockerfile, engine-guard.sh and its test, stage.test.js, the READMEs. Base main be3ab070.

No findings.

## What I checked

- **The lock decides what goes in the image.**
  - `stageDeps` copies web/package.json and web/package-lock.json into `<stage>/deps` and runs `npm ci --omit=dev --os=linux --cpu=x64` there. Every package in the lock is `resolved` from registry.npmjs.org with an `integrity` sha512, and `npm ci` installs only what the lock lists. No lock package has `hasInstallScript`. The copied package.json has only `start` and `test` scripts, so no lifecycle script runs on the host.
  - **A tampered package, tried here** (npm 10.9.9, the cache cleared): with a well-formed but wrong integrity for `@napi-rs/canvas-linux-x64-gnu`, `npm ci` exits 0 and skips that optional package; it installs only `canvas` and `canvas-linux-x64-musl`. So npm alone would ship an image without the glibc build. `stageDeps`' own check then refuses: it requires `canvas-linux-x64-gnu` whenever the lock has `@napi-rs/canvas`, and the musl build is dropped. The stage stops, and no tampered or missing build reaches the image.
  - The main package `@napi-rs/canvas` is not optional; a wrong integrity there is an error of `npm ci` itself.
- **The Mac release path** (release.sh:76 and cloud-deploy.sh:274 run stage.mjs without `--no-deps`):
  - `--os`/`--cpu` override the host. On this Linux host, `--os=darwin --cpu=arm64` installs `canvas-darwin-arm64`, and `--os=linux --cpu=x64` installs `canvas-linux-x64-gnu` and `-musl`. So on a Mac the same command takes the image's builds.
  - An npm too old for those flags would install the host's build, and the gnu check above stops the stage with a clear message. That is safe, though the release would then need a newer npm. Node 22 ships npm 10, which has them.
- **Re-installing only when the lock changes:** the stamp is the lock's sha256. It is written only after the install and the gnu check pass, and a missing `node_modules` installs again.
- **The Dockerfile:** `COPY deps/node_modules/ /app/node_modules/` comes before `COPY web/`, so its layer changes only with the lock. Node resolves `@napi-rs/canvas` from /app/web/yearlink.mjs up to /app/node_modules. With `--no-deps` the folder holds only `.keep`, and the server runs without the module (yearlink.mjs's dynamic import: the plain card, checked in 2026-12-10-yearcard-preview.md). The stage's clean-up loop does not touch `deps/`.
- **The guard list (engine-guard.sh):** `.gitignore` and `.github/.*` now pass. Neither is a build input of the engine or the season tables: the `inputs` check below still reads CMakeLists.txt and web/web.cmake, and `not_ok` still stops `docs/research/`, `*.cmake` and `CMakeLists.txt`. The new test case passes them, and the existing stop cases (rules, cmake, a build input inside the passing list) still stop.
- **What can a player no longer see or do?** Nothing: the same server and dependency, installed elsewhere.

## Notes, not findings

- **Defense in depth:** `--ignore-scripts` on that `npm ci` would keep any future dependency's install script from running on the release machine. The image needs none: the native builds are prebuilt.
- `npm ci` exiting 0 while silently skipping an optional package whose integrity fails is worth a line in web/deploy/README.md. It is why the gnu check is there.

## Runs at 7edcbeaf

- `node --test test/stage.test.js`: 10 pass.
- `bash test/engine-guard-test.sh`: all ok, including the new CI/.gitignore case.
- The npm cases above, in scratch folders from the branch's package.json and lock.
- Not run: a Docker build (the author built it with dockerd and drew a card with `--network none`).
