# AGENTS.md

Guidelines for coding agents working on MakeLego.

## The project

MakeLego is a static PWA: LEGO building instructions in 3D, with the parts list. There is no build step, no bundler and no npm dependency to install.

- Live site: https://sunix.github.io/makelego/
- The `site/` folder is published as is to GitHub Pages by `.github/workflows/pages.yml`, on every push to `main`.
- `local/` (source PDFs and photos) is ignored by git. Never commit it.

## Layout

| Path | Role |
|---|---|
| `site/app.js` | The whole app: hash router, views (library, 3D, scans, parts, editor, import), IndexedDB, BrickLink/CSV export |
| `site/js/lego3d.js` | Part geometry, model loading, `partInfo()` / `modelId()` (model ids ↔ inventory) |
| `site/js/viewer3d.js` | Step viewer (`mountViewer`), thumbnails (`partThumb`), single-part viewer (`mountPart`) |
| `site/sw.js` | Service worker. The app shell is network-first, instruction images are cache-first |
| `site/data/library.json` | Built-in instruction sets (Red Hat Fedora, Quarkus) |
| `site/data/<id>/set.json` | Pages, steps and parts per step (generated from the model, see below) |
| `site/data/<id>/model/` | 3D model: `index.json` (files, views, assembly, notes) and one JSON file per sub-assembly |
| `site/vendor/` | Three.js 0.170 and pdf.js, copied as is. Do not modify |
| `tools/` | Dev tools (Node and Python), not part of the published site |

The 3D model format (axes, units, `pos`, `rot`, available parts) is described in [tools/MODELING.md](tools/MODELING.md). Read it before touching any file in `model/`.

## Running locally

```bash
./start.sh        # http://127.0.0.1:8765/, live reload, Ctrl-C to stop
./stop.sh         # stops the server from another terminal
```

`tools/devserver.py` disables the service worker and HTTP caching locally, and reloads open pages whenever a file in `site/` changes.

## Editing the 3D model

In practice, the user reviews the steps and asks for fixes such as "step 64, one stud further". The user speaks French, and these conventions have been agreed with them:

- "plus loin" (further) = **+x**, "plus près" (closer) = **−x**, in the booklet's default view.
- Change **only** the pieces asked for. If a fix breaks something else (overlap, unsupported piece), explain it and ask before changing other steps.
- Keep the existing JSON formatting (`indent=1`, `ensure_ascii=False`) so diffs stay readable.

After each change:

```bash
python3 tools/check-collisions.py                          # must print "0 paires en collision"
node tools/render.mjs --steps 109-113 --out /tmp/r         # PNG renders of the steps (needs the server on port 8765)
node tools/build-set.mjs site/data/redhat-fedora --write   # regenerates the parts per step in set.json
```

These commands default to the Red Hat set. For another set, pass its folder: `python3 tools/check-collisions.py site/data/quarkus/model`,
`node tools/render.mjs --model ../data/quarkus/model/ ...`, `node tools/build-set.mjs site/data/quarkus --write`.

- `check-collisions.py` checks each sub-model (`submodel`) in its own coordinate system. It skips `step_plate` parts.
- `render.mjs` highlights the step's new pieces in yellow, like the booklet. `--scans <folder>` adds a side-by-side comparison with the booklet photos. The script has hard-coded paths to `playwright-core` and Chrome (`/opt/google/chrome/chrome`): adjust them for your machine if needed.
- To regenerate the cover: `node tools/render.mjs --steps 116 --out /tmp/cover --az -30 --el 20 --size 800`, then crop to 512×512 into `site/data/redhat-fedora/cover.png`.

## UI and translations

- The UI is in **English by default**. French is available through the EN/FR button, and the choice is stored in `localStorage` (`ml:lang`).
- All displayed text goes through `T('English', 'Français')` in `app.js`. Do not add text in only one language.
- Color and type names: the key (BrickLink English name) is used in English; the French translation is in `COLORS` / `TYPES`.
- Step notes (`notes` in `model/index.json`) have the form `{ "en": "…", "fr": "…" }`.
- The static HTML text in `index.html` is in English. Its French version is applied in JS at the bottom of `app.js`.

## BrickLink references

- `BL_PART` (`'Type|size'` → part number) and `BL_COLOR` (color → BrickLink id) are in `app.js`.
- A new part shape needs three things: its geometry in `lego3d.js`, its mapping in `partInfo()` / `modelId()`, and its reference in `BL_PART`.
- The "BrickLink list" export produces a BrickStore `.bsx` file (the format the Wanted List upload accepts) and, as a fallback, the XML for `wantedXML.asp`.

## Before publishing

1. Bump `SHELL` in `site/sw.js` (`ml-shell-vN`) whenever an app shell file changes. Otherwise installed apps keep the old version.
2. Add any new app shell file to `SHELL_FILES`.
3. Test in a headless browser (playwright-core + Chrome, `--no-sandbox`, plus `--use-angle=swiftshader --enable-unsafe-swiftshader` for WebGL): no console errors, in both languages.
4. Commit and push **only when the user asks**.
5. After pushing, check the deployment with `gh run list --limit 1`. The "No artifacts named github-pages" error is transient: re-run with `gh run rerun <id>`.

## Avoid

- Adding a build step, a framework or npm dependencies to the site.
- Committing `local/`, files generated in `/tmp`, or stray files (for example a PNG named after a mis-parsed argument).
- Re-encoding or mass-reformatting the model JSON files.
