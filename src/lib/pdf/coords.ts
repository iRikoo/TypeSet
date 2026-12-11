import type { PageInfo, Rect } from '../types'

export function screenToPage(px: number, py: number, scale: number): { x: number; y: number } {
  return { x: px / scale, y: py / scale }
}

export function pageToScreen(x: number, y: number, scale: number): { px: number; py: number } {
  return { px: x * scale, py: y * scale }
}

/**
 * Displayed page point (top-left origin, y down, after /Rotate) → PDF user space
 * (bottom-left origin, unrotated), which is what pdf-lib draws in.
 */
export function pagePointToPdfLib(x: number, y: number, page: PageInfo): { x: number; y: number } {
  const { mediaWidth: mw, mediaHeight: mh, cropX: cx, cropY: cy } = page
  switch (page.rotation) {
    case 90:
      return { x: cx + y, y: cy + x }
    case 180:
      return { x: cx + mw - x, y: cy + y }
    case 270:
      return { x: cx + mw - y, y: cy + mh - x }
    default:
      return { x: cx + x, y: cy + mh - y }
  }
}

/**
 * Rect in displayed page space → pdf-lib anchor (the rect's displayed bottom-left corner),
 * plus the counter-clockwise rotation to pass to pdf-lib so content appears upright.
 */
export function pageRectToPdfLib(
  r: Rect,
  page: PageInfo,
): { x: number; y: number; w: number; h: number; rotate: number } {
  const p = pagePointToPdfLib(r.x, r.y + r.h, page)
  return { x: p.x, y: p.y, w: r.w, h: r.h, rotate: page.rotation }
}
