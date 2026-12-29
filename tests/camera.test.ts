import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cellAt, compile, contains, DECK, planeY, R } from '../src/course/geometry'
import {
  blend,
  distance,
  part,
  tourPlaces,
  expeditionIds,
  originalIds,
  point,
  type Point,
} from '../src/course/model'
import { Rig, ceilingHeight, cupView, midPoint, type CameraState } from '../src/render/camera'
import { clearFoundation, groundShift, terraces } from '../src/render/clearance'
import { v3 } from '../src/render/art'
import { launch, nextLie, startBall, step } from '../src/simulation/physics'
import { shotSeed } from '../src/simulation/world'
import { Flight } from '../src/replay/flight'
import { obstructed } from './framing'
import { validate } from '../src/course/validate'
import { Draft } from '../src/editor/draft'
import { Studio } from '../src/editor/studio'
import type { World } from '../src/render/world'
import { playableArea, type HudGeometry } from '../src/render/framing'
import { lane, original } from './helpers'
import fixture from './fixtures/tour.json'
import expedition from './fixtures/expedition.json'

const state = (focus: Point, yaw = 0): CameraState => ({
  focus,
  yaw,
  mode: 'shot',
  pitch: 0,
  zoom: 1,
  locked: false,
  reduced: false,
  seconds: 0,
})
const views = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [820, 1180],
]
test('Every original fits an overview and a straight down view, including the flag', () => {
  for (const id of originalIds) {
    const c = compile(original(id))
    for (const [w, h] of views)
      for (const mode of ['overview', 'top'] as const) {
        const rig = new Rig()
        const frame = state(midPoint(c), mode === 'overview' ? 19 : 0)
        rig.update(c, { ...frame, mode }, 1 / 60, w, h)
        for (const q of [...c.faces.flatMap((f) => [f.a, f.b, f.c]), { ...c.cup, y: c.cup.y + 1.97 }]) {
          const p = v3(q).project(rig.camera)
          assert.ok(Math.abs(p.x) < 0.8 && Math.abs(p.y) < 0.74 && p.z < 1, `${id} ${mode} ${w}×${h}`)
        }
      }
  }
})
test('Tall phone shots leave room to see the banks while keeping a finger-sized ball', () => {
  for (const id of originalIds) {
    const c = compile(original(id)),
      rig = new Rig()
    const ball = startBall(c)
    for (const [w, h] of [
      [390, 844],
      [375, 812],
      [430, 932],
    ]) {
      rig.reset()
      rig.update(c, state(ball, c.tee.yaw), 0, w, h)
      const cone = (2 * Math.atan((Math.tan((rig.camera.fov * Math.PI) / 360) * w) / h) * 180) / Math.PI
      assert.ok(cone > 39 && cone < 43, id + ' FOV ' + cone)
      const grip = rig.ballHandle(ball, c.tee.yaw, w, h)!
      assert.ok(
        grip.radius >= 0.023 * h && grip.radius <= 0.029 * h,
        id + ' visible radius ' + grip.radius,
      )
      assert.ok(grip.y > 0.6 * h && grip.y < 0.63 * h)
    }
  }
})
test('Charging freezes projection and camera pose. A low tunnel shortens the boom', () => {
  const c = lane({ kind: 'tunnel', height: 0.77 })
  const rig = new Rig(),
    frame = state(point(0, R, -5))
  rig.update(c, frame, 1 / 60, 1280, 720)
  assert.ok(rig.camera.position.y > R + 0.04 && rig.camera.position.y < 0.77 - DECK)
  const pose = rig.camera.matrixWorld.clone(),
    projection = rig.camera.projectionMatrix.clone()
  rig.update(c, { ...frame, locked: true, yaw: 110, pitch: 0.7, zoom: 2 }, 1, 1280, 720)
  assert.deepEqual(rig.camera.matrixWorld, pose)
  assert.deepEqual(rig.camera.projectionMatrix, projection)
  const bridge = lane({}, [{ ...part('bridge', 'upper', -3, -6, 0.94, 90), length: 6, width: 4 }])
  rig.update(bridge, frame, 1 / 60, 1280, 720)
  assert.ok(rig.camera.position.y < 0.94 - DECK)
})

test('The final damped sightline stays under an elevated deck and follows its slope', () => {
  const deck = { ...part('bridge', 'ceiling', -2, -5.27, 0.82, 90), length: 4, width: 1.04, rise: 0.42 }
  const course = lane({}, [deck])
  const ball = point(0, R, -5.9)
  const high = point(0, 2.4, -3.96)
  const lowered = ceilingHeight(course, ball, high)
  assert.ok(lowered > R && lowered < high.y)
  for (let j = 1; j <= 144; j++) {
    const q = blend(ball, { ...high, y: lowered }, j / 144)
    for (const f of cellAt(course, q.x, q.z)?.faces ?? []) {
      if (f.owner.id === 'ceiling' && contains(f, q.x, q.z))
        assert.ok(q.y <= planeY(f, q.x, q.z) - DECK - 0.05)
    }
  }
  assert.equal(ceilingHeight(course, { ...ball, y: 1.3 }, high), high.y)
  assert.equal(ceilingHeight(course, ball, { ...high, y: 0.41 }), 0.41)
})

test('All saved routes keep the moving ball in shot through rebounds, inclines and crossings', () => {
  let samples = 0
  const tours = [
    ...fixture.routes.map((run) => ({ ...run, id: tourPlaces[run.index], seed: fixture.seed })),
    ...expedition.routes.map((run) => {
      const index = expeditionIds.findIndex((id) => id === run.id)
      return { ...run, index, id: expeditionIds[index], seed: expedition.seed }
    }),
  ]
  for (const { route, index, id, shots, seed } of tours) {
    const c = compile(original(id))
    for (const [w, h] of views.slice(0, 2))
      for (const [fps, chase] of [
        [30, false],
        [60, false],
        [30, true],
        [60, true],
        [120, true],
      ] as const) {
        let ball = startBall(c)
        for (const [stroke, command] of shots.entries()) {
          const sim = launch(c, ball, command, shotSeed(seed, index, stroke))
          const rig = new Rig()
          let near = false
          const track = new Flight()
          track.write(0, sim.ball)
          while (sim.outcome === 'moving') {
            const b = sim.ball
            near = sim.age > 32 && cupView(near, distance(b, c.cup), Math.hypot(b.vx, b.vz))
            rig.update(
              c,
              {
                ...state(b, command.yaw),
                mode: near ? 'cup' : 'shot',
                chase: chase ? { track, cursor: sim.age } : undefined,
              },
              1 / fps,
              w,
              h,
            )
            const p = v3(b).project(rig.camera)
            const tag = `${route} ${w} ${fps} fps tick ${sim.tick} ${chase ? 'chase' : 'straight'}`
            assert.ok(Math.abs(p.x) < 0.74 && Math.abs(p.y) < 0.76 && p.z > 0 && p.z < 1, tag)
            // Once below the rim the ball should disappear. Until then check each
            // intervening surface layer in the camera's ray back to the player.
            if (distance(b, c.cup) > 0.19 || b.y > c.cup.y + 0.01) {
              for (let i = 1; i < 32; i++) {
                const q = blend(rig.camera.position, b, i / 32)
                for (const f of cellAt(c, q.x, q.z)?.faces ?? []) {
                  if (!contains(f, q.x, q.z)) continue
                  const y = planeY(f, q.x, q.z)
                  assert.ok(q.y >= y || q.y <= y - DECK, tag + ' hidden by ' + f.owner.id)
                }
              }
            }
            samples++
            for (let sub = 0; sub < 120 / fps && sim.outcome === 'moving'; sub++) {
              step(c, sim)
              track.write(sim.age, sim.ball)
            }
          }
          ball = nextLie(sim)
        }
      }
  }
  assert.ok(samples > 20000)
})

test('The edge indicator uses the current camera and disappears when the cup is in view', () => {
  const rig = new Rig()
  for (const [w, h] of views) {
    const c = compile(original('krabi')),
      b = startBall(c)
    for (const [yaw, side] of [
      [0, 0],
      [103, -1],
      [-105, 1],
      [176, -1],
      [-178, 1],
    ]) {
      rig.reset()
      rig.update(c, state(b, yaw), 1 / 60, w, h)
      assert.equal(rig.cupSide(c, b, yaw), side)
    }
  }
})

test('Generated land and skyline foundations leave a lower playing layer unobstructed', () => {
  for (const name of tourPlaces) {
    const c = compile(original(name))
    assert.equal(groundShift(c, -0.24), 0, name)
  }
  const h = original('singapore')
  const roof = h.parts.find((p) => p.kind === 'straight')!
  assert.equal(clearFoundation(compile(h), roof), true)
  h.parts.push({ ...part('straight', 'basement', roof.x - 3, roof.z - 1, -0.87, 90), length: 6 })
  const c = compile(h)
  assert.equal(clearFoundation(c, roof), false)
  for (const height of [-0.24, -0.397, -0.39]) assert.ok(groundShift(c, height) + height < -0.87 - DECK)
})

test('Narrow portrait framing keeps both markers clear of the HUD, including mirrored power', () => {
  // CSS-pixel envelopes from the compact WebKit view. A height near 450 used
  // to put the Krabi tee directly behind the power dial in the top view.
  const hud: HudGeometry = {
    width: 320,
    height: 568,
    boxes: [
      { left: 16, right: 168, top: 16, bottom: 74, group: 'header' },
      { left: 16, right: 130, top: 83, bottom: 121, group: 'header' },
      { left: 210, right: 304, top: 16, bottom: 60, group: 'header' },
      { left: 260, right: 304, top: 70, bottom: 114, group: 'header' },
      { left: 16, right: 131, top: 405, bottom: 484, group: 'side' },
      { left: 160, right: 304, top: 342, bottom: 496, group: 'side' },
      { left: 70, right: 250, top: 504, bottom: 552, group: 'footer' },
    ],
  }
  for (const copy of [
    hud,
    {
      ...hud,
      boxes: hud.boxes.map((b) =>
        b.group === 'side' ? { ...b, left: hud.width - b.right, right: hud.width - b.left } : b,
      ),
    },
  ]) {
    for (const id of originalIds)
      for (const mode of ['shot', 'overview', 'top'] as const)
        assert.deepEqual(obstructed(id, mode, copy), [])
  }
})

test('A panel off the tee centre can still cover the ball on a short phone screen', () => {
  // At 390 × 685 the right-handed dial used to start below and to the
  // right of the projected centre. It clipped the lower arc of the ball.
  const hud: HudGeometry = { width: 390, height: 685, boxes: [] }
  const krabi = compile(original('krabi'))
  const ball = startBall(krabi)
  const rig = new Rig()
  rig.update(krabi, { ...state(ball), area: playableArea(hud) }, 0, hud.width, hud.height)
  const centre = rig.ballHandle(ball, 0, hud.width, hud.height)!
  const dial = { left: 198.5, right: 374, top: 423, bottom: 599, group: 'side' as const }
  assert.ok(dial.left > centre.x + 3 && dial.top > centre.y + 3)
  assert.ok(obstructed('krabi', 'shot', { ...hud, boxes: [dial] }).some((m) => m.includes('shot ball')))
  for (const id of originalIds) {
    for (const panel of [
      { ...dial, left: 225 },
      { ...dial, left: 16, right: 165 },
    ]) {
      assert.deepEqual(obstructed(id, 'shot', { ...hud, boxes: [panel] }), [])
    }
  }
})

test('The gallery checks the tee and cup of a supplied design against live overlays', () => {
  const subject = { ...lane().hole, name: 'South / north' }
  const screen = { width: 390, height: 844, boxes: [] }
  const cover = { left: 0, right: 390, top: 0, bottom: 844, group: 'test-cover' }
  for (const mode of ['shot', 'overview', 'top'] as const) {
    assert.deepEqual(obstructed(subject, mode, screen, []), [])
    const issues = obstructed(subject, mode, screen, [cover])
    assert.equal(issues.length, 2)
    for (const marker of ['cup', 'ball']) {
      assert.ok(
        issues.some(
          (issue) =>
            issue.startsWith(subject.name + ' ' + mode + ' ' + marker) &&
            issue.endsWith('covered by test-cover'),
        ),
      )
    }
  }
})

test('A 128 m custom fairway fits the phone inspector, overhead cameras and the open Studio drawer', () => {
  const width = 320,
    height = 568
  const area = playableArea({
    width,
    height,
    boxes: [
      { left: 16, right: 130, top: 83, bottom: 121, group: 'header' },
      { left: 160, right: 304, top: 342, bottom: 496, group: 'side' },
    ],
  })
  const workspace = { width, height, left: 0, right: width, top: 115, bottom: 294 }
  for (const across of [false, true]) {
    const h = original('tylosand')
    h.parts = [
      ...Array.from({ length: 8 }, (_, i) => {
        const f = 64 - i * 16
        return {
          ...part('straight', 'mat' + i, across ? -f : 0, across ? 0 : f, 0, across ? 90 : 0),
          length: 16,
        }
      }),
      part('tee', 'start', across ? -63 : 0, across ? 0 : 63, 0, across ? 90 : 0),
      part('cup', 'end', across ? 63 : 0, across ? 0 : -63),
    ]
    assert.deepEqual(validate(h), [])
    const draft = new Draft(h)
    const c = draft.course
    const studio = new Studio(draft, {} as World, () => {})
    studio.viewport(workspace)
    studio.zoom(1.05)
    studio.fit()
    const rig = new Rig()
    for (const mode of ['edit', 'inspect', 'overview', 'top'] as const) {
      const building = mode === 'edit' || mode === 'inspect'
      if (mode === 'inspect') {
        studio.inspect()
        studio.fit()
      }
      const frame = building
        ? studio.view(0)
        : { ...state(midPoint(c), mode === 'overview' ? 19 : 0), mode, area }
      rig.reset()
      rig.update(c, frame, 1 / 60, width, height)
      for (const q of c.faces.flatMap((f) => [f.a, f.b, f.c])) {
        const p = v3(q).project(rig.camera)
        const x = ((1 + p.x) * width) / 2,
          y = ((1 - p.y) * height) / 2
        const msg = mode + ' ' + x + '×' + y + ' depth ' + p.z
        assert.ok(p.z > 0 && p.z < 1, msg)
        if (building) {
          assert.ok(x > 0 && x < width && y > workspace.top && y < workspace.bottom, msg)
          const cursor = rig.ground(x, y, width, height, 0)
          assert.ok(cursor && cursor.distanceTo(v3(q)) < 0.00001)
        } else {
          assert.ok(Math.abs(p.x + area.shiftX * 2) <= area.safeX + 1e-6, msg)
          assert.ok(Math.abs(p.y - area.shiftY * 2) <= area.safeY + 1e-6, msg)
        }
      }
    }
  }
})

test('roof gardens and neon strips follow only closed, unobstructed terrace edges', () => {
  const hole = original('singapore')
  const deck = hole.parts.find((p) => p.kind === 'straight')!
  const rims = () => [...terraces(compile(hole))].find(([p]) => p.id === deck.id)?.[1]
  assert.deepEqual(rims(), [-1, 1])
  deck.walls = 1
  assert.deepEqual(rims(), [-1])
  deck.walls = 2
  assert.deepEqual(rims(), [1])
  deck.walls = 0
  assert.deepEqual(rims(), [])
  deck.walls = 3
  hole.parts.push(part('straight', 'under', deck.x, deck.z, 0, 50))
  assert.equal(rims(), undefined)
})

test('The long holes clear the wind panel, dial and fine aim on short screens', () => {
  // Measured control boxes in a short landscape browser and in a phone
  // with only 460 CSS pixels of available vertical space.
  const layouts: HudGeometry[] = [
    {
      width: 540,
      height: 320,
      boxes: [
        { left: 16, right: 198, top: 12, bottom: 65, group: 'header' },
        { left: 419, right: 524, top: 62, bottom: 98, group: 'header' },
        { left: 380, right: 524, top: 12, bottom: 56, group: 'header' },
        { left: 179, right: 361, top: 264, bottom: 308, group: 'footer' },
      ],
    },
    {
      width: 320,
      height: 460,
      boxes: [
        { left: 16, right: 176, top: 16, bottom: 72, group: 'header' },
        { left: 16, right: 123, top: 83, bottom: 121, group: 'header' },
        { left: 210, right: 304, top: 16, bottom: 60, group: 'header' },
        { left: 260, right: 304, top: 70, bottom: 114, group: 'header' },
        { left: 190, right: 304, top: 266, bottom: 444, group: 'side' },
        { left: 16, right: 176, top: 396, bottom: 444, group: 'footer' },
      ],
    },
  ]
  for (const hud of layouts)
    for (const id of originalIds)
      for (const mode of ['shot', 'top', 'overview'] as const)
        assert.deepEqual(obstructed(id, mode, hud), [])
})
