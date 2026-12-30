# Simulation notes

The sphere model is local TypeScript, shared by live play, shot search, regression tests and incident recovery. A specialised solver keeps thin rails, layered decks, the cup lip and phase-dependent windmill blades available to a worker without creating a graphics context or an entire rigid-body world.

## Units and integration

+X points east, +Y up, and −Z north. Yaw is clockwise from north in degrees. Positions and speeds use metres and seconds. A ball centre sits 0.055 m above a level floor. The opening radius is 0.161 m. Both dimensions are deliberately scaled for legibility on a small screen. All players use the same sphere.

The clock runs at 120 Hz. Fast shots subdivide each tick to target a step shorter than 0.48 radii. A shot records aim, normalised power, the release tick, starting pose and a reproducible seed. A full-power putt launches at 8.8 m/s.

Each track compiles to height planes over triangles and finite rail segments. A spatial grid indexes all vertical layers. Support is the highest surface the ball can reach from its current layer. Tangent speed is conserved on small changes of grade. The downslope acceleration uses the solid-sphere factor 5/7 with g = 9.81 m/s². Rolling resistance opposes motion. Wind only acts while the solver is running. Air drag tends towards the seeded wind velocity more strongly than the lateral drift on an exposed green. Shelter can remove all rolling drift.

| Surface | Flat deceleration (m/s²) | Normal restitution |
| --- | ---: | ---: |
| Felt | 1.04 | 0.21 |
| Wood | 0.78 | 0.32 |
| Stone | 0.62 | 0.39 |
| Sand | 4.70 | 0.04 |
| Rough | 2.55 | 0.105 |

With `conditions.petalDrag` enabled and petals active, the [solver](../src/simulation/petals.ts) uses a fixed seed to place landing sites on exposed, level felt at least 0.72 m from the tee and 0.48 m from the cup. A settled petal adds up to 0.25 m/s² of rolling resistance at its centre. The extra resistance falls to zero at 34 mm. Only the strongest contact counts where petals overlap.

Wind shapes the [flight](../src/render/particles/landings.ts). The simulation tick determines when each petal lands and lifts off. Reduced motion and disabled particles keep settled petals visible during play. [Regression tests](../tests/petal-drag.test.ts) check the contact timing, Worker result and recorded replay.

Wood, brass, stone and rubber rails return 74%, 88%, 78% and 93% of normal velocity respectively. Rolling angular velocity uses the local surface normal crossed with the tangent velocity, divided by the ball radius. It integrates into a unit quaternion used by live play and recorded highlights. Tangential loss depends on the impact. A rotating arm resolves impacts relative to its local velocity. A gate has two posts, an overhead lintel and four radial blades clipped at the current sphere height. The blade speed at the contact changes the outgoing velocity.

## Drawing, timing and contact

Live play and replay use the same fraction of a tick for the centre and the quaternion rotation. The rotation follows the shorter arc between samples. On a straight, level putt the ball turns once every 0.346 m. When both samples have ground contact, the renderer follows the local triangle across crests and dips within a quarter radius (13.75 mm) of the interpolated height. A takeoff, landing or cup entry retains the recorded path.

The deck and grass calculate the shadow from the ball centre, radius and sun direction. The classic ball carries a flag, an alignment mark and two side dots. With motion blur enabled, a short exposure follows the rotation of the paint and dimples. Slow playback shortens that exposure. Pause and reduced motion show the exact pose. These presentation steps leave the recorded samples and the multiplayer simulation unchanged.

[Ball pull](../src/input/pull.ts) reads the projected ball and uses the available screen space along the drag. After a neutral 9 px, power is the clamped fraction of available travel raised to 1.39. Values below 1% leave the gesture unarmed. The ball follows the drag visually. Its physical lie stays fixed until a valid release commits one ordinary shot command. This keeps the recorded start independent of both resolution and finger travel.

The shot camera uses downward travel for strength. Both higher views use radial travel. At pointer down, [the camera](../src/render/camera.ts) projects local east and north on the supporting plane, including its slope. The inverse of this two-column screen basis maps the reversed pointer vector to a course bearing. One scalar clips the visual displacement against the viewport, preserving its direction. Swipe sensitivity applies only to gestures on the ground. The first guide samples run at ball-centre height to avoid parallax. The opening camera bearing is held through release.

A [drawn green](../src/course/contour.ts) uses a constrained perimeter triangulation. Interior sample rings follow the crest, maximum gradient and foot of each mound. The collision planes and the rendered track share these vertices. An open edge omits exactly the corresponding rail segment. The last matching paint patch at the ball's level determines the material. Decorative terrain is kept below the lane and outside the collision mesh.

[Moving obstacles](../src/course/kinematics.ts) use phase in degrees and signed speed in degrees per second. The paired shutters translate in opposite directions. A pendulum has a spherical bob and capsule rod. Its surface velocity scales with distance from the pivot. A travelling bumper follows an ellipse or the author's cubic path. The path solver divides the cycle between travel and dwell. A derivative bound limits the step while the bumper is moving. Both collision and display sample the same phase.

[Shot map](../src/editor/spread.ts) evaluates an array of 9 × 9 possible releases with a common lie and seed. It compares direction, power and delay in pairs. A second worker runs the normal simulation for each cell. The timing ruler reports clearance at a selected line. Shot analysis also accounts for the ball's travel time to the obstacle. Neither diagnostic awards a verified finish.

## Cup and recovery

Inside the opening the floor no longer supports the centre. Gravity and contact with the circular lip in the radial/vertical plane determine whether a ball falls in, circles, rebounds or crosses the opening. Below the lip, the inner cylinder confines the ball. The pocket sits entirely inside the 0.16 m deck. A single terminal event occurs once a ball that entered from above has sunk more than 0.094 m below the lip. The same horizontal position on a lower level cannot score. The inside of a cup on a low green stays dry below the waterline. There is no attraction term. One regression changes the same grazing shot from 44.6% to 44.7% power. The slower ball travels about 331° around the rim before dropping. The faster one escapes.

On slopes below 0.58 m/s the rolling model blends towards static resistance. The multiplier approaches 1.18 at rest when gravity along the slope reaches the rolling resistance. It fades quadratically with speed and leaves level runout unchanged. If a grounded ball stays below 0.05 m/s for 90 successive ticks more than 0.4 m from the cup, it rests in place. The [six recorded cases](../tests/fixtures/rollout.json) previously crept along a rail until the time limit.

A water surface or off-course fall costs the stroke plus one penalty. After 18 simulated seconds, three consecutive seconds of very little displacement or a numerical fault, return the ball to its pre-shot location without a penalty stroke. A stopped ball is inert until the next command. The presentation flag lifts from the cup at close range and has no collision.

### Landfall at the edge

A `sand` surface on the lane uses its own rolling resistance. A ball on an out-of-play beach has already missed the lane. [Shore profiles](../src/course/shore.ts) supply the rendered dunes, beach and island heights. [Landfall](../src/replay/immersion.ts) records the first downward crossing of dry ground under the lowest playing surface, with a frame index and impact energy. From that instant the view and the recording use the dry event, a short drift of grit and the material-specific rest height. An authored pond still takes precedence.

For reproducible scores the simulation continues to its loss plane. Its internal `water` outcome covers all out-of-play falls. The live sound, wake, penalty label and stored clip use the earlier dry event when present. This keeps plant and island edits out of pathfinding and shot timing. The [tests](../tests/shore.test.ts) compare an unchanged putt with and without a shore below it and check the line of sight over the deck.

### Free relief from moving obstacles

The course compiler stores the maximum reach of each moving part. Courses with four or more movers also index these bounds in 1.5 m cells. An impulse that displaces the ball resumes the scan over the remaining obstacles in file order. The broad phase never changes the steps per second or the order of contacts. [The comparison on a dense course](../tests/relief.test.ts) checks complete shots and safe positions against the same geometry with the index disabled.

Moving bodies use their actual pose and velocity at each substep. When a ball comes to rest, the [sweep check](../src/course/sweep.ts) tests whether the ball would overlap a moving body at any point in its cycle. Rotors sweep a disc, sliding bars cover a line segment with round ends, and windmills and pendulums are tested at the ball's height. For an orbit, an upper bound on the curve's second derivative limits chord error to 2 mm. The centre of the loop stays playable. A separate deck above or below the obstacle stays independent.

If the endpoint is in the sweep or within 3 mm of it, the player receives a free drop at the last grounded sample along the stroke with a full ball radius of extra clearance. Only the shot counts. The recorded motion ends at the physical stop. Use `nextLie(simulation)` for the next command in a match, CPU search or Studio verification. A legacy save without samples searches for the nearest clear point on the same connected surface and falls back to the tee if necessary. See [the handoff regression](../tests/relief.test.ts).

## Reproducibility

Run `npm test`. In a single runtime the regression tolerance for the same commands at 30, 60 and 120 fps is zero for simulation state, scores and the ordered event log. The analytic flat stopping test allows 3 cm for time discretisation. Cross-engine floating point differences can change a marginal lip or collision, so visual replays sample the actual timeline.
