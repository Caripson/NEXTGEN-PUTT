import type * as T from 'three'
import { DECOR_LAYER, WATER_LAYER, WORLD_LAYER } from '../types'

/** In a survey, the canopy must not obscure play. In the 3D editor, the
 * author's trees and bridges keep their true relative depths. Both colour
 * passes share the same sunlight and a single, complete set of casters. */
export function drawSurvey(
  r: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  inspect: boolean,
) {
  const mask = camera.layers.mask
  const clear = r.autoClear
  const map = r.shadowMap
  const auto = map.autoUpdate
  const render = map.render
  try {
    camera.layers.set(WORLD_LAYER)
    camera.layers.enable(WATER_LAYER)
    if (!inspect) camera.layers.enable(DECOR_LAYER)
    // Three filters shadow casters with the *view* mask, after assembling
    // the colour list. Extend only the shadow draw of this renderer and
    // immediately restore the public callback, even on a lost context.
    if (map.enabled)
      map.render = function (lights, root, eye) {
        const current = eye.layers.mask
        try {
          eye.layers.mask = mask
          render.call(map, lights, root, eye)
        } finally {
          eye.layers.mask = current
        }
      }
    r.render(scene, camera)
    map.render = render
    map.autoUpdate = false
    r.autoClear = false
    r.clearDepth()
    camera.layers.set(0)
    if (inspect) camera.layers.enable(DECOR_LAYER)
    r.render(scene, camera)
  } finally {
    map.render = render
    map.autoUpdate = auto
    camera.layers.mask = mask
    r.autoClear = clear
  }
}
