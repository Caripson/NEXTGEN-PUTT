# Open course format v1

A `.ngputt.json` file is UTF‑8 JSON. Single holes and ordered playlists use the same envelope. Read the [schema](ngputt.schema.json) or start from [Tylösand](../public/holes/tylosand.ngputt.json), [Krabi](../public/holes/krabi.ngputt.json), the [four-hole Kust till kust](../public/examples/kust-till-kust.ngputt.json), the [original nine](../public/examples/world-tour.ngputt.json), [Expedition](../public/examples/expedition.ngputt.json) or [all 18](../public/examples/grand-tour.ngputt.json). The game version and file version are separate. NEXTGEN PUTT 1.3 reads the original v1 files and holes saved in 1.1 and 1.2. The added object names, environment names and optional fields require a reader that knows them. Older readers reject unknown names. A minimal complete example follows.

```json
{
  "format": "ngputt",
  "version": 1,
  "name": "First light",
  "holes": [{
    "id": "first-light",
    "revision": 1,
    "name": "First light",
    "par": 2,
    "conditions": {
      "place": "tylosand",
      "daylight": 0.9,
      "cycle": false,
      "wind": 0,
      "bearing": 0,
      "gust": 0,
      "vegetation": 1,
      "lights": 1,
      "turf": "#33936b",
      "border": "wood"
    },
    "parts": [
      {"id":"start","kind":"tee","x":0,"y":0,"z":0,"yaw":0},
      {"id":"lane","kind":"straight","x":0,"y":0,"z":1,"yaw":0,"length":8,"width":2.4,"walls":15},
      {"id":"end","kind":"cup","x":0,"y":0,"z":-6,"yaw":0}
    ]
  }]
}
```

## Geometry

All dimensions are metres. Positive X is right, positive Y up, forward is negative Z. Yaw is clockwise in degrees from forward. For a lane use its rear centre on the playing surface as origin. Defaults for each kind come from `part()` in [model.ts](../src/course/model.ts). [geometry.ts](../src/course/geometry.ts) resolves defaults and produces the surface triangles, rails, animation and sockets used throughout the game.

| Parts | Meaning |
| --- | --- |
| `tee`, `cup` | Centre of the marker at floor height. Tee yaw is the initial aim. Use one of each on flat, dry track. On an overpass the pocket stays within its 0.16 m deck. Leave more than 0.27 m between the playing surfaces for a 0.11 m ball to clear the underside. |
| `straight`, `bridge`, `landing` | Lane with width, length and optional linear rise. Use Y to create separate layers. A landing marks the far side of a jump. |
| `curve`, `bank` | Signed turn in degrees, length along the centre arc. The bank value is a cross slope that fades in and out. |
| `hill`, `ramp` | Hill adds height times sin²(πt). A ramp uses rise times t², where t runs from the entrance to the exit. |
| `cross`, `fork` | Crossroads and T-junction. Length is the full span. Mirror swaps the fork branch. |
| `green` | Centred disc. Width gives its diameter. Turn sets the outer rail arc centred on yaw. The socket spans its open chord. |
| `tunnel` | A lane with a roof and shelter. Height sets clearance. |
| `rail` | Centred segment running in yaw direction. Length, height and trim determine its shape and response. |
| `gate`, `rotor` | A gate spans the lane perpendicular to yaw, a rotor sweeps horizontally. Speed and phase use degrees per second and degrees. A gate with zero speed is open between its posts. |
| `turnstile` | Two perpendicular arms of the same length rotating around the centre. Speed is in degrees per second, phase in degrees. |
| `slider` | Guard moving across the lane, perpendicular to yaw. Width is the full centre travel, length the centre-to-centre span of the bar. The horizontal offset is half the travel times the sine of the phase. |
| `bumper`, `wedge` | Round bumper with diameter given by width, or triangular cushioned rail pointing in yaw direction. Both use the selected trim. |
| `cave`, `castleGate`, `pyramidGate` | Passage on top of existing track. Width is the clear span between jambs and height the centre clearance. The cave has a curved roof. The shared [profile](../src/course/obstacles.ts) defines the height at each section. |
| `shutters` | Paired sliding leaves of length `length`. At phase 0 the opening is closed. At 180° it reaches the full `width`. |
| `pendulum` | Clear width between posts and pivot height above deck. At phase 0 the bob is at its lowest point. The rod and bob both collide. |
| `orbit` | Moving post. The default ellipse spans `width` across and `length` along the track. `height` determines the collision radius. A drawn route replaces the ellipse. |
| `contour` | A playable triangulated area with optional hills. Each edge can have a rail. |
| `water`, `sand`, `inlay` | Rotated rectangle or custom outline. Water is a hazard, sand slows rolling and an inlay applies its `surface` to an existing deck. |
| `island` | Terrain for scenery. Set `mount` to `auto`, `sand`, `rock` or `moss`. Use `edgeWidth` for the shore in metres. Only playable decks support a ball. |
| `decor` | Choose `decor` from the [object catalogue](../src/course/objects.ts), for example `palm`, `pyramid` or `waterfall`. These objects have no ball collision. |

Add rail bits to set `walls`. Left is 1, right 2, entrance 4 and exit 8. For example, 3 keeps both longitudinal sides and leaves the ends open. On the round green, the two sides control the two halves of its arc and 4 closes the remaining entrance. Surface choices are `felt`, `wood`, `stone`, `sand` and `rough`. Border trim is `wood`, `brass`, `stone` or `rubber`. A shelter value of 1 blocks wind on that surface.

Choose any of the [18 landscapes](../src/course/model.ts) in `conditions.place`. The original nine use their IDs. The second nine use `bagan`, `waitomo`, `bled`, `lofoten`, `tokyo`, `giza`, `cenote`, `highlands` and `rio` in playing order. Landscape, hole ID and playlist position are independent. Wind is in m/s, bearing follows yaw, and gust scales the seeded variation. Daylight and gust are fractions from 0 to 1. Cycle enables changing light. Vegetation and lights range from 0 to 2. Colours are opaque six-digit hex values.

The optional `conditions.weather` field accepts `clear`, `mist`, `rain`, `snow`, `petals`, `fireflies`, `dust` and `spray`. Omit it for [local weather](../src/course/weather.ts). That gives Tokyo a light shower, Giza, Bagan and Wadi Rum windblown dust, and Krabi, Tylösand and Vík sea spray. Kyoto sheds petals if vegetation is enabled, even in mist. Choose `clear` explicitly to disable the local effect. Weather changes the light, surface appearance and soundscape. Reduced motion suppresses the moving particles. GPU preferences are local to the person playing the file. The [airborne details](../src/render/particles/local.ts) and [celebration colours](../src/render/particles/festival.ts) follow the place.

Set `conditions.petalDrag` to `true` to let petals settle on exposed, level felt and [slow a rolling ball](PHYSICS.md#units-and-integration). Studio shows **Petals slow the ball** under **Atmosphere** when petals are active. Choose **Falling petals** in any landscape or use Kyoto’s local weather with vegetation enabled. [Bamboo Split](../public/holes/kyoto.ngputt.json) enables this option from revision 2. Omit the field or set it to `false` to keep petals purely decorative.

Use optional `conditions.sky` with `mode` set to `local`, `moon`, `polar` or `meteor`. The optional `azimuth` sets the bearing from −180 to 180 degrees. Omit it to use the local composition. Lunar `phase` runs from 0 to 1 with a full moon at 0.5. Select a local HDR sky with `panorama` set to `cumulus`, `rays` or `glow`. Omit it for the default sky of the chosen place. This field never accepts a URL. Wind and its bearing remain separate.

The twelve additional scenery keys are `stupa`, `balloon`, `glowArch`, `stalagmite`, `chapel`, `larch`, `rorbu`, `iceberg`, `radioTower`, `neonSign`, `skyTrain` and `cableCar`. They are standard `decor` parts. Only the editor chooses an initial clearance for aerial vehicles. Their saved Y coordinate is absolute. Each brush stroke exports ordinary editable objects.

A `waterfall` uses the part's position, height, rotation and mirror flag. Its [outlet](../src/course/plunge.ts) can lower an automatically generated bank at the plunge pool. It never cuts a playable lane. To put water across a lane, place a separate `water` part.

[Dry ground](../src/course/shore.ts) below the lowest playing surface determines contact sound, particles and visible stopping height for an out-of-bounds shot. The one-stroke penalty and return position are identical for land and water. Decorative banks do not enter collision or path planning. A `sand` patch painted on a playable surface remains in play.

### Drawn surfaces

The [outline](../src/course/contour.ts) is a simple loop of 3–48 `{x,z}` vertices in the part's local rectangle. Both coordinates are fractions in [−0.5, 0.5] scaled by width and length. At yaw zero, positive X is right and negative Z is forward. Do not repeat the first point. Only a `contour` can set `rail: true` on a vertex. It affects the edge to the next vertex, including the last edge back to the start. A tangent connection opens that edge in both the scene and the solver.

A `contour` or `island` can have up to six `mounds`. Each has a centre `x,z` strictly inside the outline, a radius of 0.1–10 m and a signed height of −3 to 3 m. The [effective radius](../src/course/contour.ts) stays inside the perimeter. The height is limited to 70% of that radius. The surface joins the flat rim with zero slope. `island` terrain fits below lane undersides and leaves jump corridors clear.

A patch of `water`, `sand` or `inlay` may set `drape: true`. The editor selects a host at the patch height and clips the paint to that deck. One stroke crossing a seam can produce multiple parts. The last matching patch at the ball's level wins. A bridge does not change the surface below it. See [Lotusdammen](examples/lotusdammen.ngputt.json).

### Motion, lights and layers

A moving post, koi or butterfly may include a [route](../src/course/motion.ts). Pin coordinates use local **metres**, unlike outline fractions. X and Z each fit within ±4 m. Use 2–12 pins for return travel or 3–12 for a loop. Consecutive points are at least 6 cm apart. The summed straight segments including the return or closing segment are at most 12 m. Each optional `hold` is a percentage of one cycle. The total must fit within 40%. A return journey splits the hold at an interior point between the two visits.

```json
{
  "id": "keeper", "kind": "orbit", "x": 0, "y": 0, "z": -2, "yaw": 0,
  "width": 1.6, "length": 1, "height": 0.28, "speed": 90, "phase": 0,
  "route": {
    "loop": false,
    "pins": [{"x": -0.8, "z": 0, "hold": 8}, {"x": 0, "z": -0.4}, {"x": 0.8, "z": 0}]
  }
}
```

Set `speed` in degrees per second, including negative values for reverse motion, and `phase` in degrees. The [kinematics](../src/course/kinematics.ts) module gives the mesh, obstacle timing panel and solver the same position and velocity at a given phase. The [Pendelbron example](examples/pendelbron.ngputt.json) combines three independent mechanisms.

A `spotlight` decoration can store `lamp` with horizontal `distance` (0.05–24 m), target `rise` relative to the base (±12 m), `radius` (0.12–12 m) and `intensity` (0–3). Its yaw aims the light. The screen preview uses a bounded set of local light sources.

Parts may have a shared `layer` name of up to 36 characters and a boolean `locked`. Hiding layers in the editor is temporary. Neither field changes ball motion. Brush strokes, route sketches and building kits save ordinary parts. Imported files require no drawing history or user library.

Scenery accepts an optional `mount`. Use `auto` to choose a base outside the track, `sand`, `plinth` or `pier` for a specific base, and `none` for a bare model. Omitting `mount` keeps legacy anchors. A brush stroke creates ordinary `decor` parts with distinct IDs, heights and yaw angles. It introduces no script or generator into the file. The examples below are individual entries for the parts array.

```json
[
  { "id": "tree", "kind": "decor", "decor": "palm", "mount": "sand", "height": 3.9, "x": -3.1, "y": 0, "z": -2, "yaw": 11 },
  { "id": "tomb", "kind": "decor", "decor": "pyramid", "height": 4, "mount": "plinth", "x": 6, "y": 0, "z": -7, "yaw": 10 },
  { "id": "arch", "kind": "cave", "width": 1.5, "height": 1.2, "length": 2.4, "x": 0, "y": 0, "z": -3, "yaw": 0 }
]
```

Open [Temple of the Sun](../public/examples/temple.ngputt.json), [Crystal Lagoon](../public/examples/lagoon.ngputt.json) or [The Sea Keep](../public/examples/keep.ngputt.json) for complete data. See the [extension guide](EXTENDING.md) for a headless check.

## Share links

[Share link](../src/storage/link.ts) serialises a compact file in the URL fragment. `#course=1g.` carries gzip data and `#course=1u.` carries raw UTF-8. Both use unpadded base64url. The sender checks the entire URL against 16,384 characters. The reader bounds the fragment to the same limit and caps decoded data at 96 KiB and 480 parts in total. Both sides use the file importer. Use an ordinary file for larger courses and apps that truncate long links.

Anyone with the URL can read the hole and layer names and pass on a copy. The link encodes a snapshot. Later changes stay local. Players, scores, local verification and replay history stay on the original device. The recipient can preview without saving, then play, save or edit.

## Import, editing and verification

- The [reader](../src/course/format.ts) enforces 2 MiB, 1–27 ordered holes, 0–240 parts per hole, unique part IDs within a hole, names of up to 64 characters, known types, finite bounded numbers and exact field lists. It rejects unknown versions, code-like strings and remote resource references. Files are parsed solely as data. The schema describes structural checks. Additional safety, uniqueness and geometry checks run in the application.
- Coordinates are bounded to ±80 m horizontally and −8 to 24 m vertically. Studio checks the overall playing area against 130 × 130 m. A legal file can contain an unfinished draft. Fix missing markers, invalid dimensions and other blocking issues before play. Warnings about a possible gap allow manual testing.
- Each import creates fresh local identities. A playlist preserves order and snapshots. Automatic local saves retain up to 18 previous versions per hole. Rounds retain their own revisions.
- Repeating a hole in a list is allowed. Each entry contains an entire hole. Editing one occurrence leaves the other occurrences alone. The [round builder](ROUND.md) stores its draft status and selection in the local database. The exported envelope carries just the four fields shown above.
- A local verification stores a successful playtest with seed, player, timestamp, commands and a signature of relevant geometry and conditions. The commands must complete the hole again under the same solver. Geometry and weather edits invalidate this proof. Renaming and decorative changes can preserve it. Exports contain only course data. Imported designs must be verified locally.
