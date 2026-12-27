# Test and publish

## From a clean checkout

Use Node.js 22 (22.13+) or 24+, npm and the checked-in lockfile. No credentials are needed to build, test or play locally.

```sh
git clone https://github.com/Caripson/NEXTGEN-PUTT.git
cd NEXTGEN-PUTT
npm ci
npm run check
npx playwright install chromium webkit
npm run test:browser
```

`npm run check` runs strict type checks, ESLint, the Node tests and a self-contained release build. The build checks runtime dependency notices, HTML paths, local chunks, course import, example data and licensing. `npm run courses` regenerates originals, the playlist and the schema. Review their diffs before committing. For additional checks use `npm audit`, `npm run benchmark` for the paired AI experiment, or `npm run smoke` for the Chromium entry flow.

Playwright starts a preview server on loopback port 4187 unless `GAME_URL` is set. Stop a prior preview when switching base paths. Run a single flow with `npx playwright test tour --project=webkit`. Set `SOFTWARE_GL=1` to use SwiftShader in Chromium when needed. Set `CHROMIUM_BIN` to choose a different compatible shell. The complete tests include real-time nine-hole rounds and may take several minutes. Use `GAME_URL=http://127.0.0.1:4187/ npm run gallery` with a running preview to capture each live camera. The gallery accepts `WIDTH`, `HEIGHT`, `DETAIL` and `ONLY=krabi,kyoto`. It projects the ball and cup against actual HUD rectangles. Add `TOP=1` to include the overhead view, `LANGUAGE=sv` for Swedish, `STUDIO=1` for editor captures, or `DUSK=1` for two extra real-time shots of Krabi at sunset. To capture the [tour guide](TOUR.md) views from Studio playtests use the following command.

```sh
GAME_URL=http://127.0.0.1:4187/ GUIDE=1 LANGUAGE=sv WIDTH=1024 HEIGHT=600 DETAIL=high npm run gallery
```

For two versions intended to render the same scenes, serve them on separate ports with the correct base paths. Run `BASELINE_URL=http://127.0.0.1:4197/ GAME_URL=http://127.0.0.1:4187/ npm run compare`. This WebKit check fixes animation time, collects the menu and nine hole previews at 1140 × 670 on High and compares the composited pixels. Inspect both sets in `.artifacts/comparison` when making intentional art changes.

Use `GAME_URL=http://127.0.0.1:4187/ npm run perf` for a frame-time trace. Adjust `WIDTH`, `HEIGHT`, `DPR`, `DETAIL`, `SAMPLES` and `ENGINE` to compare scenarios. A resized browser on a desktop tests layout at a chosen pixel density. The results only measure the host GPU and CPU.

Use `GAME_URL=http://127.0.0.1:4187/ DETAIL=high npm run resources` to preview all nine courses four times in the same WebKit window. The tool records explicitly allocated and deleted WebGL handles, separating still-live objects created during previous previews from the current view. Repeat with `DETAIL=medium` and `DETAIL=low`. The output is stored at `.artifacts/webgl.json` unless `OUTPUT` is set. This test counts handles. It does not measure video memory in bytes.

## Rehearse the Pages path

```sh
BASE_PATH=/NEXTGEN-PUTT/ npm run build
BASE_PATH=/NEXTGEN-PUTT/ npm run preview -- --port 4187
```

In another shell run both checks against that build.

```sh
export GAME_URL=http://127.0.0.1:4187/NEXTGEN-PUTT/
npm run smoke
npm run verify:deployment
```

The deployment check compares every file in `dist` with its exact response body, including the default document, worker, hole data, licences and examples. A redirect, missing file or mismatch fails the check.

Alternatively copy the contents of `dist` to a folder named `NEXTGEN-PUTT` and serve its parent with any static HTTP server. A root deployment uses plain `npm run build`. The build path must match the served path, including the trailing slash. Open via HTTP or HTTPS so the local modules, hole JSON and worker have a valid origin.

## GitHub Pages

1. Confirm the remote, owner, visibility and branch before pushing. Use an independent public repository. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The repository must allow the pinned GitHub actions and a deployment from `main`.
2. Push reviewed commits to `main`. [CI](../.github/workflows/ci.yml) verifies regeneration, types, lint, tests and a root build. [Pages](../.github/workflows/pages.yml) builds with `BASE_PATH=/NEXTGEN-PUTT/`, runs a Chromium smoke test and uploads only the static output. Deployment uses the `github-pages` environment. To retry, run **Actions → Pages → Run workflow** on `main`.
3. Check both jobs and the deployment URL shown by the successful deploy step. Use that exact URL with a trailing slash as `GAME_URL`. Run `npm run smoke` and `npx playwright test smoke --project=webkit` against it. Check a fresh page, a reload, a completed hole, a worker playtest and failed requests. Run `npm run verify:deployment` after rebuilding with the same base path on the same revision. If it reports an old index, confirm deployment status and retry after cache propagation.
4. To roll back, revert the problematic commit on the source branch and let the same checks publish a clean replacement. Keep user course files backward compatible.
