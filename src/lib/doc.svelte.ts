import type { PageInfo, Word } from './types'
import { pdfClient } from './pdf/client'
import { editor } from './edit/editor.svelte'

export const doc = $state({
  pages: [] as PageInfo[],
  warnings: { scanned: false, signed: false },
  /** Text edits whose text the fallback font can't encode; Download is blocked while non-empty. */
  invalidIds: [] as string[],
  toast: null as null | { text: string; tone: 'info' | 'warn' | 'error' },
  /** Last render of the current page, for background sampling. */
  render: null as null | { page: number; rgba: Uint8ClampedArray; width: number; scale: number },
})

const wordCache = new Map<number, Promise<Word[]>>()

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
  doc.pages = pages
  doc.warnings = { scanned: false, signed: false }
  doc.invalidIds = []
  doc.render = null
}

export function closeDoc() {
  wordCache.clear()
  doc.pages = []
  doc.render = null
  editor.original = null
  editor.edits = []
  editor.fileName = ''
}
