#!/usr/bin/env bash
# Verify that the artifact's run actually deployed this commit to Pages.
set -euo pipefail
repository=${GITHUB_REPOSITORY:?}
run=${ROLLBACK_RUN_ID:?}
deployment=${ROLLBACK_DEPLOYMENT_ID:?}
[[ "$run" =~ ^[1-9][0-9]*$ && "$deployment" =~ ^[1-9][0-9]*$ ]]
api="repos/$repository"
commit=$(
  gh api "$api/actions/runs/$run" |
    jq -er 'select(.path == ".github/workflows/deploy.yml" and
                   .head_branch == "main" and .conclusion == "success") |
            .head_sha | select(test("^[a-f0-9]{40}$"))'
)
gh api "$api/deployments/$deployment" |
  jq -e --arg sha "$commit" '.sha == $sha and .environment == "github-pages"' >/dev/null

log_prefix="https://github.com/$repository/actions/runs/$run/"
gh api --paginate "$api/deployments/$deployment/statuses" |
  jq -se --arg prefix "$log_prefix" 'any(.[][]; .state == "success" and
     ((.log_url // "") | startswith($prefix)))' >/dev/null
printf 'source_commit=%s\n' "$commit" >> "${GITHUB_OUTPUT:?}"
