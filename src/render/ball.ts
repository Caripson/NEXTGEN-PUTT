import * as T from 'three'
import type { Materials } from './surfaces/library'
import { panorama } from './surfaces/panorama'
import { groundColour } from './surfaces/pigment'
import { R, floorAt, patchAt, planeY, type Course } from '../course/geometry'
import type { BallPull } from '../input/pull'
import type { Ball } from '../simulation/physics'
import { radialTexture, texture, v3 } from './art'
import { printBall } from './ball-mark'
import { colors, classic, validAvatar, type Style } from '../rules/styles'
export { classic, colors, patterns, type Pattern, type Style } from '../rules/styles'
export function patternMap(style: Style, scale = style.avatar === undefined ? 1 : 2) {
  const map = texture(512 * scale, 256 * scale, (ctx) => {
    ctx.scale(scale, scale)
    ctx.fillStyle = style.color
    ctx.fillRect(0, 0, 512, 256)
    if (validAvatar(style.avatar)) return printBall(ctx, style.avatar, style.color)
    ctx.fillStyle = style.color === colors[7] ? '#fff9e7' : '#162f46'
    ctx.strokeStyle = ctx.fillStyle
    switch (style.pattern) {
      case 'classic': {
        // The club flag and the alignment mark on the opposite face
        // are different so even a half turn is visible on a small ball.
        const ink = ctx.fillStyle
        const accent = style.color === colors[1] ? '#fff9e7' : '#db3a2f'
        ctx.lineWidth = 4.5
        ctx.beginPath()
        ctx.ellipse(128, 132, 18, 5, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillRect(120, 94, 5, 39)
        ctx.fillStyle = accent
        ctx.beginPath()
        ctx.moveTo(125, 94)
        ctx.lineTo(151, 103)
        ctx.lineTo(125, 113)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(384, 128, 6, 0, 2 * Math.PI)
        ctx.fill()
        ctx.fillStyle = ink
        for (const sign of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(384 + sign * 10, 124)
          ctx.lineTo(384 + sign * 51, 128)
          ctx.lineTo(384 + sign * 10, 132)
          ctx.fill()
          // Opposite off-axis dots also travel across the visible face
          // when the putt runs sideways to the flag.
          ctx.beginPath()
          ctx.ellipse(356 + sign * 128, 128 + sign * 59, 12, 9, 0, 0, Math.PI * 2)
          ctx.fill()
        }
        break
      }
      case 'stripe':
        ctx.fillRect(0, 110, 512, 36)
        break
      case 'double':
        ctx.fillRect(0, 93, 512, 15)
        ctx.fillRect(0, 148, 512, 15)
        break
      case 'cross':
        ctx.fillRect(0, 117, 512, 22)
        ctx.fillRect(116, 0, 22, 256)
        ctx.fillRect(372, 0, 22, 256)
        break
      case 'dots':
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 3; j++) {
            ctx.beginPath()
            ctx.ellipse(32 + i * 64, 62 + 66 * j, j === 1 ? 10 : 14, 10, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        break
      case 'checks':
        for (let i = 0; i < 24; i++)
          for (let j = 0; j < 4; j++)
            if ((i + j) % 2 === 0) ctx.fillRect((512 * i) / 24, 86 + j * 21, 22, 21)
        break
      case 'star':
        for (let j = 0; j < 5; j++) {
          ctx.beginPath()
          for (let i = 0; i < 10; i++) {
            const t = (i * Math.PI) / 5,
              r = i % 2 ? 17 : 39
            ctx.lineTo(51.2 + 102.4 * j + r * Math.sin(t), 128 - r * Math.cos(t))
          }
          ctx.fill()
        }
        break
      case 'wave':
        ctx.lineWidth = 16
        ctx.beginPath()
        for (let i = -1; i <= 513; i++) ctx.lineTo(i, 128 + Math.sin((i * Math.PI) / 32) * 23)
        ctx.stroke()
    }
  })
  map.wrapS = T.RepeatWrapping
  return map
}
/** Latitude-correct dimple spacing baked into a reusable tangent normal map. */
const w = 1024,
  h = 512
let field: Uint8Array<ArrayBuffer> | undefined
export function dimpleField() {
  if (field) return { w, h, pixels: field }
  const pixels = new Uint8Array(w * h * 4)
  const rows = 17
  for (let y = 0; y < h; y++) {
    const row = ((y + 0.5) / h) * rows
    const n = Math.max(
      2,
      Math.round(2 * rows * 0.892 * Math.sin(((Math.floor(row) + 0.5) * Math.PI) / rows)),
    )
    for (let x = 0; x < w; x++) {
      const dx = (((((x + 0.5) / w) * n + (Math.floor(row) % 2) * 0.5) % 1) - 0.5) * 2.12
      const dy = ((row % 1) - 0.5) * 2.36
      const d = Math.sqrt(dx * dx + dy * dy)
      const k = d < 0.96 ? 0.59 * Math.sin((d / 0.96) * Math.PI) : 0
      const at = (y * w + x) * 4
      pixels[at] = 128 - 127 * k * dx
      pixels[at + 1] = 128 - 127 * k * dy
      pixels[at + 2] = Math.floor(128 + 127 * Math.sqrt(1 - k * k))
      // Cavity visibility in alpha survives mipmapping even where the tangent
      // normals of a dimple average to zero at phone resolution.
      pixels[at + 3] = 255 - Math.round(92 * Math.max(0, 1 - d * d) ** 2)
    }
  }
  field = pixels
  return { w, h, pixels }
}
function dimples() {
  const { pixels } = dimpleField()
  const map = new T.DataTexture(pixels, w, h, T.RGBAFormat)
  map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
type Light = Pick<
  Materials['uniforms'],
  'ngSun' | 'ngDisc' | 'ngDay' | 'ngSky' | 'ngCapture' | 'ngWet' | 'ngBall'
>

// Integrate only the rotating cover. The silhouette, highlights and contact
// stay sharp. The exposure is centred on the sampled pose and has no history.
const shutter = `
uniform vec4 ngTurn;
varying vec3 ngSphere;
vec3 ngRotate(vec3 v,float direction){
  return v+2.*cross(ngTurn.xyz,cross(ngTurn.xyz,v)+direction*ngTurn.w*v);
}
vec2 ngSurfaceUv(vec3 p){
  return vec2(atan(p.z,-p.x)*.15915494,.5+asin(clamp(p.y,-1.,1.))*.31830989);
}
`
const cover = `
  vec4 paint=texture2D(map,vMapUv);
  vec4 mould=texture2D(normalMap,vNormalMapUv);
  if(ngTurn.w<1.){
    vec3 n=normalize(ngSphere);
    vec3 ahead=n,behind=n;
    paint*=2.;
    mould*=2.;
    // Explicit gradients keep taps on either side of the UV seam sharp.
    vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
    float width=.32*length(cross(ngTurn.xyz,n));
    if(width>max(length(dx),length(dy))){
      dx=vec2(.5*width,0.);
      dy=vec2(0.,width);
    }
    for(int i=0;i<2;i++){
      ahead=ngRotate(ahead,1.);
      behind=ngRotate(behind,-1.);
      vec2 a=ngSurfaceUv(ahead),b=ngSurfaceUv(behind);
      paint+=textureGrad(map,a,dx,dy)+textureGrad(map,b,dx,dy);
      mould+=textureGrad(normalMap,a,dx,dy)+textureGrad(normalMap,b,dx,dy);
    }
    paint/=6.;
    mould/=6.;
  }
  diffuseColor*=paint;
`
export function ballMesh(
  style: Style,
  normal = dimples(),
  light?: Light,
  bounce = new T.Vector4(0, 0, 0, 0),
  support = new T.Vector3(0, 1, 0),
  turn = new T.Quaternion(),
) {
  const m = new T.MeshStandardMaterial({
    roughness: 0.285,
    metalness: 0.015,
    map: patternMap(style),
    normalMap: normal,
    normalScale: new T.Vector2(1.32, 1.32),
    emissive: '#131518',
  })
  m.onBeforeCompile = (shader) => {
    const sun = { value: new T.Vector3(-0.37, 0.68, 0.64).normalize() }
    Object.assign(shader.uniforms, {
      ngBounce: { value: bounce },
      ngSupport: { value: support },
      ngTurn: { value: turn },
      ngSun: light?.ngSun ?? sun,
      ngDisc: light?.ngDisc ?? sun,
      ngDay: light?.ngDay ?? { value: 0.72 },
      ngSky: light?.ngSky ?? { value: null },
      ngCapture: light?.ngCapture ?? { value: new T.Vector3() },
      ngWet: light?.ngWet ?? { value: 0 },
    })
    shader.vertexShader =
      'varying vec3 ngSphere;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ngSphere=normal;',
      )
    shader.fragmentShader =
      panorama +
      shutter +
      'uniform vec3 ngSun,ngDisc,ngSupport;uniform float ngDay,ngWet;uniform vec4 ngBounce;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', cover)
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec3 dents=mould.xyz*2.-1.;
        dents.xy*=normalScale;
        normal=normalize(tbn*dents);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      vec3 eyeBall=normalize(vViewPosition);
      vec3 facing=inverseTransformDirection(normal,viewMatrix);
      vec3 ray=inverseTransformDirection(reflect(-eyeBall,normal),viewMatrix);
      float cosine=clamp(dot(eyeBall,normal),0.,1.);
      float fres=pow(1.-cosine,3.);
      float pit=mould.a;
      vec3 skylight=mix(vec3(.32,.43,.815),vec3(.69,.86,1.),ngDay);
      vec3 key=mix(vec3(1.,.51,.215),vec3(1.,.956,.791),ngDay);
      vec3 ground=mix(vec3(.135,.115,.084),ngBounce.xyz,ngBounce.w*.72);
      // A low-gloss urethane finish. The dimple normal samples a
      // wider footprint when dry and resolves the sky through a thin
      // water film in rain. Keep the lower hemisphere local to the lie.
      vec3 skyColour=skylight;
      if(ngCapture.y>.0 && ray.y>-.19){
        vec3 radiance=ngRadiance(ray,ngDisc,4.2-1.6*ngWet);
        vec3 coat=radiance/(radiance+.93);
        vec3 tint=mix(vec3(1.,.61,.39),vec3(.92,.97,1.),smoothstep(.41,.86,ngDay));
        coat*=mix(skylight,tint,smoothstep(.15,.55,ngDay));
        vec3 storm=vec3(dot(coat,vec3(.2,.7,.1)))*vec3(.68,.81,1.);
        skyColour=skylight*.21+mix(coat,storm,.87*ngWet)*1.46;
      }
      vec3 gloss=mix(ground,skyColour,smoothstep(-.19,.47,ray.y));
      float upper=smoothstep(-.86,.47,facing.y);
      float spark=pow(max(0.,dot(ray,ngDisc)),87.);
      float wash=pow(max(0.,dot(ray,ngSun)),8.);
      float rim=pow(max(0.,dot(facing,ngSun)),3.)*fres;
      float dimples=1.-pit;
      float bounceLight=clamp(dot(facing,normalize(vec3(-.2,.284,.734))),.0,1.);
      outgoingLight*=mix(.497,1.068,upper)*(1.-.83*dimples);
      outgoingLight+=skylight*diffuseColor.rgb*bounceLight*.072;
      outgoingLight+=gloss*(.105+.435*fres)*(.71+.31*ngDay+.27*ngWet);
      // A soft key keeps the moulded details legible with the sun behind them.
      outgoingLight+=skylight*.19*pow(max(0.,dot(normal,normalize(vec3(-.43,.57,.71)))),33.);
      outgoingLight+=key*(.29*wash+1.74*spark+.85*rim)*smoothstep(.056,.41,ngDay)*(1.-.84*ngWet);
      outgoingLight+=diffuseColor.rgb*(.133+.078*upper)*(1.-.56*ngDay);
      // Colour from the lie falls off with height. Darken the actual
      // contact cap with the interpolated normal, independent of dimples.
      float slope=dot(inverseTransformDirection(normalize(vNormal),viewMatrix),ngSupport);
      float fill=(1.-smoothstep(-.85,.13,slope))*ngBounce.w;
      outgoingLight+=diffuseColor.rgb*ngBounce.xyz*fill*(.125+.275*ngDay);
      outgoingLight*=1.-.89*(1.-smoothstep(-1.,-.4,slope))*ngBounce.w;
      #include <opaque_fragment>
    `,
        )
  }
  const sphere = new T.Mesh(new T.SphereGeometry(R, 56, 36), m)
  sphere.receiveShadow = true
  return sphere
}
export interface Ghost {
  position: Ball
  style: Style
}

function samePaint(a: Style | undefined, b: Style) {
  return a?.color === b.color && a.pattern === b.pattern && a.avatar === b.avatar
}

/** The silhouettes can overlap even when the lies are far apart on the green.
 * Fade the waiting ball over one angular radius before it can tint the putt. */
export function ghostOpacity(toBall: T.Vector3, toGhost: T.Vector3, scale = 1) {
  const active = Math.asin(Math.min(1, (R * scale) / toBall.length()))
  const other = Math.asin(Math.min(1, R / toGhost.length()))
  const gap = toBall.angleTo(toGhost) - active - other
  return 0.32 * T.MathUtils.smoothstep(gap, 0, other)
}
/** Project a pulled ball through the target pixel, in front of the scenery.
 * A zoomed-out camera advances its near plane to retain depth precision on
 * large holes. The plane is perpendicular to the camera, so the distance
 * along an oblique ray alone is not a sufficient visibility test. */
export function projectPull(position: T.Vector3, camera: T.PerspectiveCamera, pull: BallPull) {
  const { grip, delta, radius } = pull
  const depth = -position.clone().applyMatrix4(camera.matrixWorldInverse).z
  const projected = position.clone().project(camera)
  projected.x = ((grip.x + delta.x) * 2) / grip.width - 1
  projected.y = 1 - ((grip.y + delta.y) * 2) / grip.height
  projected.unproject(camera)
  const ray = projected.distanceTo(camera.position)
  const k = Math.min(0.35, Math.max(0.41 / Math.max(0.01, ray), (2 * camera.near) / depth))
  position.lerpVectors(camera.position, projected, k)
  return { radius, scale: (k * radius) / grip.radius }
}

/** A straight line between two supported ticks can cut across a dip or
 * crest. Follow the local face, without snapping to a different deck. */
export function rollingHeight(ball: Ball, floorY: number) {
  const y = floorY + R
  return ball.ground && Math.abs(y - ball.y) < R * 0.25 ? y : ball.y
}

export function golfer(light?: Light) {
  const group = new T.Group()
  const contact = light?.ngBall.value ?? new T.Vector4()
  const support = new T.Vector3(0, 1, 0)
  const axis = new T.Vector3(),
    turn = new T.Quaternion()
  const bounce = new T.Vector4(0, 0, 0, 0),
    ink = new T.Color()
  const ball = ballMesh(classic, undefined, light, bounce, support, turn)
  // A second view of the same dimpled ball stays at the true lie while
  // pulling. It shares the live paint and geometry, and never enters physics.
  const lie = new T.Mesh(ball.geometry, ball.material)
  lie.visible = false
  // Draw only the fragments occluded by scenery or rails. A copied geometry
  // with the same depth as the visible ball never paints over its dimples.
  const behind = new T.Mesh(
    ball.geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.58,
      color: '#fff6cb',
      depthFunc: T.GreaterDepth,
      depthWrite: false,
    }),
  )
  behind.renderOrder = 10
  ball.add(behind)
  // The beach beyond the playable deck has its own landscape material.
  const shoreShadow = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({
      map: radialTexture([
        [0, '#000000'],
        [0.21, '#000000d8'],
        [0.5, '#00000055'],
        [1, '#00000000'],
      ]),
      color: '#0c1519',
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
  shoreShadow.rotation.x = -Math.PI / 2
  shoreShadow.scale.set(0.225, 0.227, 1)
  const locator = new T.Sprite(
    new T.SpriteMaterial({
      map: radialTexture([
        [0, '#ffffff00'],
        [0.46, '#ffffff00'],
        [0.49, '#061929'],
        [0.58, '#061929'],
        [0.59, '#ffffff'],
        [0.74, '#ffffff'],
        [0.77, '#0e2433'],
        [0.89, '#0e243300'],
        [1, '#0e243300'],
      ]),
      depthTest: false,
      depthWrite: false,
      transparent: true,
      fog: false,
    }),
  )
  locator.renderOrder = 12
  const target = new T.Sprite(locator.material.clone())
  target.material.color.set(0xff6859)
  target.renderOrder = 11
  const ghosts = Array.from({ length: 7 }, () => {
    const mesh = new T.Mesh(
      new T.SphereGeometry(R, 16, 12),
      new T.MeshLambertMaterial({ transparent: true, opacity: 0.32, depthWrite: false }),
    )
    mesh.visible = false
    return mesh
  })
  let lastStyle = classic
  const ghostStyles: Style[] = []
  const toBall = new T.Vector3(),
    toGhost = new T.Vector3()
  group.add(lie, ball, shoreShadow, locator, target, ...ghosts)
  return {
    group,
    ball,
    locator,
    target,
    separateGhosts(eye: T.Vector3) {
      toBall.subVectors(ball.position, eye)
      for (const ghost of ghosts) {
        if (!ghost.visible) continue
        toGhost.subVectors(ghost.position, eye)
        ghost.material.opacity = ghostOpacity(toBall, toGhost, ball.scale.x)
        ghost.visible = ghost.material.opacity > 0
      }
    },
    /** Draw a pull in front of the course on the same camera rays. The
     * anchor, simulation, guide, replay and wind all keep the real lie. */
    drawBack(camera: T.PerspectiveCamera, pull: BallPull) {
      const { delta, grip } = pull
      const span = Math.hypot(delta.x, delta.y)
      const size = T.MathUtils.smoothstep(span / Math.max(grip.radius, 10), 0.5, 1.96)
      lie.visible = size > 0 && ball.visible
      lie.position.copy(ball.position)
      lie.quaternion.copy(ball.quaternion)
      lie.scale.setScalar(size)
      const { radius, scale } = projectPull(ball.position, camera, pull)
      ball.scale.setScalar(scale)
      const axis = new T.Vector3(delta.y, delta.x, 0).normalize().applyQuaternion(camera.quaternion)
      ball.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(axis, Math.hypot(delta.x, delta.y) / radius),
      )
      behind.visible = false
      contact.w *= size
    },
    update(
      c: Course,
      b: Ball,
      style: Style,
      others: Ghost[],
      hidden: boolean,
      immersing = false,
      bank?: number,
      rate = 1,
    ) {
      lie.visible = false
      ball.visible = !hidden
      ball.scale.setScalar(1)
      ball.position.set(b.x, b.y, b.z)
      ball.quaternion.set(...b.q)
      // One fifth of a 1/320 s exposure, in the ball's local coordinates.
      axis.set(b.omegaX, b.omegaY, b.omegaZ)
      const step = (rate * axis.length()) / 1600
      if (step > 0.001) {
        axis.normalize().applyQuaternion(turn.copy(ball.quaternion).invert())
        turn.setFromAxisAngle(axis, step)
      } else turn.identity()
      if (!samePaint(lastStyle, style)) {
        ball.material.map?.dispose()
        ball.material.map = patternMap(style)
        lastStyle = style
      }
      const floor = floorAt(c, b.x, b.z, b.y)
      behind.visible =
        !immersing &&
        b.y > -0.6 &&
        (Math.hypot(b.x - c.cup.x, b.z - c.cup.z) > 0.22 || b.y > c.cup.y + R * 0.9)
      shoreShadow.visible = !hidden && bank !== undefined
      if (bank !== undefined) shoreShadow.position.set(b.x, bank + 0.009, b.z)
      contact.set(b.x, b.y, b.z, hidden || immersing || bank !== undefined ? 0 : 1)
      bounce.w = 0
      if (contact.w && floor) {
        const h = planeY(floor, b.x, b.z)
        ball.position.y = contact.y = rollingHeight(b, h)
        const air = contact.y - h - R
        support.set(-floor.dx, 1, -floor.dz).normalize()
        ink.set(groundColour(c, floor, patchAt(c, b.x, h, b.z)))
        bounce.set(ink.r, ink.g, ink.b, 1 - T.MathUtils.smoothstep(air, 0, 0.33))
      }
      ghosts.forEach((g, i) => {
        const other = others[i]
        g.visible = !!other && !hidden
        if (other) {
          g.position.copy(v3(other.position))
          g.quaternion.set(...other.position.q)
          if (!samePaint(ghostStyles[i], other.style)) {
            const marked = validAvatar(other.style.avatar)
            g.material.map?.dispose()
            g.material.map = marked ? patternMap(other.style, 0.5) : null
            g.material.color.set(marked ? 0xffffff : other.style.color)
            g.material.needsUpdate = true
            ghostStyles[i] = other.style
          }
        }
      })
    },
  }
}
