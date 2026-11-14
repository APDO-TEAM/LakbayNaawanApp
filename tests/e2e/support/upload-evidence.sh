#!/bin/zsh
# usage: upload-evidence.sh <issue-number> <file>...   (files keep their basenames)
set -e
N=$1; shift
REPO=/Users/niloflora/naawan-thesis
W=${TMPDIR:-/tmp}/naawan-evwt-$N
git -C $REPO worktree remove --force $W 2>/dev/null || true
git -C $REPO branch -D evidence-tmp-$N -q 2>/dev/null || true
git -C $REPO fetch -q origin evidence
git -C $REPO worktree add -q -B evidence-tmp-$N $W origin/evidence
mkdir -p $W/issue-$N
cp "$@" $W/issue-$N/
git -C $W add -A
git -C $W commit -qm "evidence: #$N" -m "Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>"
git -C $W push -q origin HEAD:evidence
git -C $REPO worktree remove --force $W
git -C $REPO branch -D evidence-tmp-$N -q
for f in "$@"; do echo "https://github.com/nilo0522/laag-naawan-app/blob/evidence/issue-$N/$(basename $f)?raw=true"; done
