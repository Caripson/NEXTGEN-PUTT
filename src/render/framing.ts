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
  let header = 0
  for (const b of boxes) {
    const upper = b.group === 'header' || b.group === 'extra'
    if (upper) header = Math.max(header, b.bottom + 10)
    if (portrait) {
      if (upper) top = Math.max(top, b.bottom + 10)
      else bottom = Math.max(bottom, h - b.top + 12)
    } else if (b.group === 'footer') bottom = Math.max(bottom, h - b.top + 10)
    else if (b.group === 'header' && b.bottom < h * 0.31) top = Math.max(top, b.bottom + 9)
    else if ((b.left + b.right) / 2 < w / 2) left = Math.max(left, b.right + 10)
    else right = Math.max(right, w - b.left + 10)
  }
  // Leave enough of the scene to use even on an unusually short browser tab.
  left = Math.min(left, w * 0.39)
  right = Math.min(right, w * 0.39)
  top = Math.min(top, h * 0.33)
  bottom = Math.min(bottom, h * 0.43)
  return {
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
