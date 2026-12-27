# Contributing to NEXTGEN PUTT

Use Node.js 22 (22.13+) or 24+ with npm. Run `npm ci`, then `npm run dev`. Keep game code, courses, art, sound and generators original and available under the project's [MIT licence](LICENSE). Keep runtime dependencies MIT-licensed. Include source for procedural work, update `tools/notices.ts` and regenerate notices with `npm run notices` when dependencies change. Keep the game fully static and self-contained.

## Build a first hole

For a walkthrough with screenshots and three playable files, see the [Swedish Studio guide](docs/STUDIO.md).

1. Open Course Studio, choose **First putt** under templates and give it a name. For a remix, choose **World Tour**, then **Remix** on an original. Copies get their own local identity.
2. Select the cup and drag it onto a different flat spot. Pick a rail or obstacle from the visual parts tray. Move it away from both markers. Select an existing part to edit dimensions, surface or rails. Drag an open end near a socket to align direction and height. Inspect the result in 3D.
3. Choose location, light, wind and par. A gate with nonzero speed has rotating blades. Leave the launch edge of a jump open and place a landing piece across the gap.
4. Select any validation warning to locate it. Use **Playtest** or **AI playtest**, then return with the same selection and history. Review the last trace and adjust. Only a recorded completion replayed through the solver verifies the current design. Changes to play conditions or geometry require another test.
5. Export the hole. Import it again in Studio to check the file. To share several holes in order, pick a playlist in Local Match, add holes and use the export button. Imports create new local entries. Keep exported copies when moving between devices.

## Propose a hole or change the game

- Small contributions can include an exported `.ngputt.json` and a description of its intended route, par, weather and shortcut. Refer to the [format guide](docs/COURSE_FORMAT.md) and [example playlist](public/examples/world-tour.ngputt.json). Confirm it is playable from a fresh import. Keep an unmodified nine-hole, par-27 tour.
- Official holes are authored in `tools/courses.ts`. Run `npm run courses` to reproduce the JSON files, ordered tour and schema. Add or adjust legal commands under `tests/fixtures` and verify them through `tests/tour.test.ts`. The computer player must discover routes from geometry, independently of those fixtures.
- Geometry lives in `src/course`. Rendering, simulation, editor sockets, guides and AI share it. Keep `src/simulation` and `src/rules` independent of React, WebGL and the DOM. Maintain English and Swedish strings together in `src/lang`.
- Keep location modules lazy, release resources on changes and check both phone orientations. The [physics notes](docs/PHYSICS.md) document solver assumptions. Record any new tolerances and reproduce reported shots with a seed and release tick.
- Run `npm run check`, inspect `git diff --check` and exercise changed UI flows in Chromium and WebKit using the [test guide](docs/PUBLISHING.md). Include the test results and a capture for visual changes in the pull request.
