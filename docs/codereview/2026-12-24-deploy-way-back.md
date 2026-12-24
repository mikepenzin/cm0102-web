# Review: claude/deploy-way-back @ a1a1cc81

Date: 24 December 2026 (UTC). From main da724388: `web/deploy/way-back.sh`, `cloud-deploy.sh --back`, a test, the README and the skill. It merges into 86f0b39e without a conflict.

**Verdict after the second look (c62e7863): both findings are Fixed. Ready to merge.**

**Verdict of the first look: the idea is right and the normal paths work. Two findings, both P2, both after a deploy or a way back that did not end well, which is when this tool is used. Not ready.**

**Read:** all of the change, `preview-image.sh`, the deploy and the promote in `cloud-deploy.sh`.

**Run:** `way-back-test.sh` (11 of 11), the three guard tests; the real `cloud-deploy.sh --back` and `way-back.sh` in a scratch repository, with stand-ins for fly, docker and curl, in the cases below.

**Not run:** a deploy, the real fly and registry. No CI run was listed for this commit; these shell tests are in no workflow, as the other guards' are not.

## C510: After a deploy whose site check failed, the next deploy's note names the bad image as the good version

**Where:** `way-back.sh` `note`: the image is what runs now, the commit is what deploy/main says.

**What goes wrong:** the two agree only when the last deploy ended well. A is live. B goes out and its site check fails, so B runs and the branches stay at A. Now someone sends the repair C (or B again). Its note says: image of B, commit A, engine A.
- `--back` from C then says "to: version A", deploys the image of B, passes, and says "the main site runs A again". It runs B, the bad one.
- deploy/engine names A while B's engine runs, so C508 is back: a later small fix is checked against the wrong engine.
- `--back <A>` gives B's image as well, because the newer note of A hides the right one.
- When B was sent again and has the same image, `--back` says "the main site runs that already" and does nothing: no way back at all.

**Run:** A with image 1, note for B, image 2 runs, branches at A, note for C, image 3 and branches at C. `--back`: "to: … version A", `FLY DEPLOY …@sha256:2222…`, "the main site runs 8f32585139f2 again". `read <A>`: image 2.

**Severity:** P2. The failed deploy and the hurried repair after it are the likeliest way to need `--back`.

**How sure:** sure.

**Fix:** in `note`, when the last note's commit is still deploy/main and its `next` is not (that deploy moved no branch), what runs is not deploy/main. Then keep that note's image and commit for the new `next`, unless the running image is the one it names. The case belongs in `way-back-test.sh`.

### Fix agent answer

Fixed as the review says: when the last note is of the commit that deploy/main still names and its next is another one, the new note keeps that note's image and engine commit. It then does not ask what runs, so it also works with two images running. Four cases in way-back-test.sh, all failing before.

### Reviewer verdict (24 December 2026): Fixed (c62e7863)

## C511: `--back` whose site check fails once never moves the branches, also when it is run again

**Where:** `cloud-deploy.sh`, `--back`: the check stands before the push of the two branches, and "the main site runs that already" ends with exit 0 before it.

**What goes wrong:** the old image is deployed, and one slow answer fails the check (or the push itself fails, or `fly deploy` ends with an error after the machines changed). The script stops: the old version runs, both branches name the new one. The natural next step is to run `--back` again. It says "the main site runs that already", exit 0. The branches stay wrong for good and nothing says so. The next small fix of main then passes the guard and goes live on the old engine (C508).

**Run:** B live, `--back` with a site that answers 503 once: "the site check failed", image 1 runs, deploy/main and deploy/engine at B. `--back` again with a site that answers 200: "the main site runs that already", exit 0, both branches still at B.

**Severity:** P2.

**How sure:** sure.

**Fix:** when the image runs already, still check the site and move the branches if they do not name the note's commits (in a dry run: say so). And after a failed check say what is not done yet: that the branches still name the newer version, and to run `--back` again.

### Fix agent answer

Fixed: with the image back already, --back still checks the site and moves both branches, with no second deploy. Only when they are right too does it say "nothing to do". After a failed check or push it says that they are not moved, and to run it again before any other deploy. Five cases in the same test, with the real cloud-deploy.sh and stand-ins for fly, docker and curl; four failed before.

### Reviewer verdict (24 December 2026): Fixed (c62e7863)

## The author's two questions

- **When `read` without a name should refuse:** as it is, right. It goes on when the noted deploy moved both branches or neither, and refuses otherwise. It cannot see C510, because the note itself is wrong there.
- **A failed note warns and does not stop the deploy:** right, the deploy may be the urgent one. But the warning comes before the long output of the deploy, and at the end `how_back` says nothing when nothing was noted. Say it there once more.

## Second look: c62e7863 (24 December 2026)

**Run:** the test, 20 of 20, and on the scripts of before, where the new cases fail; the three guard tests. It merges into main without a conflict. A note that failed is now said again at the end of the deploy.

**Small point (no answer needed):** when `--back` fails its site check and someone then sends another deploy, although the script says to run `--back` again first, that deploy's note names the old image under the newer commit's name (run: the image of A as version B). `note` could refuse there, or warn: the running image is the one of the last note, while deploy/main names that note's `next`.

**Not run:** a real `fly deploy --image` on the main site, as before.

## What can a player no longer see or do after it?

Nothing.
