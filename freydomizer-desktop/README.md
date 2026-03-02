# Freydomizer Desktop (Electron)

Quick steps to run the app in development (Windows):

1. From this folder run:

```bash
cd freydomizer-desktop
npm install
npm run dev
```

2. Place offline vendor files (if you need full offline face detection):

- Put `tf.min.js` and `face-api.min.js` into `freydomizer-desktop/vendor/`.
- Put face-api model files under `models/face-api/` at project root or update your model load paths in `script.js`.

Notes:

- The Electron `main.js` loads the root `index.html` so the same codebase works for both web and desktop.
- For a packaged installer use `electron-builder` (the devDependency is included). Run `npm run dist` to build installers.

## Publishing installers for the website

To serve desktop installers from the same Netlify site, place the built installer files into the repository under `freydomizer-desktop/dist/` before deploying. Then add a `freydomizer-desktop/downloads.json` file listing the public paths (relative or absolute) to each installer. Example `downloads.json`:

```
[
	"freydomizer-desktop/dist/Freydomizer.exe",
	"freydomizer-desktop/dist/Freydomizer-Setup.exe"
]
```

The website will first try to fetch this manifest and show the provided download links. If the manifest is absent, it will probe a set of common `dist/` filenames.

After adding the files and `downloads.json`, commit and push the repo and Netlify will deploy the installers together with the site. If you prefer hosting installers elsewhere (GitHub Releases, S3), list absolute URLs in `downloads.json` instead.
