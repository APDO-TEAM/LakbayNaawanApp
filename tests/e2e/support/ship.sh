#!/bin/zsh
# usage: ship.sh "<PR title>" <body-file>   (run on a feature branch with commits)
set -e
REPO=nilo0522/laag-naawan-app
cd /Users/niloflora/naawan-thesis
BR=$(git branch --show-current)
[ "$BR" = main ] && { echo "on main"; exit 1; }
git push -q -u origin "$BR" 2>&1 | grep -v '^remote:' || true
URL=$(gh pr create --repo $REPO --base main --title "$1" --body-file "$2")
echo "PR: $URL"
sleep 15
for i in $(seq 1 40); do s=$(gh pr checks "$URL" 2>&1 || true); echo "$s" | grep -qE "pending|no checks" || break; sleep 10; done
echo "$s"
echo "$s" | grep -q fail && { echo "CHECKS FAILED"; exit 1; }
gh pr merge "$URL" --rebase --delete-branch >/dev/null
git checkout -q main && git pull -q --ff-only origin main && git branch -D "$BR" -q 2>/dev/null || true
echo "MERGED; main at $(git log --oneline -1)"
