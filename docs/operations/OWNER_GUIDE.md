# NEONSLIP — Owner Guide (Phone / GitHub UI)

## One-time setup / pipeline upgrade

The `uploads/` folder already exists. Upgrade the workflow once; the organization ZIP itself installs the `vercel.json` build filter and preserves the daily cron.

1. **Replace the workflow.** Open `.github/workflows/unpack-update.yml`, choose Edit, replace its entire contents with the supplied workflow companion, and commit to `main`. Do not put this file in an update ZIP; workflow paths are protected.
2. **Create the GitHub token secret.** Create a fine-grained personal access token limited to this repository (`Sports`) with **Contents: Read and write**. The extraction commit is attributed to the GitHub account that uploaded the ZIP, preserving Vercel Git-author access checks. In the repo, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `NEONSLIP_GITHUB_TOKEN` and paste the token as its value. Do not put the token in a file or ZIP.
3. **Upload the organization ZIP.** Open `uploads/` → **Add file → Upload files** → choose the ZIP → **Commit changes**. Do not unzip it on your phone. The first extraction installs `vercel.json`, so one initial Vercel build is expected.
4. **Verify.** Open **Actions → Unpack NEONSLIP update ZIPs**. Confirm the run succeeds and its summary lists extracted/replaced and deleted files. The ZIP is removed from `uploads/` after success. Check Vercel: this first config commit should build; later upload-only / documentation-only commits should skip, while app-code / build-input changes should build. Finally check `/api/version`, `/api/health` and `/api/diag` on the live site.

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
- A failed Vercel build is separate from a failed extraction. Use the Vercel build log to diagnose it.

## Protected paths and token safety

- `.github/workflows/` is updated separately through the GitHub editor.
- Ordinary ZIPs may not write to `uploads/`, `.git/`, workflow files, environment secrets, credentials, private keys, dependency folders or build output.
- `NEONSLIP_GITHUB_TOKEN` must be stored only as a GitHub Actions secret, with access limited to this repository and Contents read/write permission. Never paste it into chat, docs, source code or a ZIP.
