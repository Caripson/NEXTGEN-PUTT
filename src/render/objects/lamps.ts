import * as T from 'three'
import { radialTexture } from '../art'
import type { Point } from '../../course/model'

export interface Lantern {
  center: Point
  size: number
}

/** Additive halos commute. A single batch can draw every light at its
 * own depth, with the same view-facing size as individual sprites. */
export function halos(lights: Lantern[], map?: T.Texture) {
  const phase = { value: 0 },
    flicker = { value: 0 }
  const material = new T.MeshBasicMaterial({
    map:
      map ??
      radialTexture([
        [0, '#ffffee'],
        [0.12, '#ffc075bc'],
        [0.39, '#ffa74840'],
        [1, '#ff771000'],
      ]),
    color: '#ffbd66',
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.4,
  })
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), material, lights.length)
  const transform = new T.Matrix4()
  lights.forEach(({ center, size }, i) => {
    transform.makeScale(size, size, size).setPosition(center.x, center.y, center.z)
    mesh.setMatrixAt(i, transform)
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.phase = phase
    shader.uniforms.flicker = flicker
    shader.vertexShader =
      'uniform float phase,flicker; varying float intensity;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
        mvPosition.xy+=position.xy*instanceMatrix[0].x;
        gl_Position=projectionMatrix*mvPosition;
        intensity=.67+flicker*sin(phase+float(gl_InstanceID));
      `,
      )
    shader.fragmentShader =
      'varying float intensity;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a*=intensity;\n#include <opaque_fragment>',
      )
  }
  return {
    mesh,
    update(daylightAmount: number, seconds: number, reduced: boolean) {
      phase.value = seconds * 3
      flicker.value = reduced ? 0 : 0.038
      material.opacity = daylightAmount
      mesh.visible = daylightAmount > 0.002
    },
  }
}
