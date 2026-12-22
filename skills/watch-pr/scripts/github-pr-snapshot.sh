#!/usr/bin/env bash
# dedalo / watch-pr — ADAPTADOR OPCIONAL da operação host.pr.snapshot para GitHub
# (somente leitura). Outros hosts ligam a operação em docs/agents/repo.md; ver
# setup-project/references/bindings.md.
# Uso: github-pr-snapshot.sh [<número|url>]   (sem argumento: PR da branch atual)
# Requer: gh autenticado. Não precisa de jq (usa o --jq embutido do gh).
# Saída: seções em JSON — pr, checks, unresolved_threads, comments.

set -u
command -v gh >/dev/null 2>&1 || { echo "gh não encontrado" >&2; exit 1; }

PR="${1:-}"
URL=$(gh pr view ${PR:+"$PR"} --json url -q .url 2>/dev/null) || { echo "PR não encontrado: ${PR:-branch atual}" >&2; exit 1; }
# https://<host>/<owner>/<repo>/pull/<n>
IFS=/ read -r _ _ _ OWNER REPO _ NUM <<< "$URL"
[ -n "$OWNER" ] && [ -n "$REPO" ] && [ -n "$NUM" ] || { echo "URL de PR inesperada: $URL" >&2; exit 1; }
export GH_REPO="$OWNER/$REPO"

echo "## pr"
gh pr view "$NUM" --json number,url,title,state,isDraft,mergeable,mergeStateStatus,reviewDecision,headRefName,baseRefName,headRefOid,mergedAt,labels,reviewRequests \
  --jq '{number,url,title,state,isDraft,mergeable,mergeStateStatus,reviewDecision,head:.headRefName,base:.baseRefName,headSha:.headRefOid,mergedAt,labels:[.labels[].name],pendingReviewers:[.reviewRequests[] | (.login // .name // .slug)]}'

echo
echo "## reviews"
gh pr view "$NUM" --json reviews \
  --jq '[.reviews[] | {id, author:.author.login, state, submittedAt, body}] | map(select(.body != "" or .state == "CHANGES_REQUESTED" or .state == "APPROVED"))'

echo
echo "## checks"
# 'gh pr checks' sai com código 8 quando há checks pendentes; não é erro.
gh pr checks "$NUM" --json name,state,bucket,link,workflow \
  --jq 'map({name, workflow, bucket, state, link})' 2>/dev/null || echo "[]"

echo
echo "## unresolved_threads"
# shellcheck disable=SC2016
gh api graphql -F owner="$OWNER" -F repo="$REPO" -F num="$NUM" -f query='
query($owner:String!,$repo:String!,$num:Int!){
  repository(owner:$owner,name:$repo){
    pullRequest(number:$num){
      reviewThreads(first:100){
        nodes{
          id isResolved isOutdated path line
          comments(first:50){ nodes{ id databaseId author{login} body createdAt url } }
        }
      }
    }
  }
}' --jq '.data.repository.pullRequest.reviewThreads.nodes
  | map(select(.isResolved | not))
  | map({threadId:.id, path, line, isOutdated,
         comments:[.comments.nodes[] | {id:.databaseId, nodeId:.id, author:.author.login, createdAt, url,
                    body, isDedaloReply:(.body | contains("<!-- dedalo:reply-to="))}]})'

echo
echo "## comments"
gh api "repos/$OWNER/$REPO/issues/$NUM/comments" --paginate \
  --jq 'map({id, author:.user.login, createdAt:.created_at, url:.html_url, body,
             isDedalo:(.body | test("<!-- dedalo:|\\[dedalo:"))})'
