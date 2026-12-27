# Open course format v1

A `.ngputt.json` file is UTF‑8 JSON. Single holes and ordered playlists use the same envelope. Read the [schema](ngputt.schema.json) or start from [Tylösand](../public/holes/tylosand.ngputt.json), [Krabi](../public/holes/krabi.ngputt.json) or the [nine-hole tour](../public/examples/world-tour.ngputt.json). A minimal complete example follows.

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
| `water`, `sand` | Centred, rotated rectangles. Water is a hazard and sand increases rolling loss. Match the desired surface height. |
| `decor` | One of the built-in scenery types. Visual only, with no ball collision. |

Add rail bits to set `walls`. Left is 1, right 2, entrance 4 and exit 8. For example, 3 keeps both longitudinal sides and leaves the ends open. On the round green, the two sides control the two halves of its arc and 4 closes the remaining entrance. Surface choices are `felt`, `wood`, `stone`, `sand` and `rough`. Border trim is `wood`, `brass`, `stone` or `rubber`. A shelter value of 1 blocks wind on that surface.

Select one of nine places. Wind is in m/s, bearing follows yaw, and gust scales the seeded variation. Daylight and gust are fractions from 0 to 1. Cycle enables changing light. Vegetation and lights range from 0 to 2. Colours are opaque six-digit hex values.

## Import, editing and verification

- The [reader](../src/course/format.ts) enforces 2 MiB, 1–27 ordered holes, 0–240 parts per hole, unique part IDs within a hole, names of up to 64 characters, known types, finite bounded numbers and exact field lists. It rejects unknown versions, code-like strings and remote resource references. Files are parsed solely as data. The schema describes structural checks. Additional safety, uniqueness and geometry checks run in the application.
- Coordinates are bounded to ±80 m horizontally and −8 to 24 m vertically. Studio checks the overall playing area against 130 × 130 m. A legal file can contain an unfinished draft. Fix missing markers, invalid dimensions and other blocking issues before play. Warnings about a possible gap allow manual testing.
- Each import creates fresh local identities. A playlist preserves order and snapshots. Automatic local saves retain up to 18 previous versions per hole. Rounds retain their own revisions.
- A local verification stores a successful playtest with seed, player, timestamp, commands and a signature of relevant geometry and conditions. The commands must complete the hole again under the same solver. Geometry and weather edits invalidate this proof. Renaming and decorative changes can preserve it. Exports contain only course data. Imported designs must be verified locally.
