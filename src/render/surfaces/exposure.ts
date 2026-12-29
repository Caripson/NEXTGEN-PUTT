import * as T from 'three'

/** Cull only when no visible point on the subject can produce a
 * resolvable streak. Evaluate both poses through today's camera, even
 * during a fast pan. All scratch space is reused across instances. */
export class Exposure {
  private view = new T.Matrix4()
  private planes = new T.Frustum()
  private sphere = new T.Sphere()
  private centre = new T.Vector3()
  private prior = new T.Vector3()
  private current = new T.Matrix4()
  private old = new T.Matrix4()
  private ratio = 0
  private tangentX = 0
  private tangentY = 0
  private diagonal = 0
  begin(camera: T.PerspectiveCamera, frame: T.WebGLRenderTarget, seconds: number) {
    this.view.copy(camera.matrixWorldInverse)
    const projection = camera.projectionMatrix
    this.planes.setFromProjectionMatrix(this.current.multiplyMatrices(projection, this.view))
    const m = projection.elements
    // Include the film offset used to keep the ball clear of the HUD.
    this.tangentX = (1 + Math.abs(m[8])) / m[0]
    this.tangentY = (1 + Math.abs(m[9])) / m[5]
    this.diagonal = Math.hypot(1, this.tangentX, this.tangentY)
    this.ratio = (Math.max(frame.width * m[0], frame.height * m[5]) * 0.5 * shutterTime) / seconds
  }
  private visible(bounds: T.Sphere, current: T.Matrix4, old: T.Matrix4) {
    this.sphere.copy(bounds).applyMatrix4(current)
    if (!this.planes.intersectsSphere(this.sphere)) return false
    const a = current.elements,
      b = old.elements
    this.centre.copy(this.sphere.center).applyMatrix4(this.view)
    this.prior.copy(bounds.center).applyMatrix4(old).applyMatrix4(this.view)
    const nearDepth = -this.prior.z - bounds.radius * old.getMaxScaleOnAxis()
    const delta = this.centre.sub(this.prior)
    // A vertex within the sphere can move by at most the translation
    // of its centre plus radius times the norm of the linear transform
    // difference. Include motion along Z when dividing by depth.
    let rotation = 0
    for (let i = 0; i < 11; i++) rotation += (a[i] - b[i]) ** 2
    const edge = bounds.radius * Math.sqrt(rotation)
    const z = Math.abs(delta.z)
    const xy = Math.hypot(Math.abs(delta.x) + this.tangentX * z, Math.abs(delta.y) + this.tangentY * z)
    const span = xy + this.diagonal * edge
    // Leave room for 8-bit encoding and linear filtering in the mask.
    return span > 0 && span * this.ratio >= 0.55 * nearDepth
  }
  covers(mesh: T.Mesh, previous: T.Matrix4, instances?: T.DataTexture) {
    const g = mesh.geometry
    if (!g.boundingSphere) g.computeBoundingSphere()
    const bounds = g.boundingSphere
    if (!bounds) return true
    if (!(mesh instanceof T.InstancedMesh)) return this.visible(bounds, mesh.matrixWorld, previous)
    // An articulated flock can move out of its initial bounding volume.
    // Test the live instances rather than the batch's original centre.
    const data = instances?.image.data as Float32Array | undefined
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, this.current)
      if (data) this.old.fromArray(data, 16 * i)
      else this.old.copy(this.current)
      this.old.premultiply(previous)
      this.current.premultiply(mesh.matrixWorld)
      if (this.visible(bounds, this.current, this.old)) return true
    }
    return false
  }
}

export const shutterTime = 0.016
