# Pages release and rollback

Pages uses GitHub Actions. This workflow only accepts manual runs on `main` with explicit approval. The `github-pages` environment still controls deployment access.

## New release

Review the editorial source ledger in `content/yayin-defteri.json` and commit the independently reviewed file manifest at `release/pages.SHA256SUMS`. Use the standard `sha256sum` format, one relative output path per line. Verify the build and manifest against the approved candidate before dispatch. Extra files, changed bytes, missing files and symlinks block artifact upload. The allowlist in this PR awaits the actual approved release payload and ledger.

After a successful deployment, record the deployment ID, Actions run ID and SHA-256 of the artifact's `SHA256SUMS` as shown in the job summary. Retain an independent copy of the original archive and its receipt. The `pages-rollback` Actions artifact has a configured retention of 90 days.

## Rollback

Select `rollback` in the manual workflow. Supply the original successful Actions run ID, the matching `github-pages` deployment ID, and the independently recorded SHA-256 of the `SHA256SUMS` receipt. The workflow verifies the successful deployment against GitHub, downloads the specific run's original archive, then verifies its receipt, source commit and exact file tree before Pages upload. The restore path uses the original bytes without a source build.

A missing or expired original artifact blocks this workflow. For the previously observed deployment `7582593801`, the corresponding run `42089613338` currently exposes no artifacts. Its live rollback remains on HOLD pending a verifiable original. A local source rebuild cannot establish those bytes.

For local examination without deploying:

```bash
python3 scripts/release/restore-pages.py /path/to/original/artifact RECEIPT_SHA256 SOURCE_COMMIT ./fresh-rollback
```

## Recovery when the original artifact is unavailable

Keep the byte-preserving rollback workflow closed. An archived source commit
is useful for investigating a fallback release, with separate approval and a
new deployment identity.

For deployment `7582593801`, GitHub identifies run `42089613338` and deployed
commit `fd1c639795c07c8157706a10d4b50cd709a0dcb4`. The run lists zero artifacts.
The Pages deployment API exposes status, and the live custom domain and
GitHub Pages hostname could not be reached from the Cloud review environment
(proxy HTTP 403). No live byte comparison was possible.

Two independent clean source copies were built with Node `20.20.2` and npm
`10.9.11`. One used `npm ci --no-audit --no-fund`, the other the historical
workflow's `npm install --no-audit --no-fund`. Their 215-file SHA-256 manifests
matched. The local npm install changed the lockfile while producing the same
output. The historical runner's exact tool versions were not recovered.

The local archive passed checksum verification and restored to an identical
local tree. A loopback HTTP smoke test passed for the homepage, compiled JS
and CSS, a recent article, RSS, and search. The reconstructed site returned
HTTP 404 for `/lab`. It contains 25 backup-named files and has no independent
editorial approval ledger. The current release gate rejects it.

If fallback publication is necessary, review a separate candidate derived
from the historical source. Remove unapproved outputs, verify the required
routes and article references, and record a reviewed positive file manifest
and editorial ledger. Run the normal release checks and obtain explicit
authorization for a new release. Record the new deployment ID and retain its
original artifact for future rollback.
