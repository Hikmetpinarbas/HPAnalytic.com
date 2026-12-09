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
