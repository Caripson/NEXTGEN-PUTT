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
