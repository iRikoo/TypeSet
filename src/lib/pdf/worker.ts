/// <reference lib="webworker" />
import { createDispatcher, transferablesOf, type Req } from './rpc'
import { getRemovables, getSignatureFields, getWords, openPdf, renderPage } from './service'
import { exportPdf } from './export'
import { detectWarnings } from './warnings'

let pageCount = 0

const dispatch = createDispatcher({
  async openPdf(bytes: Uint8Array) {
    const res = await openPdf(bytes)
    pageCount = res.ok ? res.pages.length : 0
    return res
  },
  renderPage,
  getWords,
  getRemovables,
  getSignatureFields,
  exportPdf,
  async detectWarnings(bytes: Uint8Array) {
    // Stop at the first page with text: only an all-empty document counts as scanned.
    const counts: number[] = []
    for (let i = 0; i < pageCount; i++) {
      const n = (await getWords(i)).length
      counts.push(n)
      if (n > 0) break
    }
    return detectWarnings(bytes, counts)
  },
})

self.onmessage = async (e: MessageEvent<Req>) => {
  const res = await dispatch(e.data)
  ;(self as unknown as DedicatedWorkerGlobalScope).postMessage(res, transferablesOf(res.result))
}
