# NEONSLIP — Owner Guide (Phone / GitHub UI)

## Current status

The `uploads/` folder, deletion-capable workflow and `NEONSLIP_GITHUB_TOKEN` secret are installed. The repository reorganization and Vercel helper correction have been extracted. The owner confirmed that the corrected Vercel deployment passed. The remaining infrastructure check is to verify that documentation/upload-only commits skip Vercel builds and application/build-input changes still trigger them.

## Normal updates

1. Open the Sports repository on your phone and open `uploads/`.
2. Tap **Add file → Upload files** and select the update ZIP provided for the current task.
3. Tap **Commit changes** to `main`.
4. Open **Actions → Unpack NEONSLIP update ZIPs** and confirm the extraction run succeeds.
5. Check Vercel Deployments only when the package changes application code or build inputs, or when a deployment check is specifically being performed.

Do not unzip the package on your phone or upload its inner files one by one. Do not upload the ZIP to any folder other than `uploads/`.

## What the next chat does

Each ZIP contains the changed code and updated project records together. `HANDOFF.md` is the short status; `PROJECT_BIBLE.md` contains the full history; `docs/operations/LAST_DELIVERY.json` lists the exact paths and base commit for the latest package. The next chat checks that manifest against public `main`, verifies that the files were extracted, and then proceeds with your task. You do not need to upload the repository archive or a previous delivery ZIP.

## If an upload fails

- A validation failure leaves the original ZIP in `uploads/` and applies no package files.
- Open the failed Actions run and share the error text. Do not extract or modify the ZIP on your phone.
- If the workflow reports a missing token, add / correct the `NEONSLIP_GITHUB_TOKEN` repository secret, then rerun the failed workflow from the Actions page.
- A failed Vercel build is separate from a failed extraction. Share the Vercel error text; do not assume an Actions pass proves deployment success.

## Protected paths and token safety

- `.github/workflows/` is updated separately through the GitHub editor.
- Ordinary ZIPs may not write to `uploads/`, `.git/`, workflow files, environment secrets, credentials, private keys, dependency folders or build output.
- `NEONSLIP_GITHUB_TOKEN` must be stored only as a GitHub Actions secret, with access limited to this repository and Contents read/write permission. Never paste it into chat, docs, source code or a ZIP.
