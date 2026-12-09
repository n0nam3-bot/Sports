# NEONSLIP — Owner Guide (Phone / GitHub UI)

## Current status and next correction

The `uploads/` folder, deletion-capable workflow and `NEONSLIP_GITHUB_TOKEN` secret are already installed. The repository-organization ZIP extracted successfully. Its first Vercel deployment failed because the inline `ignoreCommand` exceeded Vercel’s 256-character limit. The correction ZIP replaces it with the short command `bash scripts/vercel-ignore-build.sh` and preserves the daily cron.

1. Open `uploads/` in the Sports repository.
2. Tap **Add file → Upload files**, select the Vercel correction ZIP, and commit to `main`. Do not unzip it on your phone.
3. Open **Actions → Unpack NEONSLIP update ZIPs** and confirm extraction succeeds.
4. Check Vercel Deployments. The correction changes `vercel.json` and adds the helper script, so this deployment should run a build. Confirm the schema error is gone. Later upload-only / documentation-only commits should skip; app-code / build-input changes should build.
5. After a successful deployment, check `/api/version`, `/api/health` and `/api/diag` if runtime verification is needed.

## Normal updates

1. Open the repository on your phone and open `uploads/`.
2. Tap **Add file → Upload files** and select the update ZIP.
3. Tap **Commit changes**.
4. Check the Actions run. If the package changed app code or build inputs, also check Vercel Deployments.

No local terminal, local ZIP extraction, GitHub extension or manual upload of individual files is required.

## If an upload fails

- A validation failure leaves the original ZIP in `uploads/` and applies no package files.
- Open the failed Actions run and share the error text. Do not extract or modify the ZIP on your phone.
- If the workflow reports a missing token, add / correct the `NEONSLIP_GITHUB_TOKEN` repository secret, then rerun the failed workflow from the Actions page.
- A failed Vercel build is separate from a failed extraction. The previous `ignoreCommand` schema error was caused by a value longer than 256 characters; the helper-script correction is intended to resolve that specific error.

## Protected paths and token safety

- `.github/workflows/` is updated separately through the GitHub editor.
- Ordinary ZIPs may not write to `uploads/`, `.git/`, workflow files, environment secrets, credentials, private keys, dependency folders or build output.
- `NEONSLIP_GITHUB_TOKEN` must be stored only as a GitHub Actions secret, with access limited to this repository and Contents read/write permission. Never paste it into chat, docs, source code or a ZIP.
