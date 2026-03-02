# Release & Download instructions

This document explains how to publish the `Freydomizer.exe` as a GitHub Release (recommended) and update the website `downloads.json` so the site links to the release asset.

## Why use GitHub Releases
- Free, reliable CDN for release assets (supports large files up to ~2GB). 
- Direct asset URLs are easy to paste into `downloads.json`.

## Create a release (Web UI)
1. Navigate to your repository on GitHub: `https://github.com/<your-user>/<your-repo>`
2. Click the `Releases` link (on the right side or under the repo header → `Tags` → `Releases`).
3. Click `Draft a new release`.
4. Enter a tag (e.g. `v1.0`) and a title (e.g. `Freydomizer v1.0`).
5. Drag-and-drop `Freydomizer.exe` (from `freydomizer-desktop/dist/win-unpacked/`) into the **Attach binaries by dropping them here or selecting them** area.
6. Click `Publish release`.

After publishing, right-click the uploaded asset and `Copy link address` — the link looks like:

```
https://github.com/<your-user>/<your-repo>/releases/download/v1.0/Freydomizer.exe
```

## Create a release (gh CLI)
1. Install GitHub CLI (`gh`) and authenticate: `gh auth login`.
2. From your local repo root run:

```bash
gh release create v1.0 freydomizer-desktop/dist/win-unpacked/Freydomizer.exe \
  --title "Freydomizer v1.0" --notes "Windows installer"
```

3. The command will create the release and upload the asset. The release asset URL will be visible on the created release page.

## Update `freydomizer-desktop/downloads.json`
Replace the local path with the GitHub Releases asset URL. Example `downloads.json`:

```json
[
  "https://github.com/your-user/your-repo/releases/download/v1.0/Freydomizer.exe"
]
```

Save and push the change, then redeploy your Netlify site (Netlify will pick up the new `downloads.json`).

## Redeploy and verify
1. Wait for Netlify to finish deploy (or trigger a deploy via Netlify dashboard).
2. Open your site and click the `Download` link.
3. If the browser blocks the download, right-click the link and `Open in new tab` — GitHub will serve the file directly.

## Troubleshooting
- If you still see a 404 on Netlify for the EXE: that's expected — Netlify won’t host >100MB files. Use GitHub Releases (recommended) or a large-file host (S3, Internet Archive, SourceForge).
- To list releases with `gh`: `gh release list`.
- To get the download URL for an asset programmatically, use the GitHub API or copy the link from the Releases page.

## After you upload
If you paste the GitHub Releases asset URL here I can update `freydomizer-desktop/downloads.json` and push the change for you.

---
If you want, I can also: create a pull request that updates `downloads.json` with a placeholder URL, or walk you through publishing the release step-by-step while you do it.
