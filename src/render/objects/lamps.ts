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
        [0.1, '#ffd49db5'],
        [0.2, '#ffc17758'],
        [0.35, '#ffb26624'],
        [0.54, '#ff97440e'],
        [0.79, '#f0802c03'],
        [1, '#ff771000'],
      ]),
    color: '#ffdf9a',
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
        // The glow is in the air in front of the glass, not a cut
        // through a post. Move it along the eye ray so the projected
        // size remains constant. Nearer scenery still occludes it.
        float lift=min(.111*instanceMatrix[0].x/max(.001,-mvPosition.z),.27);
        mvPosition.xyz*=1.-lift;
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
