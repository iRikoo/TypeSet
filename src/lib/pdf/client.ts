import type { Edit, EraseArea, PageInfo, Rect, Word } from '../types'
import type { Removable } from './removables'
import type { Res } from './rpc'
import type { FixArea, RestoredGlyph } from './redact'

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<Res>) => {
    const p = pending.get(e.data.id)
    if (!p) return
    pending.delete(e.data.id)
    if (e.data.error !== undefined) p.reject(new Error(e.data.error))
    else p.resolve(e.data.result)
  }
  worker.onerror = (e) => {
    const err = new Error(e.message || 'The PDF engine failed to load.')
    for (const p of pending.values()) p.reject(err)
    pending.clear()
  }
  return worker
}

function call<T>(method: string, args: unknown[], transfer: Transferable[] = []): Promise<T> {
  const id = ++seq
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject })
    getWorker().postMessage({ id, method, args }, transfer)
  })
}

/** Copy, then move the copy: the caller keeps its own bytes. */
const moved = (bytes: Uint8Array) => {
  const copy = bytes.slice()
  return { copy, transfer: [copy.buffer] }
}

export const pdfClient = {
  openPdf(bytes: Uint8Array) {
    const { copy, transfer } = moved(bytes)
    return call<{ ok: true; pages: PageInfo[] } | { ok: false; reason: 'encrypted' | 'invalid' }>('openPdf', [copy], transfer)
  },
  renderPage(index: number, scale: number, fixes: FixArea[] = [], erases: EraseArea[] = []) {
    return call<{ width: number; height: number; rgba: Uint8ClampedArray; restored: RestoredGlyph[] }>('renderPage', [index, scale, fixes, erases])
  },
  getRemovables(index: number) {
    return call<Removable[]>('getRemovables', [index])
  },
  getSignatureFields() {
    return call<{ page: number; rect: Rect }[]>('getSignatureFields', [])
  },
  getWords(index: number) {
    return call<Word[]>('getWords', [index])
  },
  exportPdf(original: Uint8Array, edits: Edit[]) {
    const { copy, transfer } = moved(original)
    return call<Uint8Array>('exportPdf', [copy, edits], transfer)
  },
  detectWarnings(bytes: Uint8Array) {
    const { copy, transfer } = moved(bytes)
    return call<{ scanned: boolean; signed: boolean }>('detectWarnings', [copy], transfer)
  },
}
