import { useEffect, useRef } from 'react'
import * as T from 'three'
import { type Game } from '../game'
import { ballMesh, colors, patterns, type Style } from '../render/ball'
import { disposeTree } from '../render/art'
import { Icon } from './Icon'
import type { Player } from '../rules/match'
export function MiniBall({ player }: { player: Style }) {
  return (
    <i
      aria-hidden="true"
      className={'mini-ball ' + player.pattern}
      style={{ backgroundColor: player.color }}
    />
  )
}
function Spin({ style, reduced }: { style: Style; reduced: boolean }) {
  const node = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = node.current!
    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
    renderer.setSize(300, 300, false)
    const scene = new T.Scene()
    const cam = new T.PerspectiveCamera(42, 1, 0.01, 2)
    cam.position.z = 0.167
    const light = new T.DirectionalLight('#fff4ca', 2.52)
    light.position.set(-2, 3, 2)
    const ball = ballMesh(style)
    const rim = new T.DirectionalLight('#7ee4ff', 1.8)
    rim.position.set(1, 1, -1)
    scene.add(light, new T.HemisphereLight('#fff9ec', '#77798f', 1.8), ball, rim)
    let drag = false,
      lastX = 0,
      lastY = 0,
      last = 0,
      id = 0
    ball.rotation.z = -0.29
    function frame(t: number) {
      if (!drag && !reduced) ball.rotation.y += Math.min(0.1, (t - last) * 0.001) * 0.65
      last = t
      renderer.render(scene, cam)
      id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId)
      drag = true
      lastX = e.clientX
      lastY = e.clientY
    }
    canvas.onpointermove = (e) => {
      if (!drag) return
      ball.rotation.y += (e.clientX - lastX) * 0.022
      ball.rotation.x += (e.clientY - lastY) * 0.022
      lastX = e.clientX
      lastY = e.clientY
    }
    canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
        () => {
          drag = false
        }
    canvas.onkeydown = (e) => {
      if (e.key === 'ArrowRight') ball.rotation.y += 0.32
      if (e.key === 'ArrowLeft') ball.rotation.y -= 0.32
      if (e.key === 'ArrowUp') ball.rotation.x += 0.32
      if (e.key === 'ArrowDown') ball.rotation.x -= 0.32
    }
    return () => {
      cancelAnimationFrame(id)
      disposeTree(scene)
      renderer.dispose()
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
        canvas.onlostpointercapture =
        canvas.onkeydown =
          null
    }
  }, [style.color, style.pattern, reduced, style])
  return <canvas tabIndex={0} aria-label="3D" ref={node} className="ball-preview" />
}
export function BallPicker({
  g,
  player,
  onChange,
  onClose,
}: {
  g: Game
  player: Player
  onChange: (style: Partial<Style>) => void
  onClose: () => void
}) {
  const t = g.lang
  return (
    <div className="shade ball-overlay">
      <section className="panel customize" role="dialog" aria-label={t.pickBall}>
        <header className="panel-heading">
          <h2>{player.name}</h2>
          <button className="round secondary" aria-label={t.close} onClick={onClose}>
            <Icon name="close" />
          </button>
        </header>
        <Spin style={player} reduced={g.prefs.reduced} />
        <small>{t.sameBall}</small>
        <h3>{t.color}</h3>
        <div className="ball-choices">
          {colors.map((color, i) => (
            <button
              key={color}
              title={t.colorNames[i]}
              aria-label={t.colorNames[i]}
              aria-pressed={player.color === color}
              onClick={() => onChange({ color })}
            >
              <MiniBall player={{ color, pattern: 'classic' }} />
            </button>
          ))}
        </div>
        <h3>{t.pattern}</h3>
        <div className="ball-choices">
          {patterns.map((pattern, i) => (
            <button
              key={pattern}
              title={t.patterns[i]}
              aria-label={t.patterns[i]}
              aria-pressed={player.pattern === pattern}
              onClick={() => onChange({ pattern })}
            >
              <MiniBall player={{ pattern, color: player.color }} />
            </button>
          ))}
        </div>
        <button className="primary" onClick={onClose}>
          {t.done}
        </button>
      </section>
    </div>
  )
}
