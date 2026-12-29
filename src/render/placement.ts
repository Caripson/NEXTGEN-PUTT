import * as T from 'three'
import { customBase } from '../course/objects'
import { DEG, normalAngle, type Part } from '../course/model'
import { compile, type Course } from '../course/geometry'
import { disposeTree, type PendingMaterials } from './art'
import { track } from './track'
import { finishTree } from './surfaces/finish'
import type { Materials } from './surfaces/library'
import type { SceneTime } from './types'

export interface Preview {
  pieces: readonly Part[]
  // Existing pieces are hidden by ID during a move. A newly placed group
  // can contain the very same IDs as the model it was copied from.
  move?: boolean
}

export function previewFrame(pieces: readonly Part[]) {
  const origin = pieces[0]
  const angle = origin.yaw * DEG
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const clean = (n: number) => Math.round(n * 1e6) / 1e6 || 0
  const local = pieces.map((p) => {
    const dx = p.x - origin.x,
      dz = p.z - origin.z
    return {
      ...p,
      // Supports depend on the final point on the lane. Don't show
      // speculative piers under a tree while it follows the cursor.
      ...(p.kind === 'decor' ? { mount: 'none' as const } : {}),
      x: clean(dx * c + dz * s),
      z: clean(dz * c - dx * s),
      y: clean(p.y - origin.y),
      yaw: clean(normalAngle(p.yaw - origin.yaw)),
    }
  })
  return { origin, angle, local }
}

type Field = ReturnType<typeof track>
function free(field?: Field, pending?: PendingMaterials) {
  if (!field) return
  field.plan.ngContact.value.dispose()
  disposeTree(field.group, pending)
}

/** A temporary rendering layer. Build one local copy, then move its root.
 * The physics world, undo stack and autosave never see the floating copy. */
export class Placement {
  private stage?: Field
  private model?: Field
  private context?: Course
  private mask = ''
  private signature = ''
  private assemble(
    scene: T.Scene,
    course: Course,
    parts: Part[],
    maps: Materials,
    number: number,
    time: SceneTime,
    preview: boolean,
  ) {
    const c = compile({ ...course.hole, parts })
    const detail = preview ? 'low' : time.detail
    const field = track(c, detail, number, maps, preview ? course : undefined)
    finishTree(field.group, maps, detail)
    if (preview) {
      const seen = new Set<T.Material>()
      field.group.traverse((obj) => {
        obj.layers.set(0)
        obj.castShadow = false
        if (!(obj instanceof T.Mesh || obj instanceof T.Sprite)) return
        for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
          if (seen.has(m)) continue
          seen.add(m)
          m.transparent = true
          m.opacity *= 0.77
          m.forceSinglePass = true
          m.polygonOffset = true
          m.polygonOffsetFactor = -1
          m.polygonOffsetUnits = -1
          if (m instanceof T.MeshLambertMaterial || m instanceof T.MeshStandardMaterial) {
            m.emissive.set(0x144752)
            m.color.multiply(new T.Color(0.72, 1.14, 1.16))
          }
        }
      })
    }
    scene.add(field.group)
    return field
  }
  show(
    scene: T.Scene,
    course: Course,
    maps: Materials,
    number: number,
    time: SceneTime,
    draft?: Preview,
    omitted?: ReadonlySet<string>,
    pending?: PendingMaterials,
  ) {
    if (!draft?.pieces.length && !omitted?.size) {
      if (this.context) this.dispose(pending)
      return false
    }
    if (this.context !== course) {
      this.dispose(pending)
      this.context = course
    }
    const ids = omitted?.size || draft?.move ? new Set(omitted) : undefined
    if (draft?.move) for (const p of draft.pieces) ids?.add(p.id)
    const mask = ids ? JSON.stringify([time.detail, ...ids]) : ''
    if (mask !== this.mask) {
      free(this.stage, pending)
      this.stage = ids
        ? this.assemble(
            scene,
            course,
            course.hole.parts.filter((p) => !ids.has(p.id)),
            maps,
            number,
            time,
            false,
          )
        : undefined
      this.mask = mask
    }
    if (!draft?.pieces.length) {
      free(this.model, pending)
      this.model = undefined
      this.signature = ''
      this.stage?.update(time, !!time.plan)
      return !!this.stage
    }
    // A draped overlay must sample the world-space faces directly. Rigid
    // assemblies instead reuse their first mesh at every heading and height.
    const { origin, angle, local } = draft.pieces.some((p) => p.drape || (draft.move && customBase(p)))
      ? { origin: { x: 0, y: 0, z: 0 }, angle: 0, local: [...draft.pieces] }
      : previewFrame(draft.pieces)
    const key = JSON.stringify(local)
    if (!this.model || key !== this.signature) {
      free(this.model, pending)
      this.model = this.assemble(scene, course, local, maps, number, time, true)
      this.signature = key
    }
    this.model.group.position.set(origin.x, origin.y + 0.008, origin.z)
    this.model.group.rotation.y = -angle
    this.model.update({ ...time, hideScenery: false }, !!time.plan)
    this.stage?.update(time, !!time.plan)
    return !!this.stage
  }
  dispose(pending?: PendingMaterials) {
    free(this.stage, pending)
    free(this.model, pending)
    this.context = undefined
    this.model = this.stage = undefined
    this.mask = this.signature = ''
  }
}
