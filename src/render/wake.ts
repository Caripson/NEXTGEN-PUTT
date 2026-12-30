/** Light left at the places the ball actually visited. Each grain belongs
 * to one simulation tick, never to the camera or the last rendered frame. */
import * as T from 'three'
import { shows, type Display } from './particles/festival'
import { R } from '../course/geometry'
import { clamp, type Point } from '../course/model'
import { tail, trailTicks, type Motion } from '../replay/flight'
import { colors } from '../rules/styles'
import { HZ } from '../simulation/world'

const fract = (x: number) => x - Math.floor(x)
export function wake() {
  const size = trailTicks + 2
  const centre = new T.InstancedBufferAttribute(new Float32Array(size * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const grain = new T.InstancedBufferAttribute(new Float32Array(size * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const quad = new T.PlaneGeometry(2, 2)
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', quad.getAttribute('position'))
  geo.setIndex(quad.index)
  geo.setAttribute('centre', centre)
  geo.setAttribute('grain', grain)
  const uniforms = {
    tint: { value: new T.Color() },
    fleck: { value: shows.krabi.lights[2] },
    pixel: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float pixel;
      attribute vec3 centre;
      attribute vec4 grain;
      varying vec2 uvGrain;
      varying vec3 glint;
      void main() {
        vec4 mv=modelViewMatrix*vec4(centre,1.);
        float size=max(-mv.z*pixel*(1.55+grain.z*.7),grain.x);
        uvGrain=position.xy;
        glint=grain.yzw;
        mv.xy+=position.xy*size;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform vec3 tint,fleck;
      varying vec2 uvGrain;
      varying vec3 glint;
      void main() {
        float d=length(uvGrain);
        float centre=1.-smoothstep(.05,.33,d);
        float halo=1.-smoothstep(.01,.98,d);
        vec3 hue=mix(tint,fleck,glint.z);
        vec3 colour=mix(hue,vec3(1.,1.,.96),centre*.57);
        float glow=halo*halo*.25+centre*(.26+.2*glint.y);
        gl_FragColor=vec4(colour,glow*glint.x);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  let venue = shows.krabi
  let cursor = 0,
    count = 0,
    previous = 0
  function shed(x: number, y: number, z: number, life: number, tick: number, metres: number) {
    // Omit both the ball itself and the faint, nearly stationary tail of
    // a putt. Accumulating one point per step there would look like a weld.
    const spacing = metres - previous
    previous = metres
    if (metres < R * 1.12 || spacing < 0.002 || life <= 0) return
    const age = (cursor - tick) / HZ
    const u = fract(tick * 0.75487766),
      v = fract(tick * 0.56984029)
    const bright = fract(tick * 0.21037 + v * 0.08) < 0.24
    const spread = (0.008 + age * 0.23 * venue.spread) * (0.35 + u)
    const angle = tick * 2.39996323
    // Samples are centres. Shed a short glint at the bottom of the ball,
    // clear of its contact shadow. A jump still follows the recorded arc.
    const lift = 0.006 + age * (0.025 + 0.105 * v * venue.lift - 0.2 * age)
    const fade = clamp((metres - R * 2) / (R * 2), 0, 1) * clamp((spacing - 0.002) * 41, 0, 1)
    const energy = fade * life ** 2 * (bright ? 0.91 : 0.34 + 0.27 * v)
    if (energy < 0.022) return
    centre.setXYZ(count, x + Math.cos(angle) * spread, y - R + lift, z + Math.sin(angle) * spread)
    grain.setXYZW(
      count,
      (bright ? 0.023 : 0.011 + 0.008 * u) * (0.58 + 0.42 * life),
      energy,
      bright ? 1 : 0,
      u > 0.78 ? 0.6 : 0,
    )
    count++
  }
  function update(
    motion: Motion | undefined,
    head: Point,
    camera: T.PerspectiveCamera,
    colour: string,
    height: number,
    show: Display = shows.krabi,
  ) {
    mesh.visible = false
    if (!motion) return
    venue = show
    cursor = motion.cursor
    count = 0
    previous = 0
    tail(motion, head, shed)
    if (!count) return
    // Coloured balls keep their own identity even during a local match.
    if (colour === colors[0]) uniforms.tint.value.copy(show.wake)
    else uniforms.tint.value.set(colour === colors[7] ? '#78bfff' : colour).lerp(show.wake, 0.113)
    uniforms.fleck.value = show.lights[2]
    uniforms.pixel.value = 2 / (height * camera.projectionMatrix.elements[5])
    centre.needsUpdate = grain.needsUpdate = true
    geo.instanceCount = count
    mesh.visible = true
  }
  return { mesh, update }
}
