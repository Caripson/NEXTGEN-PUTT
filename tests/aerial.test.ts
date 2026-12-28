import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { compile } from '../src/course/geometry'
import { tourPlaces } from '../src/course/model'
import { anchorShadow, focusLimit } from '../src/render/surfaces/aerial'
import { original } from './helpers'

test('the shadow grid tracks ball altitude without shifting stationary geometry by fractional texels', () => {
  const light = new T.DirectionalLight()
  const shadow = light.shadow
  const camera = shadow.camera
  Object.assign(camera, { left: -14, right: 14, top: 15, bottom: -15, near: 1, far: 87 })
  camera.updateProjectionMatrix()
  for (const size of [1024, 2048])
    for (const elevation of [9.25, 18, 45]) {
      shadow.mapSize.set(size, size)
      const sun = new T.Vector3(12.4, elevation, -28.3)
      const at = (focus: T.Vector3) => {
        light.target.position.copy(focus)
        light.position.copy(focus).add(sun)
        anchorShadow(light, focus)
        assert.ok(light.target.position.distanceTo(focus) < 22 / size)
        assert.ok(light.position.clone().sub(light.target.position).distanceTo(sun) < 1e-10)
        light.target.updateMatrixWorld()
        light.updateMatrixWorld()
        shadow.updateMatrices(light)
        return new T.Vector3(-3.23, 1.56, 2.7).applyMatrix4(shadow.matrix).multiplyScalar(size)
      }
      const zero = at(new T.Vector3())
      for (const focus of [
        new T.Vector3(0.001, 0.002, -0.003),
        new T.Vector3(-1.27, 5.67, 2.19),
        new T.Vector3(44.3, 23.98, -12.3),
      ]) {
        const offset = at(focus).sub(zero)
        for (const delta of [offset.x, offset.y]) assert.ok(Math.abs(delta - Math.round(delta)) < 1e-8)
      }
    }
})

test('the aperture stays sharp across every deck, landing and flag from moving camera angles', () => {
  for (const place of tourPlaces) {
    const c = compile(original(place))
    const b = c.bounds
    const centre = new T.Vector3((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2)
    const camera = new T.PerspectiveCamera()
    for (let i = 0; i < 20; i++) {
      camera.position
        .copy(centre)
        .add(new T.Vector3(6 * Math.cos(i), i % 3 === 0 ? -2 : 4.7, 9 * Math.sin(i)))
      camera.lookAt(centre)
      camera.updateMatrixWorld()
      const limit = focusLimit(c, camera)
      let far = 0
      for (const x of [b.minX, b.maxX])
        for (const y of [b.minY - 0.45, b.maxY + 2.6])
          for (const z of [b.minZ, b.maxZ]) {
            const v = camera.worldToLocal(new T.Vector3(x, y, z))
            far = Math.max(far, -v.z)
            assert.ok(-v.z < limit)
          }
      assert.ok(Math.abs(limit - Math.max(6, far + 0.85)) < 1e-8)
    }
  }
})
