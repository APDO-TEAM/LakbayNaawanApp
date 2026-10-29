#!/bin/zsh
# usage: board-in-review.sh <issue-number>...  — sets those issues to "In review" on Project #5
# (adds them to the board first). Uses the gitlab-tickets MCP's token, which has project scope.
export GH_TOKEN=$(grep '^GITHUB_TOKEN_PERSONAL=' /Users/niloflora/nilo/gitlab-tickets-mcp/.env | cut -d= -f2- | tr -d '"'"'")
P=PVT_kwHOAx7bU84BpIpr; F=PVTSSF_lAHOAx7bU84BpIprzhnlm90; O=df73e18b
/bin/sleep 15 # let the board's "closed → Done" automation run first
for n in "$@"; do
  cid=$(gh issue view $n -R nilo0522/laag-naawan-app --json id -q .id)
  item=$(gh api graphql -f query='mutation($p:ID!,$c:ID!){ addProjectV2ItemById(input:{projectId:$p, contentId:$c}){ item { id } } }' -f p=$P -f c=$cid -q .data.addProjectV2ItemById.item.id)
  gh api graphql -f query='mutation($p:ID!,$i:ID!,$f:ID!,$o:String!){ updateProjectV2ItemFieldValue(input:{projectId:$p, itemId:$i, fieldId:$f, value:{singleSelectOptionId:$o}}){ projectV2Item { id } } }' -f p=$P -f i=$item -f f=$F -f o=$O >/dev/null && echo "#$n → In review"
done
