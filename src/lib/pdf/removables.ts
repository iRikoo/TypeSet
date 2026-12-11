import type { Rect } from '../types'

export type RemovableKind = 'image' | 'drawing' | 'line' | 'annotation' | 'signature'
/** Something on a page the Remove tool can take out with one click. */
export type Removable = { kind: RemovableKind; rect: Rect }

/** What a click on a target removes: only its own kind of content. */
export const ERASE_ONLY: Record<RemovableKind, 'image' | 'drawing' | 'annotation'> = {
  image: 'image', drawing: 'drawing', line: 'drawing', annotation: 'annotation', signature: 'annotation',
}

type MuPage = import('mupdf').PDFPage
const toRect = (b: number[]): Rect => ({ x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] })
const near = (a: Rect, b: Rect, gap: number) =>
  a.x - gap < b.x + b.w && b.x - gap < a.x + a.w && a.y - gap < b.y + b.h && b.y - gap < a.y + a.h
const merge = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

/** Group nearby vector pieces (a hand-drawn signature is many small strokes) into one target each. */
export function clusterDrawings(pieces: Rect[], gap = 4): Rect[] {
  let groups = pieces.map((r) => ({ ...r }))
  let changed = true
  while (changed) {
    changed = false
    const out: Rect[] = []
    for (const r of groups) {
      const hit = out.findIndex((o) => near(o, r, gap))
      if (hit >= 0) { out[hit] = merge(out[hit], r); changed = true } else out.push(r)
    }
    groups = out
  }
  return groups
}

/** Images, drawings, annotations and signature fields on a page: the usual forms of an existing signature. */
export function findRemovables(page: MuPage): Removable[] {
  const [, , pw, ph] = page.getBounds()
  const out: Removable[] = []
  const pieces: Rect[] = []
  const st = page.toStructuredText('preserve-images,vectors')
  st.walk({
    onImageBlock(bbox) {
      const r = toRect(bbox)
      if (r.w * r.h < pw * ph * 0.6) out.push({ kind: 'image', rect: r }) // skip full-page scans/backgrounds
    },
    onVector(bbox) {
      const r = toRect(bbox)
      if (r.w * r.h > pw * ph * 0.25) return // frames and page backgrounds
      // Long thin rules (signature lines, table borders) stay separate, so removing a signature keeps its line.
      if ((r.h < 2 && r.w > 30) || (r.w < 2 && r.h > 30)) out.push({ kind: 'line', rect: r })
      else pieces.push(r)
    },
  })
  st.destroy()
  for (const r of clusterDrawings(pieces)) out.push({ kind: 'drawing', rect: r })
  for (const a of page.getAnnotations()) {
    if (['Link', 'Popup', 'Redact', 'Widget'].includes(a.getType())) continue
    out.push({ kind: 'annotation', rect: toRect(a.getBounds()) })
  }
  for (const w of page.getWidgets()) if (w.getFieldType() === 'signature') out.push({ kind: 'signature', rect: toRect(w.getBounds()) })
  return out
}
