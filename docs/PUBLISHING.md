# Test and publish

## Play a release build

The [release downloads](https://github.com/Caripson/NEXTGEN-PUTT/releases) include two builds of the game. Unpack only the one that matches your web root.

| Archive | Where to serve it |
| --- | --- |
| `NEXTGEN-PUTT-v1.2.0-static.zip` | Extract at the web root. Open `/`. |
| `NEXTGEN-PUTT-v1.2.0-pages.zip` | Extract at the web root. It contains a `NEXTGEN-PUTT` directory. Open `/NEXTGEN-PUTT/`. |

For a local test with Python 3, open a terminal in the folder containing the unpacked files. Run `python3 -m http.server 4187 --bind 127.0.0.1` and open `http://127.0.0.1:4187/` or `http://127.0.0.1:4187/NEXTGEN-PUTT/` as appropriate. Stop the server with Ctrl+C. Browsers require HTTP or HTTPS for the modules and worker. Saves belong to the browser and site origin. Use Course Studio's export before moving between hosts.

Use the [bonus gallery](https://caripson.github.io/NEXTGEN-PUTT/#bonus) for direct access to six exports. Vite reads the list in `docs/examples` at startup, copies each approved file byte for byte to `examples/` for production and exposes only its metadata on the welcome page. The matching `?match=faraos-vik` and `?studio=faraos-vik` links request that file through the normal importer. Reset the dev server after adding an export.

The nine single-hole examples and the nine-hole playlist use the same import command in Course Studio. Download both archives, all ten course files and `SHA256SUMS` to an empty folder to check them together with `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux.

The welcome page is at the web root and the game is under `play/`. On Pages these become `/NEXTGEN-PUTT/` and `/NEXTGEN-PUTT/play/`. Serve both index files directly. The game accepts one-shot query parameters `?tour`, `?match`, `?replays`, `?studio`, the guided build `?studio=learn`, the layout generator `?studio=build`, named originals such as `?match=vik` and editable examples such as `?studio=temple`. The library can preselect a known tool in that copy, for example `?studio=temple&tool=palm`. Unknown tool names are ignored. The app consumes these on entry. Refreshing a saved address with the query cleared never creates another copy. Assets and sample downloads use the configured Vite base.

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

`npm run check` runs strict type checks, ESLint, the Node tests and a self-contained release build. The build checks runtime dependency notices, HTML paths, local chunks, course import, example data and licensing. `npm run courses` regenerates originals, the playlist and the schema. Review their diffs before committing. Run `npm run test:builder` to validate 1,296 combinations from Quick build and play 180 layouts using the Master planner. For additional checks use `npm audit`, `npm run benchmark` for the paired AI experiment, or `npm run smoke` for the Chromium entry, welcome and extended Studio flows.

Playwright starts a preview server on loopback port 4187 unless `GAME_URL` is set. Stop a prior preview when switching base paths. Run a single flow with `npx playwright test tour --project=webkit`. Set `SOFTWARE_GL=1` to use SwiftShader in Chromium when needed. Set `CHROMIUM_BIN` to choose a different compatible shell. The complete tests include real-time nine-hole rounds and may take several minutes. For a root build, run `npm run preview -- --port 4187 --strictPort` after the browser tests and leave that terminal open for the tools below. If you choose a different port, set `GAME_URL` accordingly.

Use `GAME_URL=http://127.0.0.1:4187/ npm run gallery` in a second terminal to capture each live camera. The gallery accepts `WIDTH`, `HEIGHT`, `DETAIL` and `ONLY=krabi,kyoto`. Set `CONTROLS=set` to test the precision slider, `SIDE=left` to change hands and `TIPS=1` to include first-shot instructions. It projects the ball and cup against actual HUD rectangles. Add `TOP=1` to include the overhead view, `LANGUAGE=sv` for Swedish, `STUDIO=1` for editor captures, or `DUSK=1` for two extra real-time shots of Krabi at sunset. To capture the [tour guide](TOUR.md) views from Studio playtests use the following command.

```sh
GAME_URL=http://127.0.0.1:4187/ GUIDE=1 LANGUAGE=sv WIDTH=1024 HEIGHT=600 DETAIL=high npm run gallery
```

Run `npx tsx tools/workshop.ts` against the root preview to follow the Swedish build guide and check the Pendelbron shot map. Images are written to `.artifacts/workshop/`. Select steps with `ONLY=lesson,sketch,pond,map`.

For two versions intended to render the same scenes, serve them on separate ports with the correct base paths. Run `BASELINE_URL=http://127.0.0.1:4197/ GAME_URL=http://127.0.0.1:4187/ npm run compare`. This WebKit check fixes animation time, collects the menu and nine hole previews at 1140 × 670 on High and compares the composited pixels. Inspect both sets in `.artifacts/comparison` when making intentional art changes.

Run `GAME_URL=http://127.0.0.1:4187/ npm run test:insets` against the root production preview to test simulated safe areas. A dedicated WebKit page temporarily substitutes CSS environment values for eight combinations of screen size and reserved edges. The test checks the fixed controls in the guide, menus, both power modes and Studio, then stores 56 screenshots in `.artifacts/insets`. It also projects the ball and cup against the measured controls on all nine holes. Scrollable panel contents are excluded. This test cannot establish which insets Safari supplies on a particular device.

Run `GAME_URL=http://127.0.0.1:4187/ npm run test:contrast` to sample the nine covers and game menu in WebKit. It checks both languages at nine sizes. The tool hides the text and its shadows, measures the pixels behind each visible line and compares them with the computed text colour. The report in `.artifacts/contrast.json` flags samples below a 4.5 ratio, or 3 for large type. Inspect flagged views visually. Text rectangles include gaps between letters, and the test cannot evaluate every moving background or assistive technology.

For an upgrade check, unpack the static archive from the [1.0 release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.0.0) or [1.1 release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.1.0) into a separate directory. Run `npm run build` without `BASE_PATH`, then `PREVIOUS_ROOT=/absolute/path/to/unpacked-root npm run test:upgrade`. The two builds must both use the root path. Playwright serves each folder in turn on the same intercepted origin in an isolated browser context. The check creates a verified hole, saves a favourite, interrupts a putt, reloads the previous entry path, compares the score and exported hole and repeats the old shot. Use `ENGINE=webkit` or `ENGINE=chromium` to limit the run.

Run `npm run test:audio` for offline stereo checks of twelve environments and weather effects, five surfaces, wind direction, echoes, levels and silence. The test compiles the original sound generator with Vite and renders to a buffer in each installed browser engine. It does not record your device or require a web server. The numerical summaries land under `.artifacts` by default. Set `OUTPUT` to choose another folder and `ENGINE=webkit` or `ENGINE=chromium` to run a single engine.

Use `GAME_URL=http://127.0.0.1:4187/ npm run perf` for a frame-time trace. Adjust `WIDTH`, `HEIGHT`, `DPR`, `DETAIL`, `SAMPLES` and `ENGINE` to compare scenarios. Set `TOUR=1` to measure both aiming and a rolling shot through the playtest interface at each of the nine locations. A resized browser on a desktop tests layout at a chosen pixel density. The results only measure the host GPU and CPU.

Use `GAME_URL=http://127.0.0.1:4187/ DETAIL=high npm run resources` to preview all nine courses four times in the same WebKit window. The tool records explicitly allocated and deleted WebGL handles, separating still-live objects created during previous previews from the current view. Repeat with `DETAIL=medium` and `DETAIL=low`. The output is stored at `.artifacts/webgl.json` unless `OUTPUT` is set. This test counts handles. It does not measure video memory in bytes.

## Authoring assets and checking a hole

Use `COURSE=docs/examples/pendelbron.ngputt.json PAN=1 DETAIL=high npm run perf` to import one test hole and measure editing, orbit, aim and a 32% putt. Choose a course where that stroke stops in play. The script compares the exported parts with the input before timing. Output goes to `.artifacts/` or the JSON path in `OUTPUT`. Set `CAPTURE` to save views.

To exercise a full editor file, run `CAPACITY=1 WIDTH=390 HEIGHT=844 DPR=3 CAPTURE=.artifacts/limit npm run perf` against the root preview. The [fixture generator](../tools/capacity.ts) fills the remaining slots of Faraos vik with planting, stones and lights. The browser test imports the file, checks every piece against a new export and times the plan, 3D inspection, aim and a 32% putt. Vary `WIDTH`, `HEIGHT`, `DPR` and `OUTPUT` to compare viewports. Add `PAN=1` to this capacity run to pan in plan view and orbit in 3D. A mouse press captures the pointer, then the [probe](../tools/drag.ts) sends one synthetic move per animation frame and counts intervals with a WebGL color clear. This measures the drawing workload during movement. It cannot establish physical input latency. Use `TOUR=1` separately to test the nine original holes. All WebKit phone sizes on a computer are emulations.

To measure how long a new view takes to become available, use `GAME_URL=http://127.0.0.1:4187/ npx tsx tools/loading.ts`. This WebKit probe opens fresh profiles for the guide, Quick Play menu, match setup and Studio. Set `OUTPUT` for JSON, `EXAMPLE` to an included single-hole export slug and `REPEAT` to a number from 1 to 12. It uses two browser frames with a visible control and waits for the guide's cover to decode. Run without other work on the GPU. Browser and system caches may survive between profiles.

Generate extra hole cards with Playwright Chromium and libwebp's `cwebp` on your PATH. Run `npx playwright install chromium` and `ONLY=bonus-faraos-vik npm run postcards` to regenerate the picture of one exported hole. Use `VARIANT=bonus npm run postcards` to render all of them. A missing picture gets a flag until the image is added and the app rebuilt.

Regenerate thumbnails and screenshots only for visual changes. Keep the existing versions for ordinary builds. The [material guide](../art/materials/) lists the inputs, browser requirements and commands. The [module guide](EXTENDING.md) explains how to extend the catalogue. Test a file with `npm run holecheck -- public/examples/world-tour.ngputt.json`. To replay the verification of a single hole, append the exact `--seed` and `--shot` arguments displayed in **Checks**. This command never modifies the file or a Studio save.

To compare all six opponents on your own export, use `npm run benchmark -- docs/examples/faraos-vik.ngputt.json`. Pass more files to test several holes or playlists. You can set `TRIALS=3` for a quick check. Each run with file arguments writes `.artifacts/studio-results.json`, including the exact arguments for `holecheck`, separately from the World Tour results. [How to replay one attempt](EXTENDING.md#låt-alla-sex-datorerna-prova-din-bana).

## Optional clean browser checks

On GitHub, choose **Actions → Browser checks → Run workflow** and select the revision. The manual [workflow](../.github/workflows/browser-checks.yml) creates independent Ubuntu 24.04 jobs for Chromium with SwiftShader and WebKit with Mesa and Xvfb. Chromium splits the full suite into two Playwright shards. Each shard and the WebKit suite use a static server mounted at `/NEXTGEN-PUTT/`. The jobs compare all response bodies with the build before they start Playwright. Three failing cases stop a job early. Each job also renders the offline sound probes. The landscape tablet test launches in mobile mode on both engines. For in-place rotation on Linux WebKit, Playwright resizes a touch viewport with the same pixel ratio because the GTK mobile layout otherwise retains its initial dimensions. The phone test asserts both CSS dimensions after each rotation. The test screenshots are available in the workflow artefacts for seven days. The checks use synthetic players and run without production credentials. They do not deploy anything.

Enable **Capture all nine holes, check safe areas and count GPU resource releases** to add a separate WebKit review job. The visual review artifact contains Swedish guide images, the nine playable views with cameras and status displays, synthetic safe-area screenshots and resource counts from four circuits at each of Low, Medium and High. Use `WELCOME_ONLY=1 npm run test:insets` to check the welcome controls on their own.

The automatic CI and Pages workflows still run on source pushes. Their shorter checks are separate from this full browser pass. Performance numbers need a real target device and a visible tab.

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
2. Push reviewed commits to `main`. [CI](../.github/workflows/ci.yml) verifies regeneration, types, lint, tests and a root build. [Pages](../.github/workflows/pages.yml) builds with `BASE_PATH=/NEXTGEN-PUTT/`, runs the Chromium entry, welcome, full library and Studio checks and uploads only the static output. Deployment uses the `github-pages` environment. To retry, run **Actions → Pages → Run workflow** on `main`.
3. Check both jobs and the deployment URL shown by the successful deploy step. Use that exact URL with a trailing slash as `GAME_URL`. Run `npm run smoke` and `npx playwright test smoke welcome objects library --project=webkit` against it. Check a fresh page, a reload, a completed hole, a worker playtest and failed requests. Run `npm run verify:deployment` after rebuilding with the same base path on the same revision. If it reports an old index, confirm deployment status and retry after cache propagation.
4. To roll back, revert the problematic commit on the source branch and let the same checks publish a clean replacement. Keep user course files backward compatible.
