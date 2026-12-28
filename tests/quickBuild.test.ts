import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { readCourse, writeCourse } from '../src/course/format'
import { compile } from '../src/course/geometry'
import { envelope, places, point, type Point } from '../src/course/model'
import { visitDecoration } from '../src/course/objects'
import { validate } from '../src/course/validate'
import { Draft, completesCourse } from '../src/editor/draft'
import { layouts, lengths, challenges, generate, recipe, type Layout } from '../src/editor/quickBuild'
import { baseFov, midPoint, Rig, studioAngle } from '../src/render/camera'
import { compose } from '../src/render/composition'

test('Quick build uses standard pieces and accepts all width and length combinations', () => {
  let count = 0
  for (const layout of layouts)
    for (const length of lengths)
      for (const width of [1.8, 2.4, 3] as const) {
        const variant = {
          ...recipe(),
          layout,
          length,
          width,
          seed: count === 53 ? 595212 : count + 3,
          mirror: count % 2 === 0,
          place: places[count % places.length],
          challenge: challenges[count % challenges.length],
        }
        const { hole } = generate(variant, 'New hole', 'generated')
        const copy = readCourse(writeCourse(envelope([hole]))).holes[0]
        assert.equal(copy.parts.filter((p) => p.kind === 'island').length, 1)
        assert.ok(copy.parts.some((p) => p.kind === 'decor'))
        assert.deepEqual(
          validate(copy).filter((p) => layout !== 'fly' || p.key !== 'disconnected'),
          [],
        )
        count++
      }
  assert.equal(count, 54)
  const bounds = generate(
    { ...recipe(), layout: 'loop', length: 'short', width: 3, seed: 595212 },
    'Short',
    'test',
  ).hole
  assert.deepEqual(validate(bounds), [])
})

test('All six generated layouts can be played from tee to cup and edited after re-import', () => {
  const examples: Record<Layout, number[][]> = {
    line: [[-0.43438689307015466, 0.5373966937332756]],
    elbow: [[25.510270987252056, 0.8389018622196023]],
    swing: [
      [4.883009699588456, 1],
      [15.791063007708999, 0.281147019387497],
    ],
    return: [
      [1.0129060045466076, 0.9261384482301932],
      [63.86595008969425, 0.17123750258278087],
    ],
    fly: [[-0.8070938705819799, 0.7098711779218109]],
    loop: [
      [-2.607372745058001, 0.9984453136934801],
      [-78.39327438536293, 0.3903738626802963],
    ],
  }
  for (const layout of layouts) {
    const r = { ...recipe(), layout }
    const { hole } = generate(r, 'My first hole', 'studio')
    assert.deepEqual(hole, generate(r, hole.name, hole.id).hole)
    const draft = new Draft(readCourse(writeCourse(envelope([hole]))).holes[0])
    const shots = examples[layout].map(([yaw, power]) => ({ yaw, power, tick: 90 }))
    assert.equal(draft.verified, false)
    assert.ok(completesCourse(draft.course, 2026, shots), layout)
    draft.verify('Builder', 2026, shots)
    assert.ok(draft.verified)
    draft.select('event-1')
    draft.remove()
    assert.ok(!draft.verified)
    draft.undo()
    assert.ok(completesCourse(draft.course, 2026, shots))
  }
})

test('Every preview fits its deck, shore and flag between the controls on phone, tablet and desktop', () => {
  const rig = new Rig()
  const pos = new Vector3()
  for (const layout of layouts) {
    const c = compile(generate({ ...recipe(), layout }, layout, 'preview').hole)
    const focus = midPoint(c)
    for (const [w, h, width, height] of [
      [320, 568, 304, 150],
      [568, 320, 251, 198],
      [834, 1194, 474, 1030],
      [1280, 720, 821, 570],
    ]) {
      const pitch = -0.16
      const frame = compose(
        c,
        focus,
        studioAngle(true, pitch),
        baseFov(w, h),
        { width: w, height: h },
        { width, height },
        26,
        true,
      )
      const x = 17 + (w - width) / 2,
        y = 17 + height / 2
      rig.update(
        c,
        {
          yaw: frame.angle,
          mode: 'inspect',
          pitch,
          focus,
          range: frame.distance,
          zoom: 1,
          seconds: 0,
          locked: false,
          reduced: true,
          offsetX: frame.x + 0.5 - x / w,
          offsetY: frame.y + 0.5 - y / h,
        },
        0,
        w,
        h,
      )
      const check = (p: Point) => {
        pos.set(p.x, p.y, p.z).project(rig.camera)
        assert.ok(Math.abs(((pos.x + 1) * w) / 2 - x) <= width / 2, layout + ' X')
        assert.ok(Math.abs(((1 - pos.y) * h) / 2 - y) <= height / 2, layout + ' Y')
      }
      for (const f of c.faces) {
        check(f.a)
        check(f.b)
        check(f.c)
      }
      for (const p of c.hole.parts) if (p.kind === 'island') visitDecoration(p, check)
      check(point(c.cup.x, c.cup.y + 2, c.cup.z))
    }
  }
})
