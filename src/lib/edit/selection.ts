import type { FixTextEdit, FontKey, Rect, Word } from '../types'

/** A visual line of horizontal words, left to right. */
export type Line = { baseline: number; top: number; bottom: number; words: Word[] }

/** Group horizontal words into visual lines by baseline, top to bottom. */
export function groupLines(words: Word[]): Line[] {
  const sorted = words.filter((w) => !w.vertical).sort((a, b) => a.baseline - b.baseline || a.rect.x - b.rect.x)
  const lines: Line[] = []
  for (const w of sorted) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(w.baseline - last.baseline) <= Math.max(w.size, 1) * 0.4) {
      last.words.push(w)
      last.top = Math.min(last.top, w.rect.y)
      last.bottom = Math.max(last.bottom, w.rect.y + w.rect.h)
    } else {
      lines.push({ baseline: w.baseline, top: w.rect.y, bottom: w.rect.y + w.rect.h, words: [w] })
    }
  }
  for (const l of lines) l.words.sort((a, b) => a.rect.x - b.rect.x)
  return lines
}

function lineAt(lines: Line[], y: number): number {
  let best = -1
  let dist = Infinity
  lines.forEach((l, i) => {
    const d = y < l.top ? l.top - y : y > l.bottom ? y - l.bottom : 0
    if (d < dist) { dist = d; best = i }
  })
  return best
}

/**
 * Words between two drag points, like selecting text: the first line from the start point on, whole lines
 * in between, and the last line up to the end point. Returns one array of words per selected line.
 */
export function selectWords(words: Word[], a: { x: number; y: number }, b: { x: number; y: number }): Word[][] {
  const lines = groupLines(words)
  if (!lines.length) return []
  let la = lineAt(lines, a.y)
  let lb = lineAt(lines, b.y)
  let start = a
  let end = b
  if (la > lb || (la === lb && a.x > b.x)) { [la, lb] = [lb, la]; [start, end] = [end, start] }
  const out: Word[][] = []
  for (let i = la; i <= lb; i++) {
    const sel = lines[i].words.filter(
      (w) => (i !== la || w.rect.x + w.rect.w > start.x) && (i !== lb || w.rect.x < end.x),
    )
    if (sel.length) out.push(sel)
  }
  return out
}

const union = (rs: Rect[]): Rect => {
  const x0 = Math.min(...rs.map((r) => r.x))
  const y0 = Math.min(...rs.map((r) => r.y))
  const x1 = Math.max(...rs.map((r) => r.x + r.w))
  const y1 = Math.max(...rs.map((r) => r.y + r.h))
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** One selected line, ready to edit: what it currently reads (earlier fixes included) and where it sits. */
export type SelLine = {
  rect: Rect
  baseline: number
  size: number
  fontName: string
  color: [number, number, number]
  text: string
  /** Earlier Fix Text edits this line takes over; they're removed when it's applied. */
  replaces: string[]
  /** Font and offset of the earlier fix, when the line is exactly one earlier fix. */
  font?: FontKey
  dx: number
  dy: number
}

/**
 * Turn selected words into editable lines. Words already replaced by an earlier fix show that fix's text,
 * and the fix's area joins the line so applying the new text supersedes it cleanly.
 */
export function toSelLines(selection: Word[][], fixes: FixTextEdit[]): SelLine[] {
  const used = new Set<string>()
  return selection.map((words) => {
    type Item = { x: number; text: string; rect: Rect }
    const items: Item[] = []
    const replaces: string[] = []
    let color: [number, number, number] = words[0].color ?? [0, 0, 0]
    for (const w of words) {
      const fix = fixes.find((f) => overlaps(f.rect, w.rect))
      if (!fix) { items.push({ x: w.rect.x, text: w.text, rect: w.rect }); continue }
      if (used.has(fix.id)) continue
      used.add(fix.id)
      replaces.push(fix.id)
      color = fix.color
      if (fix.newText) items.push({ x: fix.textX ?? fix.rect.x, text: fix.newText, rect: fix.rect })
      else items.push({ x: fix.rect.x, text: '', rect: fix.rect })
    }
    items.sort((p, q) => p.x - q.x)
    const first = words[0]
    const only = replaces.length === 1 && items.length === 1 ? fixes.find((f) => f.id === replaces[0]) : undefined
    const rect = union([...words.map((w) => w.rect), ...items.map((i) => i.rect)])
    return {
      font: replaces.length ? fixes.find((f) => f.id === replaces[0])?.font : undefined,
      dx: only ? (only.textX ?? only.rect.x) - rect.x : 0,
      dy: only ? (only.textY ?? only.baseline) - first.baseline : 0,
      rect,
      baseline: first.baseline,
      size: Math.max(...words.map((w) => w.size)),
      fontName: first.fontName,
      color,
      text: items.map((i) => i.text).filter(Boolean).join(' '),
      replaces,
    }
  })
}
