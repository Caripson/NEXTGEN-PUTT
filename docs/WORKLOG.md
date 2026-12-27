# NEXTGEN PUTT · Work log

1. **First putt** — play Last Light on mouse and touch, bank, splash, sink and replay.
2. **Build and play** — use shared parts for Tylösand, copy Krabi, edit, save and round-trip both.
3. **Local competition** — exercise six CPU levels, mixed play, turn order and crash recovery.
4. **World Tour** — solve nine holes, review the environments and sound, replay and challenge.
5. **Release** — clean install, production tests at both base paths, licences, measurements and live verification.

## Foundation

Started in an empty workspace with independent history. Confirmed Caripson ownership, empty public remote, no fork. All game assets will be built here from source.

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
