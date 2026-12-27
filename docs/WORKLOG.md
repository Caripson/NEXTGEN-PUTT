# NEXTGEN PUTT · Work log

1. **First putt** — play Last Light on mouse and touch, bank, splash, sink and replay.
2. **Build and play** — use shared parts for Tylösand, copy Krabi, edit, save and round-trip both.
3. **Local competition** — exercise six CPU levels, mixed play, turn order and crash recovery.
4. **World Tour** — solve nine holes, review the environments and sound, replay and challenge.
5. **Release** — clean install, production tests at both base paths, licences, measurements and live verification.

## Foundation

Started in an empty workspace with independent history. Confirmed Caripson ownership, empty public remote, no fork. All models, sound and course data were created in this repository.

## 1 · First putt

- Created the format, shared surface compiler and sphere solver before building Last Light. Exercised both the jump and the longer pier route.
- Implemented the low opening camera, sky and reflective sea, procedural karst, boats, palms, dimpled ball, bilingual UI and pointer/keyboard charge handling.
- Initial captures showed too little of the sea and a palm blocking overview. Changed the starting deck, light direction, cameras and hint placement. Reduced instanced scenery and simplified the lower graphics levels.
- Chromium and WebKit production flows passed. Covered a cancelled charge, another pointer, capture loss, blur, orientation, a penalty, jump, final putt and restart. During an early heavily loaded run an older Mac lost the GPU context. Added context recovery and repeated the controls on both rendering paths.

## 2 · Build and play

- Built West Coast Welcome with the public kit. Verified a normal shot over the crest using the shared physics.
- Added the top and 3D Studio, snap points, part library, property panels, history, proof records, local thumbnails, import and export. Stored copies are independent of their source. A single drag becomes a single edit.
- Exercised the full create, modify, undo, verify, revisit, export, import, reload and play flow. The narrow phone layout was tested across an orientation change. Adjusted the short landscape viewport to keep the surface inside the available space.

## 3 · Local competition

- Added 1–8 seats, ball patterns, editable playlists, local scorecards, honour order, tied leaders, ready screens, a shot journal and a worker with six search profiles. The worker samples the compiled surface at multiple elevations, builds a route to the cup and evaluates ordinary commands.
- Found that a simple straight-line heuristic could strand two weaker levels in a U. They now weight the distance along the course when a shortcut is blocked. Tested Master across five seeds on a newly built, exported and imported U-shaped hole.
- A WebKit production match with two humans and a Master survived a reload mid-putt and another during handoff. Rechecked pause, score, shared win and rematch. Also completed a worker playtest of a Studio U-turn.
- Corrected an intermediate setup render and a sand dune encroaching on the Tylösand fairway. Native Chrome on this 2015 iMac also encountered a macOS GPU restart during the two-reload run. Keep software Chromium coverage and real device measurements separate.

## 4 · World Tour

- Added all seven remaining destinations as separate, lazily imported procedural environments. The editable parts now include a rough band at the outer edge of banked turns. The nine JSON originals passed the same importer and geometry checks used in Studio.
- Recorded legal regular putts for 14 routes in the test tree. Replayed complete tours including the longer paths at 30, 60 and 120 fps. Fixed the overview framing to fit actual vertices and marked the active ball.
- Added location-specific Web Audio ambience and physical impacts, 120 Hz replay capture with measured poses, rotation, weather, obstacles, daylight and sound events, favourites, highlights and isolated challenges. Verified replay controls, next-player challenges and saved favourites on WebKit and software Chromium.
- The first paired benchmark exposed repeated under-hit approaches to a jump and misses off an unprotected rooftop. Expanded the search along continuous routes and checked perturbed shots near hazards. The next comparison ran all 1,620 combinations without a technical timeout.
- Checked the tablet remix flow on a copy of Last Light. Moved the pin, placed a rotating gate before the ramp, increased the wind, ran a Master playtest, exported the file and passed the device to a second player. Verification replays the submitted commands with the round seed.
- Completed a nine-hole WebKit production match through the UI with two human seats, a worker, two reloads, correct score totals and a tied finish.

## 5 · Release and verification

- Widened the open approach around the second canyon bank, raised Madeira to overlook the sea and checked both original and alternate routes again. The regression library now has 16 sequences. The paired CPU comparison covers 1,620 runs and six budgets.
- Removed a second WebGL context from the ball selector. Its rotatable sphere uses the same procedural dimple and colour maps as the playing ball. Confirmed recovery from a deliberate context loss and cancellation of the pending charge.
- Added an opt-in frame interval recorder with local export, a visual guide to the nine holes, an importer test from an empty Studio to a completed U and a storage fallback test. Foreground play can now be measured on the device without developer tools.
- Moved opaque track rendering ahead of ocean and sky shading. The fixed-time comparison matched all 7,638,000 pixels across ten views. In a separate WebKit experiment, synchronised draws took less time in 47 of 48 paired blocks at Low and High in Krabi. The software renderer had no clear trend. These development measurements are separate from the animation frame timings.
- Reviewed the scorecard with eight players, long names and 27 holes. Kept player names, totals and differences on each page. Short landscape screens put the actions beside the table. Checked tap targets and changing scorecard pages in both browser engines.
- Reproduced two edge cases using editable parts. A ball on a very low crossing could score in a cup on the upper lane. A legal putt could trigger a water penalty inside a low green. Added failing tests before correcting the entry condition, cup geometry and water cutout. Added checks for sand and tower foundations intruding into custom layouts. Repeated all 1,620 CPU runs with identical results.
- Added 2,160 direction, speed and timing trials to the regular test suite. Each returned a finite ball pose and a single terminal event. The longest lasted 1,286 simulation steps. Every stationary result was on a dry face.
- Derived a regression case from a tour screenshot that showed a cup message from the previous hole. The test reproduced it after a quick handoff. Kept the HUD, ghosts and playback rate on the player whose ball is still visible and ended the presentation at a clock boundary. A fast-forwarded frame can no longer consume any time on the next turn.
- Exercised the real Web Audio graph in two browser engines at 48 kHz. The probe suite checks all locations, surface changes, power, impact energy, echo, stereo wind, pause and mute. Extended the frame-time tool to follow a normal shot on each of the nine courses.
- After seeing the last player's power setting on a fresh tee, separated slider values by seat and hole. Added accessible 0.1 percentage point buttons and displayed the same cancellation threshold used by the pull control. Tested late, cancelled and stalled worker requests.
- Built three Swedish examples through the public Studio UI and exported them. Each re-import made a new local copy with identical parts. A fresh Master playtest verified each one. The opening shot in the Studio guide also worked for 30 different wind seeds and timing offsets.
- Found a top-view tee behind the power dial on a 320-pixel-wide screen. Measured the actual controls on layout changes and used the free area to frame the course. Kept the same frame through the putt. Added paired markers, limited the effect of low-lying mist from overhead and added projection checks for both hands and all nine courses.
- A 128 m import exceeded the editor's zoom range. Added projection and picking checks for two orientations. A screenshot then revealed that the visible toolbar could still cover the tee. Replaced the estimated workspace with measured panel boundaries. The browser test checks the actual canvas pixels, then taps the start pad. Moved the shot trace control next to Undo on small screens so all the camera buttons fit after playtesting.
- Simulated safe areas on eight viewports in WebKit. A 24 px top inset exposed eight header controls too close to the tablet edge. Accounted for that inset in Studio's header and for each side inset exactly once in the landscape toolbar. Rechecked the expanded and collapsed panel and the ball and cup projections.
- Recorded a local software Chromium action timeout while waiting for the first Studio template with storage blocked. Repeated the same version three times in isolation under the same time limit. All three kept the edited course in memory and exported it. The clean Linux jobs also passed. Scheduled the final local browser runs one at a time.
- Published to an independent public repository and GitHub Pages. Added manual browser jobs alongside the continuous build and deployment checks. See the [release measurements](QA.md) for reproduction steps, the hardware used and remaining device checks.

## 1.1 · Welcome, visual design and Course Studio

- Moved the game entry to `play/` and added a bilingual guide at the project root. The guide demonstrates a four-metre putt with the game simulator. The nine pictures are captures from the playable courses. Links open a match, a tour, the replay library or an editable copy with a selected tool.
- Extended the file format with optional weather, foundations, new scenery identifiers and new obstacle types. The nine original hole files and the saved match format stayed intact. The catalogue supplies parts to the editor, search, preview generator and welcome page. There are 13 course pieces, 12 hazards and 47 decorations. Each has a building tip in two languages.
- Built twelve independent environment modules. Added three editable examples for the oasis, cavern and highlands. Updated the ground, grass, foliage, clouds, stone, water, sky, shadows, sunset, flags, rails, golf ball and lamps. Sixteen local material maps have source prompts in [art/materials](../art/materials/). Course models, meshes, weather animation and audio are generated by project code.
- Shared the arched ceiling strips with the collision solver. Kept the speed-controlled gate and added a moving slider, crossed rotating arms, a bumper, a wedge, two monumental gateways and a cave. The decorations and their foundations never apply forces to the ball. A single brush drag makes one undoable edit.
- Exercised the module guide by adding a wooden bollard in a separate working copy. The catalogue generated a 73rd preview, the importer accepted it and the object and module tests passed. The example lives in the guide. TypeScript also builds the simulation and editor data separately without browser DOM definitions.
- Replayed the Stockholm bank shot at camera level. For part of the putt the eye moved inside a boathouse. Added a foreground cut for decorative meshes, checked a palm behind a tee and a pyramid covering it, then added two tests using the real meshes. Shadows, reflections and the gameplay geometry remain independent.
- Found that WebKit could return a blank image when the graphics driver reset during a large batch of offline previews. Added a contrast and context check before writing each file, gave the offline generator an isolated build cache and completed the remaining captures with SwiftShader.
- Found an extra download when WebKit mounted a responsive image. The guide now picks the initial asset from the current orientation and listens for rotation. The first-view test checks the actual requests, image variant, control dimensions and page width.
- Ran an upgrade across the old and new entry points with a verified Studio hole, a starred shot and a pending multiplayer shot. Added a reusable upgrade check. Started one-request database commits immediately and tested changing a favourite immediately before reload.
- Moved the two Krabi boats onto continuous, separate routes. A test of 200 seconds found the original arcs passed within 1.51 m. Increased their separation and reconstructed foam from the preceding nine seconds of travel. Tidal palms respect explicit foundation choices.
- Built and re-imported Faraos vik in the Swedish editor. Replayed both of its ordinary shots through the command-line checker. Added direct match, download and Studio links for exported examples. In a separate clone a single new file under `docs/examples` added a hole titled Över ån. The links worked before the optional camera capture was added.
- Filled Faraos vik to 240 parts and re-imported the export. Compared both successful putts at every simulation step. The extra 218 decorations changed no events, positions or rotations.
- Timed active panning as well as a stationary plan. In WebKit on the iMac, dragging the old 2D overlay at high pixel densities was much slower than expected. Isolated the drawing cost, batched the guides in SVG and moved the metre grid to a single GPU pass. Extended the phone test to pan a 128 m lane, measure both markers and the grid axis on screen, switch the grid off and back on and tap the tee after rotation.
- One Chromium run completed an AI ace before the test could click Speed up. The planning, aiming and rolling labels changed the width of the control. Reserved the same space for all three and included the control in the camera framing. Moved the speed check to a game with six consecutive computer opponents and kept the short cave putt at normal speed.
- Repeated the six-level planning benchmark. All 1,620 rows of the gameplay results matched 1.0. See the [1.1 verification record](QA-1.1.md) for browser checks and measurements.
- Captured both axes of a 19 × 18 pixel pan twice in a row. One Linux WebKit screenshot contained the new markers and an earlier grid position. Kept the one-pixel tolerance and checked two consecutive composited frames after the drag and after the camera reset.
- Observed a score of two in a keyboard test that sent one putt. Recorded the journal on the key-up event and simulated that exact command again. A 68.67% putt into the water gave one stroke plus a penalty. The test now compares the command number, the calculated score and the three coordinates after pausing.
- Reworked the guide's mobile menu focus, made the game and guide share the language button, exposed the visible hole information to assistive technology and moved the guide link clear of the flag on narrow screens. Added a contrast sampler for both languages. It examined 180 views in WebKit.
- Checked all 97 distinct routes collected from the guide, including each of the 72 tool selections. Opened an old saved round after replacing a local 1.0 build with 1.1 on the same origin. Both browsers retained the verified hole and favourite shot and counted the interrupted putt once.
- Added a file mode to the CPU comparison. Verified all 2,362 shots from 1,260 runs on the seven Studio examples, including the four capped rounds. The existing 1,620 World Tour results stayed identical. The two terminal tools share the bounded importer and can reproduce one another’s attempts.
- The [browser checks](BROWSER_RESULTS-1.1.md) passed for all 39 Chromium and 38 applicable WebKit flows, with 36 audio probes on each engine. A fresh clone with the terminal tools passed 86 Node tests and produced exactly the same 195 deployed files at each of the two build paths as the tested game. [Measurements and limitations](QA-1.1.md) distinguish emulation from physical device testing.
