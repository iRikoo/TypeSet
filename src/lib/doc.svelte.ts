import type { FontKey, PageInfo, Word } from './types'
import type { Removable } from './pdf/removables'
import { pdfClient } from './pdf/client'
import { editor } from './edit/editor.svelte'

export const doc = $state({
  pages: [] as PageInfo[],
  warnings: { scanned: false, signed: false },
  /** Text edits whose text the fallback font can't encode; Download is blocked while non-empty. */
  invalidIds: [] as string[],
  toast: null as null | { text: string; tone: 'info' | 'warn' | 'error' },
  /** Last render of the current page. */
  /** Alignment guides shown while dragging text (page points). */
  guides: { x: null as number | null, y: null as number | null },
  /** Font used for the next new text box: the last one picked. */
  textFont: 'Helvetica' as FontKey,
  render: null as null | { page: number; rgba: Uint8ClampedArray; width: number; scale: number },
})

const wordCache = new Map<number, Promise<Word[]>>()
const removableCache = new Map<number, Promise<Removable[]>>()

export function removablesFor(page: number): Promise<Removable[]> {
  let r = removableCache.get(page)
  if (!r) {
    r = pdfClient.getRemovables(page)
    removableCache.set(page, r)
  }
  return r
}

export function wordsFor(page: number): Promise<Word[]> {
  let w = wordCache.get(page)
  if (!w) {
    w = pdfClient.getWords(page)
    wordCache.set(page, w)
  }
  return w
}

let toastTimer: ReturnType<typeof setTimeout> | undefined
export function showToast(text: string, tone: 'info' | 'warn' | 'error' = 'info', ms = 4000) {
  doc.toast = { text, tone }
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (doc.toast = null), ms)
}

export function loadDoc(pages: PageInfo[]) {
  wordCache.clear()
  removableCache.clear()
  doc.pages = pages
  doc.warnings = { scanned: false, signed: false }
  doc.invalidIds = []
  doc.render = null
}

export function closeDoc() {
  wordCache.clear()
  removableCache.clear()
  doc.pages = []
  doc.render = null
  editor.original = null
  editor.edits = []
  editor.fileName = ''
}
