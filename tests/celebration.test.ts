import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Color, Mesh, PerspectiveCamera, Vector3 } from 'three'
import { original } from './helpers'
import { compile, R } from '../src/course/geometry'
import { places, point } from '../src/course/model'
import { afterglow, Flight, shells } from '../src/replay/flight'
import { colors } from '../src/rules/styles'
import { fireworks } from '../src/render/fireworks'
import { bursts, shows } from '../src/render/particles/festival'
import { wake } from '../src/render/wake'
import { kyoto } from '../src/render/kyoto'
import { vik } from '../src/render/vik'
import { MarkerVisibility, SceneryCut } from '../src/render/clearance'
import { disposeTree } from '../src/render/art'

test('Each location has a distinct three-shell choreography with its own colour, using one instance buffer', () => {
  const camera = new PerspectiveCamera()
  const spark = fireworks()
  const { geometry, material } = spark.mesh
  const combinations = new Set<string>(),
    palettes = new Set<string>(),
    used = new Set<number>()
  for (const place of places) {
    const show = shows[place]
    spark.update(0.7, point(), camera, 700, undefined, show)
    assert(spark.mesh.visible)
    assert.equal(spark.mesh.geometry, geometry)
    assert.equal(spark.mesh.material, material)
    assert.equal(material.uniforms.formation.value, show.form)
    assert.equal(material.uniforms.palette.value, show.lights)
    assert.equal(show.lights.length, 4)
    for (const k of show.form.toArray()) used.add(k)
    combinations.add(show.form.toArray().join(','))
    palettes.add(show.lights.map((a) => a.getHexString()).join(','))
  }
  assert.equal(combinations.size, places.length)
  assert.equal(palettes.size, places.length)
  assert.deepEqual(used, new Set(Object.values(bursts)))
  spark.update(afterglow, point(), camera, 700)
  assert(!spark.mesh.visible)
})

test('All shell trails use the angle and energy of their own star, including the last delayed spark', () => {
  const { geometry: g } = fireworks().mesh
  const birth = g.getAttribute('birth'),
    wake = g.getAttribute('wake'),
    ink = g.getAttribute('ink'),
    shape = g.getAttribute('shape')
  const stars = [0, 0, 0]
  let head = -1,
    tails = 0
  for (let i = 0; i < g.instanceCount; i++) {
    assert(ink.getX(i) >= 0 && ink.getX(i) < 4)
    if (birth.getY(i) < 0.5 || ink.getZ(i) === 0) continue
    if (!wake.getX(i)) {
      head = i
      const k = shells.findIndex((s) => Math.abs(s.x - birth.getX(i)) < 0.001)
      assert(k >= 0)
      assert([0, 4].includes(shape.getW(i)))
      assert(Math.abs(birth.getW(i) - shells[k].burst) < 0.03)
      stars[k]++
    } else {
      assert(head >= 0)
      assert.equal(shape.getW(i), 1)
      assert.equal(birth.getW(i), birth.getW(head))
      assert.equal(ink.getY(i), ink.getY(head))
      assert.equal(ink.getZ(i), ink.getZ(head))
      tails++
    }
  }
  assert.deepEqual(stars, [78, 78, 147])
  assert(tails > 1500)
})

test('A white ball picks up local light. A player-selected colour remains recognisable in the same flight', () => {
  const trail = wake(),
    track = new Flight(),
    camera = new PerspectiveCamera()
  for (let n = 0; n < 80; n++) track.write(n, point(n * 0.043, R, 0))
  const { mesh } = trail,
    u = mesh.material.uniforms
  for (const place of places) {
    const show = shows[place]
    for (const color of [colors[0], colors[2]]) {
      trail.update({ track, cursor: 66 }, point(66 * 0.043, R, 0), camera, color, 760, show)
      assert(mesh.visible)
      assert.equal(u.fleck.value, show.lights[2])
      if (color === colors[0]) assert.deepEqual(u.tint.value, show.wake)
      else {
        const rgb = new Vector3().fromArray(u.tint.value.toArray())
        assert(rgb.distanceTo(new Vector3().fromArray(new Color(color).toArray())) < 0.2)
      }
    }
  }
})

test('The portrait orbit can look through nearby Kyoto groves and Vík windsocks without cutting the terrain or shadows', (t) => {
  // The only DOM resource here is the radial lantern gradient. We inspect
  // the real world geometry and materials, without a rasterizer in Node.
  if (typeof document === 'undefined') {
    const canvas = {
      getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
    }
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { createElement: () => canvas },
    })
    t.after(() => {
      Reflect.deleteProperty(globalThis, 'document')
    })
  }
  for (const [id, design] of [
    ['kyoto', kyoto],
    ['vik', vik],
  ] as const) {
    const c = compile(original(id)),
      scene = design(c, 'low')
    const cut = scene.foreground
    assert(cut)
    if (id === 'vik') {
      assert(cut instanceof MarkerVisibility)
      const markers = scene.group.children.filter((m) => m.name.startsWith('Vík windsock'))
      assert.equal(markers.length, 4)
      // A camera peering through the nearest post should lose the whole
      // assembly from the colour pass, never half a sleeve or its shadow.
      const inspect = (index: number, visible: boolean) => {
        let count = 0
        markers[index].traverse((obj) => {
          if (!(obj instanceof Mesh)) return
          assert(!obj.material.clippingPlanes)
          assert.equal(obj.material.colorWrite, visible)
          assert.equal(obj.material.depthWrite, visible)
          assert.equal(obj.material.opacity, visible ? 1 : 0)
          if (obj.castShadow) count++
        })
        assert(count > 1)
      }
      cut.follow(point(-4.4, 0.74, -3.78), point(0, 0.1, -3.78))
      inspect(0, false)
      inspect(1, true)
      cut.follow(point(-4.4, 0.74, -2.14), point(0, 0.1, -2.14))
      inspect(0, true)
      cut.off()
      for (let i = 0; i < 4; i++) inspect(i, true)
      disposeTree(scene.group)
      continue
    }
    assert(cut instanceof SceneryCut)
    const p = new Vector3(c.cup.x, c.cup.y, c.cup.z)
    const eye = p.clone().add(new Vector3(7, 3, 3))
    cut.follow(eye, p, -1.65)
    const branch = p.clone().lerp(eye, 0.7)
    assert(cut.plane.distanceToPoint(branch) < 0)
    assert(cut.plane.distanceToPoint(p) > 0)
    assert(cut.plane.distanceToPoint(p.clone().lerp(eye, -0.2)) > 0)
    let cutMaterials = 0,
      permanent = 0
    scene.group.traverse((o) => {
      if (!(o instanceof Mesh)) return
      for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!mat.clippingPlanes?.includes(cut.plane)) {
          permanent++
          continue
        }
        assert.equal(mat.clippingPlanes.length, 1)
        assert(!mat.clipShadows)
        cutMaterials++
      }
    })
    assert(cutMaterials > 0 && permanent > 0)
    cut.off()
    assert(cut.plane.distanceToPoint(branch) > 0)
    disposeTree(scene.group)
  }
})
