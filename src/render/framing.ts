/** Viewport and touch areas are measured in CSS pixels. No layout reads per frame. */
export interface HudBox {
  left: number
  right: number
  top: number
  bottom: number
  group: 'header' | 'extra' | 'side' | 'footer'
}
export interface HudGeometry {
  width: number
  height: number
  boxes: HudBox[]
}

/** Keep the entire inspection view between the header and the controls on a
 * tall display, or in the central lane between the side panels on a wide one. */
export function playableArea({ width: w, height: h, boxes }: HudGeometry) {
  const portrait = h >= w
  let left = w * 0.11,
    right = left,
    top = h * 0.14,
    bottom = top
  // Include the screen-space circles around the ball and cup at a distance.
  const pad = 21
  let header = 0
  for (const b of boxes) {
    const upper = b.group === 'header' || b.group === 'extra'
    if (upper) header = Math.max(header, b.bottom + 10)
    if (portrait) {
      if (upper) top = Math.max(top, b.bottom + pad)
      else bottom = Math.max(bottom, h - b.top + pad)
    } else if (b.group === 'footer') bottom = Math.max(bottom, h - b.top + pad)
    else if (b.group === 'header' && b.bottom < h * 0.31) top = Math.max(top, b.bottom + pad)
    else if ((b.left + b.right) / 2 < w / 2) left = Math.max(left, b.right + pad)
    else right = Math.max(right, w - b.left + pad)
  }
  // Leave enough of the scene to use even on an unusually short browser tab.
  left = Math.min(left, w * 0.39)
  right = Math.min(right, w * 0.39)
  top = Math.min(top, h * 0.33)
  bottom = Math.min(bottom, h * 0.525)
  // A large fixed-strength panel can reach halfway up a landscape
  // phone. Use its top edge independently of the handedness of the player.
  const sideTop = Math.min(
    h,
    ...boxes.filter((b) => b.group === 'side' && b.bottom - b.top > 100).map((b) => b.top),
  )
  return {
    sideTop,
    width: w,
    height: h,
    header,
    safeX: 1 - (left + right) / w,
    safeY: 1 - (top + bottom) / h,
    shiftX: (right - left) / (2 * w),
    shiftY: (bottom - top) / (2 * h),
  }
}
export type PlayableArea = ReturnType<typeof playableArea>
