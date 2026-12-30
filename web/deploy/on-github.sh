#!/usr/bin/env bash
# Is this commit on GitHub? The site links to the commit it runs as its source code (/source: the GPL asks for it), so a
# deploy of a commit that is only here would link to nothing (web/deploy/README.md, "Source and licence").
#
#   web/deploy/on-github.sh <commit>
#
# Asks origin for its branches now (not this checkout's memory of them) and exits 0 when one of them holds the commit.
set -euo pipefail
commit="$(git rev-parse --verify "${1:?commit}^{commit}")"
tips="$(git ls-remote --heads origin | cut -f1)"
for tip in $tips; do
  # A tip this checkout does not have cannot be asked: another branch must hold the commit then.
  if git merge-base --is-ancestor "$commit" "$tip" 2>/dev/null; then echo "on-github: ${commit:0:12} is on GitHub"; exit 0; fi
done
echo "on-github: no branch on GitHub holds ${commit:0:12}: push it first (git push -u origin <branch>), then deploy" >&2
exit 1
