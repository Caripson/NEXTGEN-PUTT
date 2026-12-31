import { portraits } from '../online/portraits'
import { colors } from '../rules/styles'

/** Draw the ink on the cover so the dimples, light and ball rotation also
 * apply to the print. Reuse the same paths for the two faces. */
function artwork(id: number) {
  return portraits[id].map((layer) => ({ layer, path: new Path2D(layer.d) }))
}

function stamp(ctx: CanvasRenderingContext2D, shapes: ReturnType<typeof artwork>, scale: number) {
  // At the equator, 28 of 512 texels span about 17% of the projected diameter.
  ctx.scale(scale, scale)
  ctx.translate(-50, -46)
  // A fine ink keyline separates the white fur from the ivory cover.
  ctx.lineJoin = 'round'
  for (const outline of [true, false]) {
    for (const { layer, path } of shapes) {
      ctx.save()
      if (layer.tilt) {
        ctx.translate(50, 32)
        ctx.rotate((layer.tilt * Math.PI) / 180)
        ctx.translate(-50, -32)
      }
      if (outline) {
        ctx.strokeStyle = '#122a3a'
        ctx.lineWidth = 3
        ctx.stroke(path)
      } else {
        ctx.globalAlpha = layer.opacity ?? 1
        if (layer.fill !== 'none') {
          ctx.fillStyle = layer.fill
          ctx.fill(path)
        }
        if (layer.stroke) {
          ctx.strokeStyle = layer.stroke
          ctx.lineWidth = layer.strokeWidth ?? 1
          ctx.lineCap = layer.strokeLinecap ?? 'butt'
          ctx.stroke(path)
        }
      }
      ctx.restore()
    }
  }
}

export function printBall(ctx: CanvasRenderingContext2D, avatar: number, color: string) {
  const ivory = color === colors[0]
  ctx.fillStyle = color === colors[7] ? '#fff9e7' : '#162f46'
  if (ivory) {
    // The white ball has a fine alignment line halfway between the two marks.
    for (const x of [0, 256, 512]) {
      ctx.fill(new Path2D(`M${x - 24} 128l17 -2v4zM${x + 24} 128l-17 -2v4z`))
      ctx.fillRect(x - 3, 125, 6, 6)
    }
  } else ctx.fillRect(0, 110, 512, 36)

  // Opposite faces, fixed in ball space even after a putt comes to rest.
  const shapes = artwork(avatar)
  // The koala has unusually wide ears.
  const scale = avatar === 4 ? 0.31 : 0.35
  for (const x of [128, 384]) {
    ctx.save()
    ctx.translate(x, 128)
    if (!ivory) {
      ctx.beginPath()
      ctx.arc(0, 0, 20.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = colors[0]
      ctx.beginPath()
      ctx.arc(0, 0, 19, 0, Math.PI * 2)
      ctx.fill()
    }
    stamp(ctx, shapes, scale)
    ctx.restore()
  }
}
