import * as T from 'three'
import type { Point } from '../../course/model'
import { tint, v3, type Paint } from '../art'

/** One indexed mesh for a grove. Keep a moving cross-section perpendicular
 * to each curved axis so both the silhouette and bark continue through bends. */
export class Boughs {
  private positions: number[] = []
  private colours: number[] = []
  private grain: number[] = []
  private indices: number[] = []

  grow(
    nodes: readonly (readonly [centre: Point, diameter: number])[],
    paint: Paint,
    sides: number,
    subdivisions: number,
    birch = false,
  ) {
    const path = new T.CatmullRomCurve3(nodes.map(([p]) => v3(p)))
    const length = (nodes.length - 1) * subdivisions
    const centers = path.getPoints(length)
    const along = new T.Vector3(),
      previous = new T.Vector3(0, 1, 0),
      turn = new T.Quaternion(),
      right = new T.Vector3(1, 0, 0),
      up = new T.Vector3()
    const hue = tint(paint)
    const twist = nodes[0][0].x * 0.83 + nodes[0][0].z
    let distance = 0
    for (let i = 0; i <= length; i++) {
      const center = centers[i]
      if (i) distance += center.distanceTo(centers[i - 1])
      along.subVectors(centers[Math.min(i + 1, length)], centers[Math.max(i - 1, 0)]).normalize()
      right.applyQuaternion(turn.setFromUnitVectors(previous, along))
      up.crossVectors(along, right)
      previous.copy(along)
      const k = Math.min(nodes.length - 2, Math.floor(i / subdivisions))
      const radius = 0.5 * T.MathUtils.lerp(nodes[k][1], nodes[k + 1][1], i / subdivisions - k)
      const row = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        const angle = (j * Math.PI * 2) / sides
        const rib = Math.cos(4 * angle + twist + distance * 0.91)
        const ridge = Math.sin(7 * angle + twist - distance * 1.8)
        const r = radius * (1 + 0.062 * rib + 0.036 * ridge)
        const x = Math.cos(angle) * r,
          z = Math.sin(angle) * r
        this.positions.push(
          center.x + x * right.x + z * up.x,
          center.y + x * right.y + z * up.y,
          center.z + x * right.z + z * up.z,
        )
        this.grain.push(x, distance, z)
        let value = 0.94 + 0.105 * rib + 0.073 * ridge
        if (birch && i % 3 === 1 && Math.cos(angle * 2 + i * 0.8) > 0.39) value *= 0.13
        this.colours.push(hue.r * value, hue.g * value, hue.b * value)
        if (i) {
          const a = row + j,
            b = row + ((j + 1) % sides)
          this.indices.push(a - sides, b - sides, a, a, b - sides, b)
        }
      }
    }
    // Sample the same curve when grafting a thinner limb, even at a tight bend.
    return (t: number) => path.getPoint(t)
  }

  build() {
    if (!this.positions.length) return new T.Group()
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('ngStem', new T.Float32BufferAttribute(this.grain, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const material = new T.MeshLambertMaterial({ vertexColors: true })
    material.userData.finish = 'bark'
    material.userData.stems = true
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
