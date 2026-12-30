# Contributing to NEXTGEN PUTT

Use Node.js 22 (22.13+) or 24+ with npm. Run `npm ci`, then `npm run dev`. Keep game code, courses, art, sound and generators original and available under the project's [GNU GPL version 3 only](LICENSE) (GPL-3.0-only). Keep runtime dependencies MIT-licensed and preserve their copyright notices. Include source for procedural work, update `tools/notices.ts` and regenerate notices with `npm run notices` when dependencies change. Keep the game fully static and self-contained.

## Build a first hole

To add a playable example without editing code, drop a single verified hole export into `docs/examples/`, for instance `my-course.ngputt.json`. Restart Vite. At `/#bonus`, check its match and edit links and compare the download with your file. Optionally add the card by running `ONLY=bonus-my-course npm run postcards`. See [the module guide](docs/EXTENDING.md) for filenames, installation and the separate steps to contribute a World Tour hole.

For a walkthrough with screenshots and ten example holes, see the [Swedish Studio guide](docs/STUDIO.md). The [module guide](docs/EXTENDING.md) shows how to add a model, obstacle or landscape. Check an export with `npm run holecheck -- public/examples/temple.ngputt.json --seed 1 --shot 1.04 0.49 0`.

1. Open [Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio), choose **First putt** under templates and give it a name. For a remix, choose **World Tour**, then **Remix** on an original. Copies get their own local identity.
2. Select the cup and drag it onto a different flat spot. Pick a rail or obstacle from the visual parts tray. Move it away from both markers. Select an existing part to edit dimensions, surface or rails. Drag an open end near a socket to align direction and height. Inspect the result in 3D.
3. Choose location, light, wind and par. A gate with nonzero speed has rotating blades. Leave the launch edge of a jump open and place a landing piece across the gap.
4. Select any validation warning to locate it. Use **Playtest** or **AI playtest**, then return with the same selection and history. Review the last trace and adjust. Only a recorded completion replayed through the solver verifies the current design. Changes to play conditions or geometry require another test.
5. Export the hole. Import it again in Studio to check the file. To share several holes in order, pick a playlist in Local Match, add holes and use the export button. Imports create new local entries. Keep exported copies when moving between devices.

See [the workshop guide](docs/WORKSHOP.md) for freehand paths, custom outlines, planting, motion, links and the shot map. Use the same defaults and units as the existing editor. A routed obstacle must agree across the simulation, playback and editor. Test contact at the middle of its travel, near reversal and during a wait.

## Choose the module

- Add an object in `src/course/objects.ts`, the matching collection in `src/render/objects` and both language files. Search, placement, brush and export use the same catalogue. Attach collision geometry only through the course layer. Run `npm run courses` and `npm run previews`.
- Start a landscape in `studioPlaces`, then add a dynamic import, palette and material list to `src/render/environments.ts`. Check the audio, translations and postcard camera. Avoid changing the nine-hole tour for a new setting. See [visual asset sources and regeneration](art/materials/).
- The site has two Vite inputs. Keep the practice green and guide in `src/welcome` independent of the WebGL context, worker and round state. The two entries share the language preference. Use `import.meta.env.BASE_URL` for static paths.
- Include new portable domain modules in `tsconfig.core.json`. The type and module tests run the core with ES and worker types. Keep it independent of the DOM, React, Three and storage.

## Propose a hole or change the game

`main` is the only long-lived branch. Start from it, keep working branches short-lived and remove them after merging. Releases use version tags. The standalone Studio example and the original touch diagnostics are preserved under `archive/studio-1.1` and `archive/round-touch`.

For moving obstacles, use the same physical dimensions in the renderer, collision detection and [sweep check](src/course/sweep.ts). Keep the recorded endpoint for replays. Use `nextLie(simulation)` to plan the next stroke after a stop. A hazard or technical reset returns the player to the previous legal position.

- Small contributions can include an exported `.ngputt.json` and a description of its intended route, par, weather and shortcut. Refer to the [format guide](docs/COURSE_FORMAT.md) and [example playlist](public/examples/world-tour.ngputt.json). Confirm it is playable from a fresh import. Keep an unmodified nine-hole, par-27 tour.
- Official holes are authored in `tools/courses.ts` and `tools/expedition.ts`. Run `npm run courses` to reproduce the JSON files, ordered tour and schema. Add or adjust legal commands under `tests/fixtures` and verify them through `tests/tour.test.ts`. The computer player must discover routes from geometry, independently of those fixtures.
- Geometry lives in `src/course`. Rendering, simulation, editor sockets, guides and AI share it. Keep `src/simulation` and `src/rules` independent of React, WebGL and the DOM. Maintain English and Swedish strings together in `src/lang`.
- Keep location modules lazy, release resources on changes and check both phone orientations. The [physics notes](docs/PHYSICS.md) document solver assumptions. Record any new tolerances and reproduce reported shots with a seed and release tick.
- Run `npm run check`, inspect `git diff --check` and exercise changed UI flows in Chromium and WebKit using the [test guide](docs/PUBLISHING.md). Include the test results and a capture for visual changes in the pull request.
