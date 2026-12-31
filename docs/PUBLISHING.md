# Test and publish

## Play a release build

The [release downloads](https://github.com/Caripson/NEXTGEN-PUTT/releases) include two builds of the game. Unpack only the one that matches your web root.

| Archive | Where to serve it |
| --- | --- |
| `NEXTGEN-PUTT-v1.3.0-static.zip` | Extract at the web root. Open `/`. |
| `NEXTGEN-PUTT-v1.3.0-pages.zip` | Extract at the web root. It contains a `NEXTGEN-PUTT` directory. Open `/NEXTGEN-PUTT/`. |

For a local test with Python 3, open a terminal in the folder containing the unpacked files. Run `python3 -m http.server 4187 --bind 127.0.0.1` and open `http://127.0.0.1:4187/` or `http://127.0.0.1:4187/NEXTGEN-PUTT/` as appropriate. Stop the server with Ctrl+C. Browsers require HTTP or HTTPS for the modules and worker. Saves belong to the browser and site origin. Use Course Studio's export before moving between hosts.

Use the [bonus gallery](https://caripson.github.io/NEXTGEN-PUTT/#bonus) for direct access to seven exports. In the [Studio examples](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=examples), pick their thumbnails in playing order to create a local match or share a link. Vite reads the list in `docs/examples` at startup, copies each approved file byte for byte to `examples/` for production and exposes only its metadata on the welcome page. The matching `?match=faraos-vik` and `?studio=faraos-vik` links request that file through the normal importer. Reset the dev server after adding an export.

Open [the round builder](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=round) from the playlists tab. The four playlists open local match setup for [Kust till kust](https://caripson.github.io/NEXTGEN-PUTT/play/?match=kust-till-kust), [World Tour](https://caripson.github.io/NEXTGEN-PUTT/play/?match=world-tour), [Expedition](https://caripson.github.io/NEXTGEN-PUTT/play/?match=expedition) or [Grand Tour](https://caripson.github.io/NEXTGEN-PUTT/play/?match=grand-tour). Change `?match=` to `?studio=` to edit a copy. The files live in `public/examples/` and load on demand. See the [walkthrough](ROUND.md).

The [First Flight opening film](../art/premiere/) comes with both builds. A normal first entry requests one rendition. The [Swedish workshop](WORKSHOP.md) links to the original six-part Studio walkthrough for 1.2 and four short lessons for 1.3. Each short lesson comes in MP4 and WebM with a Swedish WebVTT file in the [release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.3.0). The game does not request the lessons.

The ten single-hole examples and four playlists use the same import command in Course Studio. Download the two archives, fourteen course files, four lessons in both video formats with their four caption files, both 4K movie files and `SHA256SUMS` to an empty folder to check them together with `shasum -a 256 -c SHA256SUMS` on macOS or `sha256sum -c SHA256SUMS` on Linux.

The welcome page is at the web root and the game is under `play/`. On Pages these become `/NEXTGEN-PUTT/` and `/NEXTGEN-PUTT/play/`. Serve both index files directly. The game accepts one-shot query parameters `?online`, `?room=ABC234`, `?tour`, `?expedition`, `?tour=grand-tour`, `?match`, `?replays`, `?studio`, the example collection `?studio=examples`, the guided build `?studio=learn`, the layout generator `?studio=build`, named originals such as `?match=vik`, their editable copies such as `?studio=vik` and editable examples such as `?studio=temple`. The library can preselect a known tool in that copy, for example `?studio=temple&tool=palm`. Unknown tool names are ignored. The app consumes these on entry. Refreshing a saved address with the query cleared never creates another copy. Assets and sample downloads use the configured Vite base.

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

Use `GAME_URL=http://127.0.0.1:4187/ npm run gallery` in a second terminal to capture each live camera. The gallery accepts `WIDTH`, `HEIGHT`, `DETAIL` and `ONLY=krabi,kyoto`. Set `CONTROLS=set` to test the precision slider, `SIDE=left` to change hands and `TIPS=1` to include first-shot instructions. It projects the ball and cup against actual HUD rectangles. Add `TOP=1` to include the overhead view, `LANGUAGE=sv` for Swedish, `STUDIO=1` for editor captures, or `DUSK=1` for two extra real-time shots of Krabi at sunset. To capture the [tour guide](TOUR.md) views with their original hole numbers, open each hole from the Studio library with the following command.

```sh
GAME_URL=http://127.0.0.1:4187/ GUIDE=1 TOP=1 LANGUAGE=sv WIDTH=1060 HEIGHT=630 DETAIL=high npm run gallery
```

To capture only the menu and the change from the Studio plan to 3D, run this shorter review.

```sh
GAME_URL=http://127.0.0.1:4187/ ONLY=studio STUDIO=1 LANGUAGE=sv WIDTH=1280 HEIGHT=770 DETAIL=high npm run gallery
```

Check `studio.jpg` and `studio-3d.jpg` in the output folder. The tool waits for the 3D control and four more frames, then compares the [middle of the two images](../tools/studio-frames.ts). It fails when fewer than 10% of samples change by at least 24 out of 255 in one colour channel. A passing result still needs a visual check of the course, controls and lighting.

Run `npx tsx tools/workshop.ts` against the root preview to follow the Swedish build guide and check the Pendelbron shot map. Images are written to `.artifacts/workshop/`. Select steps with `ONLY=lesson,sketch,pond,map`.

### Check your own course in all three cameras

Set `COURSE` to a playable export. The gallery reads the file with the game's importer, opens each hole through the library in an isolated profile and checks where the ball and cup appear in relation to the controls. The low camera can use an arrow for a cup outside the screen. The other cameras must fit both markers on screen. Check the pictures as well. A projected point can still be behind a structure.

```sh
COURSE=docs/examples/pendelbron.ngputt.json LANGUAGE=sv WIDTH=390 HEIGHT=844 SIDE=left TOP=1 npm run gallery
COURSE=docs/measurements/1.2/long-cameras.ngputt.json WIDTH=840 HEIGHT=550 DETAIL=low TOP=1 npm run gallery
```

The second command checks the same 128 m lane at all twelve locations. Use `ONLY=tylosand,giza` to pick locations from a long playlist. The default destination is `.artifacts/course-gallery/`. The file names contain the position in the file and the location. Use separate `OUTPUT` directories to retain several runs. A draft without a valid tee or cup stops the command and prints its validation errors.

### Record the Swedish walkthrough

This optional tool is separate from the downloadable game. It uses Playwright WebKit, a local preview at port 4187 and, for the last command only, a local FFmpeg installation with libx264. Reserve about 2 GB for the short lessons and extra space for the six-part recording. No recording of your desktop or microphone is involved.

```sh
STRIDE=15 OUTPUT=.artifacts/storyboard npx tsx tools/film.ts
npx tsx tools/film.ts
npx tsx tools/encode-film.ts
```

A quick pass captures two frames per second to check the composition. The next command records all six chapters at 30 Hz through the production UI. Only the captions and cursor live outside the game. WebKit skips the loading screens between chapters and retains its last WebGL frame for snapshots during pauses. Timing comes from a virtual clock. Use the live performance tool for frame-time measurements.

In Krabi the recording adjusts aim in the same drag that sets power. The real wind can change the result. If the ball misses, repeat `ONLY=01 npx tsx tools/film.ts`. Use `ONLY=02,03,04,05,06` to capture just the other five chapters. The three additional takes show a timed putt in Tylösand (07), four climates and their graphics settings (08), and direct manipulation of the edges of a pier (09). To capture and encode all four short lessons independently, run

```sh
DETAIL=high ONLY=01,07,08,09 npx tsx tools/film.ts
for take in 01 07 08 09
do
  ONLY=$take npx tsx tools/encode-film.ts
  FORMAT=webm ONLY=$take npx tsx tools/encode-film.ts
done
```

The optional encoder uses FFmpeg with libx264 and AAC or libvpx-vp9 and Opus. The short lessons use music from the game. The complete workshop is silent. Every version includes Swedish instructions in the image and a separate WebVTT transcript. The encoder reads the exact frame counts, refuses to overwrite a movie and checks every decoded frame for a blank scene. Review the sequence before publishing. Pass the same `OUTPUT` to both tools to change the default `.artifacts/film` directory. Set `GAME_URL` to capture a different local base path.

### Check the first launch

Run `npm run test:film` with FFprobe available to verify dimensions, audio and video encodings, frame counts and duration in all twelve local movies. Test actual playback against a production preview with

```sh
WIDTH=2560 HEIGHT=1440 DPR=2 EXPECT_MOVIE=wide-2160.mp4 npm run test:premiere
WIDTH=390 HEIGHT=844 DPR=3 EXPECT_MOVIE=tall-1080.mp4 npm run test:premiere
WIDTH=2560 HEIGHT=1440 DPR=2 MOVIE_ONLY=wide-2160.mp4 npm run test:premiere
```

The first two runs launch the game, load Krabi, check the selected media and enter a second time with the same profile. The last runs only the local native video as a comparison. The defaults are WebKit, `http://127.0.0.1:4187/` and `.artifacts/screening.json`. Set `OUTPUT` to keep each report, `ENGINE=chromium` for Chromium and `CAPTURE=.artifacts/cinema-review` for a separate visual pass. Taking a screenshot affects timings. JavaScript frame callbacks indicate opportunities to update overlays. Playback quality counters are supplied by the browser and may not correspond to physical display refreshes.

### Compare and measure

For two versions intended to render the same scenes, serve them on separate ports with the correct base paths. Run `BASELINE_URL=http://127.0.0.1:4197/ GAME_URL=http://127.0.0.1:4187/ npm run compare`. This WebKit check fixes animation time, collects the menu and nine hole previews at 1140 × 670 on High and compares the composited pixels. Add `TOUR=all` to include all eighteen holes when both builds have the full course list. Inspect both sets in `.artifacts/comparison` when making intentional art changes.

Run `GAME_URL=http://127.0.0.1:4187/ npm run test:insets` against the root production preview to test simulated safe areas. A WebKit page temporarily substitutes CSS environment values for eight combinations of screen size and reserved edges. The test checks fixed controls in the guide, menus, all three control modes and Studio, then stores screenshots in `.artifacts/insets`. It checks the pulled ball and the timing gauge at full power and projects the ball and cup against the measured controls on all eighteen holes. Scrollable panel contents are excluded. This does not establish which insets Safari supplies on a particular device.

Use `GAME_URL=http://127.0.0.1:4187/ npx tsx tools/phone.ts` for the layout breakpoints. The tool opens Quick Play in both languages and each control mode. It copies the controls with their styles into an isolated page and checks both hands across 253 combinations of viewport and simulated insets. It compares button sizes and panel positions with projections of the ball and cup at the eighteen tees in all three cameras. It leaves out the moving pull. The live matrix and inset checks use the real renderer. Set `ENGINE=chromium` to repeat the WebKit check in Chromium. The reports go to `.artifacts/phone-webkit.json` and `.artifacts/phone-chromium.json`.

Run `npx tsx tools/sightlines.ts` to check the weather effects against a black WebGL background. Both engines render a control frame, then place the same particle in front of the ball, in front of the cup, close to the camera and in reduced motion. The four protected views must remain black. Use `ENGINE=webkit` or `ENGINE=chromium` for one browser. The tool builds an isolated test scene with the game's shader and uses SwiftShader on Chromium.

Run `GAME_URL=http://127.0.0.1:4187/ npm run test:contrast` to sample all eighteen covers and the game menu in WebKit. It checks both languages at 15 sizes, including 320 × 520 and 1920 × 670. The menu is checked over Krabi and over white to simulate a very bright course behind the same gradients. The tool hides the text and its shadows, measures the pixels behind each visible line and compares them with the computed text colour. The report in `.artifacts/contrast.json` flags samples below a 4.5 ratio, or 3 for large type. Inspect flagged views visually. Text rectangles include gaps between letters, and the test cannot evaluate every moving background or assistive technology.

For an upgrade check, unpack the static archive from the [1.0 release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.0.0), [1.1 release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.1.0) or [1.2 release](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.2.0) into a separate directory. Run `npm run build` without `BASE_PATH`, then `PREVIOUS_ROOT=/absolute/path/to/unpacked-root npm run test:upgrade`. The two builds must both use the root path. Playwright serves each folder in turn on the same intercepted origin in an isolated browser context. The check creates a verified hole, saves a favourite, interrupts a putt, reloads the previous entry path, compares the score and exported hole and repeats the old shot. It checks the stored verification on the library card before opening the editor, then waits for the 3D surface and checks the name and proof again. See the [loading measurements](QA-1.2.md#tiden-för-att-öppna-en-verifierad-bana). Use `ENGINE=webkit` or `ENGINE=chromium` to limit the run.

Run `npx tsx tools/quick-tour.ts` to play all nine original World Tour holes in **Snabbspel**. The driver opens a fresh Swedish profile, taps Quick Play, aims by dragging the course, pulls the on-screen ball with the mouse and leaves each replay and countdown alone. It uses the Master planner to select inputs. Play remains in real time, so obstacle phases, wind seeds and results can vary. Add `STEER=1` to aim a few degrees off target, wait for the projected direction to settle and correct the angle during the pull. The driver checks the released direction and power, the next legal position including spinner relief, the scores and the return to a fresh Krabi tee. The default viewport is 390 × 844 in WebKit. Set `WIDTH`, `HEIGHT`, `DPR` or `ENGINE=chromium SOFTWARE_GL=1` for another configuration. The command saves 19 pictures and a shot log to `.artifacts/quick-tour-<engine>/` or `OUTPUT`. The two-finger and interrupted touch tests are in the separate browser suite.

Run `TOUR=grand ENGINE=webkit npx tsx tools/expedition-tour.ts` for a keyboard-only 18-hole scorecard. Without `TOUR=grand` the driver plays Expedition alone. It uses the real browser clock and ordinary keys. A separate [test caddie](../tools/keyboard-caddie.ts) samples several potential release times to pick a robust stroke. The driver reads the actual command committed on Enter, repeats it with the physics library and compares scores and positions after every turn. It never writes a solution into the game.

Run `STEER=1 npx tsx tools/quick-tour.ts` to leave a few degrees for a sideways correction on each pull. This checks that fine steering leaves the displayed power unchanged and that release agrees with both readouts. The log records the original heading, corrected heading and displayed percentage under `grip`. Use `OUTPUT=.artifacts/steering` to keep both runs.

Run `npx tsx tools/catalogue.ts` against a local preview to place one of each part via the actual Studio controls. The default uses Swedish and WebKit. Repeat with `LANGUAGE=en ENGINE=chromium npx tsx tools/catalogue.ts` for English and Chromium with SwiftShader. The browser starts a blank draft, checks each part's label, preview and tip, then exports, imports and reloads. It checks the identities, parts and settings of both copies after reload. Under `.artifacts/catalogue-<engine>-<language>/` it saves screenshots, observations and the exported test draft. The deliberately disconnected layout tests the full palette. Use a separate connected hole to test playability. The software renderer on a busy machine can take several minutes.

Run `npm run test:audio` for offline stereo checks of eighteen environments and weather effects, five surfaces, wind direction, echoes, levels and silence. The test compiles the original sound generator with Vite and renders to a buffer in each installed browser engine. It does not record your device or require a web server. The numerical summaries land under `.artifacts` by default. Set `OUTPUT` to choose another folder and `ENGINE=webkit` or `ENGINE=chromium` to run a single engine.

Use `npm run test:mix` for a 12-second, four-bus sample on every original course. Set `ENGINE=chromium` for a second offline engine, `MAPS=vik AUDITION=vik` to retain 44.1 kHz stereo signed 16-bit PCM, or `CHEER=0` to check that no crowd recording is loaded or played. See [the audio sources](../art/audio/) and the [levels before and after the mix change](QA-1.3.md#ljud-och-inställningar).

Use `GAME_URL=http://127.0.0.1:4187/ npm run perf` for a frame-time trace. Adjust `WIDTH`, `HEIGHT`, `DPR`, `DETAIL`, `SCALE` (100, 85, 70 or 60), `SAMPLES` and `ENGINE` to compare scenarios. Set `TOUR=1` to measure both aiming and a rolling shot through the playtest interface at each of the nine locations. A resized browser on a desktop tests layout at a chosen pixel density. The results only measure the host GPU and CPU.

Use `GAME_URL=http://127.0.0.1:4187/ DETAIL=high npm run resources` to preview all eighteen courses four times in the same WebKit window. The tool records explicitly allocated and deleted WebGL handles, separating still-live objects created during previous previews from the current view. Repeat with `DETAIL=medium` and `DETAIL=low`. The output is stored at `.artifacts/webgl.json` unless `OUTPUT` is set. This test counts handles. It does not measure video memory in bytes.

### Compare the two weather engines

Install the Playwright Chromium headless shell and run `npm run test:weather`. The [comparison](../tools/weather-parity.ts) requires SwiftShader for both APIs. It reads positions, velocities and brightness straight out of the game's WebGL vertex shader with transform feedback, then submits identical seeds, timestamps and winds to the WebGPU compute module. It runs before camera wrapping or shelter tests. Each vector must match within 1 mm or 1 mm/s and brightness within 0.001. The report goes to `.artifacts/weather-parity/results.json`. These limits apply to matching timestamps.

The second pass feeds actual WebGPU output to the display shader at 2, 6, 12 and 16 ticks of simulated delay. It compares the result with a fresh WebGL calculation at the same display time. Tokyo, Lofoten, Wadi Rum and Krabi supply winds from the original course files. With these fixtures, require errors below 1 mm up to 50 ms, below 5 mm for the two longer delays and agreement on the droplets above the waterline. The [measured values](QA-1.3.md#när-vindbyn-hinner-före-grafikberäkningen) describe interpolation accuracy. To assess actual transfer latency or frame rate, measure the target device separately.

### Check WebGPU on the local graphics card

Run `npm run test:device` with Google Chrome installed. The [isolated device check](../tools/device.ts) bundles the actual game kernel into a temporary local document served by the test. It uses no flags to enable experimental features. It requires a hardware adapter, performs five samples for each of four weather effects, seeks back to an earlier time and compares all returned floats. The report goes to `.artifacts/device/results.json`. This is a compute check. It opens no WebGL context, runs no 3D game and measures no frame rate.

The [separate browser tests](../tests/browser/particles.spec.ts) cover rendering, the single-device fallback, software compute, graphics interruption and recovery. Keep the hardware check isolated on the Radeon R9 M390 using ANGLE Metal. During integration tests on that system, concurrent Chrome rendering and GPU computation coincided with driver resets. See the [test report](QA-1.3.md) for the observation and the limits of this check.

## Authoring assets and checking a hole

Use `STEER=1 npm run perf` for a continuous ball drag in Krabi. The [steering probe](../tools/steering.ts) uses a Playwright mouse press, then sends one synthetic move per animation frame on the game canvas. It measures a stationary hold, changes in power, changes in direction and both together. The log includes the ranges actually shown on screen, canvas size and the number of frame intervals with a WebGL colour clear. Escape must leave the stroke count at zero. Run this separately from `TOUR`, `COURSE` and `CAPACITY`. Use `SAMPLES=540` for a longer drag or leave it at 180 intervals per movement. Compare the [recorded frame times](QA-1.2.md#sikta-och-ladda-i-utgåvan). Measuring physical input latency requires a device.

Use `COURSE=docs/examples/pendelbron.ngputt.json PAN=1 DETAIL=high npm run perf` to import one test hole and measure editing, orbit, aim and a 32% putt. Choose a course where that stroke stops in play. The script compares the exported parts with the input before timing. Output goes to `.artifacts/` or the JSON path in `OUTPUT`. Set `CAPTURE` to save views.

To exercise a full editor file, run `CAPACITY=1 WIDTH=390 HEIGHT=844 DPR=3 CAPTURE=.artifacts/limit npm run perf` against the root preview. The [fixture generator](../tools/capacity.ts) fills the remaining slots of Faraos vik with planting, stones and lights. The browser test imports the file, checks every piece against a new export and times the plan, 3D inspection, aim and a 32% putt. Vary `WIDTH`, `HEIGHT`, `DPR` and `OUTPUT` to compare viewports. Add `PAN=1` to this capacity run to pan in plan view and orbit in 3D. A mouse press captures the pointer, then the [probe](../tools/drag.ts) sends one synthetic move per animation frame and counts intervals with a WebGL color clear. This measures the drawing workload during movement. It cannot establish physical input latency. Use `TOUR=1` separately to test the nine original holes. All WebKit phone sizes on a computer are emulations.

To measure how long a new view takes to become available, use `GAME_URL=http://127.0.0.1:4187/ npx tsx tools/loading.ts`. This WebKit probe opens fresh profiles for the guide, Quick Play menu, match setup and Studio. Set `OUTPUT` for JSON, `EXAMPLE` to an included single-hole export slug and `REPEAT` to a number from 1 to 12. It uses two browser frames with a visible control and waits for the guide's cover to decode. Run without other work on the GPU. Browser and system caches may survive between profiles.

Generate extra hole cards with Playwright Chromium and libwebp's `cwebp` on your PATH. Run `npx playwright install chromium` and `ONLY=bonus-faraos-vik npm run postcards` to regenerate the picture of one exported hole. Use `VARIANT=bonus npm run postcards` to render all of them. A missing picture gets a flag until the image is added and the app rebuilt.

Run `npm run previews -- palm cave` to update just those two piece thumbnails. Use `npm run previews -- --sets grotto` for one kit. The command checks all the supplied IDs before writing any file. Omit the IDs to generate every piece or every kit. See [the downloadable part example](EXTENDING.md#prova-den-färdiga-ändringen).

Regenerate thumbnails and screenshots only for visual changes. Keep the existing versions for ordinary builds. The [material guide](../art/materials/) lists the inputs, browser requirements and commands. The [module guide](EXTENDING.md) explains how to extend the catalogue. Test a file with `npm run holecheck -- public/examples/world-tour.ngputt.json`. To replay the verification of a single hole, append the exact `--seed` and `--shot` arguments displayed in **Checks**. This command never modifies the file or a Studio save.

To compare all six opponents on your own export, use `npm run benchmark -- docs/examples/faraos-vik.ngputt.json`. Pass more files to test several holes or playlists. You can set `TRIALS=3` for a quick check. Each run with file arguments writes `.artifacts/studio-results.json`, including the exact arguments for `holecheck`, separately from the World Tour results. [How to replay one attempt](EXTENDING.md#låt-alla-sex-datorerna-prova-din-bana).

## Optional clean browser checks

On GitHub, choose **Actions → Browser checks → Run workflow** and select the revision. The manual [workflow](../.github/workflows/browser-checks.yml) creates independent Ubuntu 24.04 jobs for Chromium with SwiftShader and WebKit with Mesa and Xvfb. Chromium splits the full suite into two Playwright shards. Each shard and the WebKit suite use a static server mounted at `/NEXTGEN-PUTT/`. The jobs compare all response bodies with the build before they start Playwright. Three failing cases stop a job early. Each job also renders the offline sound probes. The landscape tablet test launches in mobile mode on both engines. For in-place rotation on Linux WebKit, Playwright resizes a touch viewport with the same pixel ratio because the GTK mobile layout otherwise retains its initial dimensions. The phone test asserts both CSS dimensions after each rotation. The test screenshots are available in the workflow artefacts for seven days. The checks use synthetic players and run without production credentials. They do not deploy anything.

Enable **Capture all eighteen holes, check safe areas and count GPU resource releases** to add a separate WebKit review job. The visual review artifact contains Swedish guide images, the eighteen playable views with cameras and status displays, synthetic safe-area screenshots and resource counts from four circuits at each of Low, Medium and High. Use `WELCOME_ONLY=1 npm run test:insets` to check the welcome controls on their own.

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

The project is distributed under [GNU GPL version 3 only](../LICENSE). Keep `LICENSE`, `THIRD_PARTY_NOTICES.md` and the source links with the game. The Pages build uses `GITHUB_SHA` to link Credits and the site footer to the exact source revision. To reproduce a deployed build locally, check out that revision and run `GITHUB_SHA=$(git rev-parse HEAD) BASE_PATH=/NEXTGEN-PUTT/ npm run build`. Local development links to `main` by default. When publishing a fork, set the repository URL in [license.ts](../src/license.ts) to your own source.

See [online setup](ONLINE.md) for the local Worker, deployment credentials and room lifecycle. Static builds remain playable without Cloudflare. The main repository also runs two-player tests against a local Worker, then publishes the real Worker using the two repository secrets. Only the public service address goes into the Pages build. The online tests are separate from the ordinary browser suite.

1. Confirm the remote, owner, visibility and branch before pushing. Use an independent public repository. Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The repository must allow the pinned GitHub actions and a deployment from `main`.
2. Push reviewed commits to `main`. [CI](../.github/workflows/ci.yml) verifies regeneration, types, lint, tests and a root build. [Pages](../.github/workflows/pages.yml) builds with `BASE_PATH=/NEXTGEN-PUTT/`, runs Chromium smoke checks and tests multiplayer against a local Worker. On the main repository’s `main` branch, it then deploys and verifies the multiplayer Worker before uploading the static build to the `github-pages` environment. To retry, run **Actions → Pages → Run workflow** on `main`.
3. Check both jobs and the deployment URL shown by the successful deploy step. Use that exact URL with a trailing slash as `GAME_URL`. Run `npm run smoke` and `npx playwright test smoke welcome objects library --project=webkit` against it. Check a fresh page, a reload, a completed hole, a worker playtest and failed requests. Run `npm run verify:deployment` after rebuilding with the same base path on the same revision. If it reports an old index, confirm deployment status and retry after cache propagation.
4. To roll back, revert the problematic commit on the source branch and let the same checks publish a clean replacement. Keep user course files backward compatible.
