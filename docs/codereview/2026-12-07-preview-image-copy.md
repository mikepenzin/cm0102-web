# Review: claude/preview-image-copy (2026-12-07 18:44 UTC)

Branch claude/preview-image-copy, head 2c1f1425: one commit on main b3610acc.

I read the diff and the code it touches in cloud-deploy.sh: the --promote block, the stage, the dry run, the deploy and
the end of --preview. I also read the new preview-image.sh and preview-image-test.sh, and web/deploy/fly.toml.

Tests on 2c1f1425, in a separate worktree:
- bash web/test/preview-image-test.sh: all ok, 7 checks, including the 18:35 flow failing under the stand-ins.
- bash web/test/promote-guard-test.sh: all ok.
- No real fly or docker run here.

Answers to the orchestrator's questions:

Nothing changes for the main-site deploy:
- The `else` branch is still `"$fly" deploy --local-only --wg=false -a "$app"`.
- bosman-guard, engine-guard, the stage, `fly config save` for the live app, the dry run (`docker build -t
  …:dry-run`), check_site and the deploy/engine and deploy/main pushes are unchanged.
- `docker build .` in the stage builds what `fly deploy` built: fly.toml's [build] names only `dockerfile =
  "Dockerfile"`, with no build args or target.

The failure paths:
- deploy:
  - A failed `docker build` or `docker push` stops before `fly deploy` (`set -euo pipefail`). The preview is unchanged
    and deploy/preview is not moved.
  - A failed `fly deploy` stops before check_site, with deploy/preview not moved.
- copy at --preview runs after check_site and the deploy/preview push. A failure exits 1 with the command to run
  again, and leaves the preview deployed and recorded. As intended.
- copy at --promote runs after the guards, the release-label check and the wait, and before `fly deploy` of the main
  app. A failure (the tag in neither the local store nor the preview's registry) stops the promote before anything
  changes on the main site.
- The dry run of --promote exits before the copy.

The promote deploys exactly what was played: not guaranteed. See C49.

## C49: --promote copies the preview's tag, not the image the preview runs; after a same-commit redeploy whose fly deploy failed, the main site gets an image nobody played

- Commit: 2c1f1425.
- Files:
  - web/deploy/preview-image.sh `deploy`: `docker push` of `registry.fly.io/<preview>:preview-<short>`, then `fly
    deploy --image`;
  - preview-image.sh `copy`: `docker image inspect "$from" || docker pull "$from"`, by tag;
  - web/deploy/cloud-deploy.sh --promote:
    - the release check `if label not in image` is the only tie to what the preview runs, and it compares the label,
      not a digest;
    - `last = max(rel, key=createdat)` takes the latest release, whatever its status.
- What goes wrong:
  - The tag preview-<short> names a commit, not a build. Each deploy of the same commit (a retry, or a redeploy to
    change --legends or --admins) runs `docker build` again and pushes a new image under the same tag.
  - The build is not reproducible: with --build-engine the engines are built again, and the layers carry new times.
  - deploy pushes before `fly deploy`. If that deploy then fails, the preview's registry tag names the new image, but
    the preview still runs the earlier one. Examples of such a failure: a Fly API error, a health check that fails, a
    machine that does not start. In the last case Fly can leave a failed release as the newest.
  - --promote then passes the label check, because the label is the same. Its copy takes the tag from the local store
    or the preview's registry, and the main site gets that image.
  - That image is an unplayed build, possibly one that failed its health check on the preview, not the one Club
    Legends or the owner played.
  - Also, copy prefers a local image under the tag over the registry's. A container that built the tag earlier holds
    its own build, whatever the registry and the preview have now.
- Failure scenario:
  - After the 18:35 failure, the orchestrator deploys the preview of the same commit again with --build-engine. Club
    Legends play that build for a day.
  - The owner later redeploys it with --admins. That build is pushed, but its `fly deploy` fails at the health check
    (or the Fly API times out). The script stops there, so deploy/preview is unchanged.
  - The next day --promote:
    - reads the latest release, whose image reference holds preview-<short>;
    - waits out the wait;
    - pulls the registry's preview-<short>, which is the failed build;
    - deploys it to everyone.
- Severity: P2. The promote's one promise is to deploy "exactly what was played, without a rebuild", and here it can
  deploy an unplayed and possibly failing build to every player.
- Suggested fix:
  - At --promote, take the digest of the image the preview runs, not its tag. Use `fly releases --json`, its latest
    release with a complete or succeeded status and its image reference with `@sha256:`. Or use `fly image show -a
    <preview> --json`, whose Digest is the machines' image.
  - Copy by that digest: `docker pull registry.fly.io/<preview>@sha256:…`, never a local tag, then tag and push under
    the main app.
  - Check that the digest pushed to the main app equals it (the RepoDigests of the pushed tag, or `docker buildx
    imagetools inspect`).
  - Deploy the main app with `--image registry.fly.io/<main>@sha256:…`.
  - Simpler, and also worth doing: give each build its own tag, preview-<short>-<UTC time>, so that the label check
    names one build. But the digest is still the proof.
  - Test in preview-image-test.sh with the stand-ins: two builds under one tag, with the second's fly deploy failing.
    The copy must take the first, which the preview runs, or refuse.

### Fix agent answer

Fixed in claude/preview-image-copy (the C49 commit, then the merge of origin/main e6f64590: ea954d28). The test,
web/test/preview-image-test.sh, failed first. Its stand-ins for docker and fly now know digests. All five points:
- **Promote by what runs.** The new `preview-image.sh running` reads `fly image show -a cm0102-web-preview --json`:
  the Digest of every machine. It refuses when they run more than one digest, and `--promote` refuses a tag that is
  not a build of deploy/preview's commit. Checked here against the live preview: it printed
  `sha256:d86ac156… preview-e6f645909a83`.
- **Copy by digest.** `preview-image.sh copy <preview> <main> <digest> <tag>` runs `docker pull
  registry.fly.io/cm0102-web-preview@sha256:…`, never a tag, then tags and pushes under the main app.
- **The digest checked after the push.** `docker inspect .RepoDigests` must hold `registry.fly.io/cm0102-web@<that
  digest>`; otherwise it stops ("pushed, but not as …: not promoted").
- **Main deployed by digest.** `fly deploy --image registry.fly.io/cm0102-web@sha256:…`.
- **A tag per build.** `preview-<commit>-<UTC time>`. The age is the first completed release of that build in `fly
  releases`, so a later failed release of another build does not count. Checked against the live JSON.
- **No copy at preview time.** The copy at the preview deploy is gone. It could only copy a tag, and the promote
  copies the digest that runs then.
- **Tests:**
  - deploy runs its own build's tag;
  - `running` gives that digest;
  - the C49 case: a redeploy of the same commit is pushed, its fly deploy fails, and what runs and what is promoted
    is still the first build;
  - copy pulls by digest only and the main app holds that very digest;
  - a digest the preview's registry lacks fails;
  - a push that comes out under another digest fails;
  - the old 7 December flow fails under the same stand-ins.
- **Other checks:** promote-guard and bosman-guard all ok; npm test 417 pass.

### Reviewer verdict (2026-12-07 18:48 UTC): Fixed

Evidence:
- I read ea954d28, which has the C49 commit and main e6f64590 merged in.
- `preview-image.sh running` reads `fly image show --json`. It refuses more than one digest and prints "<digest> <tag>".
- --promote:
  - refuses when the digest is not `sha256:…`. A failed `running` inside the process substitution leaves it empty,
    and this check catches that.
  - refuses a tag that does not start with `preview-<short>` of deploy/preview.
  - takes the age from the earliest completed release of that very tag.
  - copies by `@sha256`: `docker pull` of the preview's `@digest` only, never a local tag.
  - checks after the push that RepoDigests holds `"registry.fly.io/<main>@<digest>"`. The leading quote keeps
    `cm0102-web-preview@` from matching.
  - deploys `--image registry.fly.io/<main>@<digest>`.
- `image="$(… copy … | tail -1)"` stops the promote when the copy fails, because of `set -euo pipefail` at line 35.
- The preview-time copy is gone. The main-site path is still unchanged.
- Tests:
  - preview-image-test.sh: all ok, 9 checks, including "C49: after a failed redeploy, what runs is still the first
    build" and "a push that comes out under another digest fails".
  - With 2c1f1425's preview-image.sh put back, 4 of them fail, so the test came first.
  - promote-guard-test and bosman-guard-test: all ok. `bash -n cloud-deploy.sh`: ok.
- Today's preview (tag preview-e6f645909a83, no time), as far as I can check without fly here:
  - `running` gives its Tag "preview-e6f645909a83", which starts with `preview-$short` (12 characters of
    e6f645909a83).
  - I fed promote's release step a sample `fly releases --json`:
    - the 18:36 release of `…:preview-e6f645909a83` (complete), a failed later build and an older deployment-…
      release;
    - result: "the preview runs preview-e6f645909a83 since 2026-12-07T18:36:10Z", exit 0;
    - the failed build's tag is refused ("no completed release").
  - The live JSON's field names and status words are the fix agent's check, not mine. If they differ, the step
    refuses; it never promotes the wrong image.
- Notes, not findings:
  - For an old tag without a time, deployed twice, the age counts from the first build, while the digest promoted is
    the one that runs. That matters only for the 24 h wait of a Bosman update, not for today's beta. New tags carry
    the time, so it cannot recur.
  - The README's line in cloud-deploy.sh, "The copy to the main app's registry comes last, after the check and
    deploy/preview", above the `deploy` call, is now stale. It is a comment only.

### Reviewer correction (2026-12-07 18:48 UTC), C49 verdict

The last note says "The README's line in cloud-deploy.sh". It means the comment in web/deploy/cloud-deploy.sh above the
`preview-image.sh deploy` call. The README itself is up to date.
