export type Req = { id: number; method: string; args: unknown[] }
export type Res = { id: number; result?: unknown; error?: string }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createDispatcher(handlers: Record<string, (...a: any[]) => unknown>): (req: Req) => Promise<Res> {
  return async ({ id, method, args }) => {
    const handler = Object.prototype.hasOwnProperty.call(handlers, method) ? handlers[method] : undefined
    if (!handler) return { id, error: `Unknown method: ${method}` }
    try {
      return { id, result: await handler(...args) }
    } catch (err) {
      return { id, error: err instanceof Error ? err.message : String(err) }
    }
  }
}

/** ArrayBuffers inside a result that can be moved instead of copied. */
export function transferablesOf(value: unknown): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>()
  const visit = (v: unknown, depth: number) => {
    if (!v || typeof v !== 'object' || depth > 4) return
    if (ArrayBuffer.isView(v)) {
      if (v.buffer instanceof ArrayBuffer && v.byteOffset === 0 && v.byteLength === v.buffer.byteLength) out.add(v.buffer)
      return
    }
    if (v instanceof ArrayBuffer) return void out.add(v)
    for (const item of Array.isArray(v) ? v : Object.values(v)) visit(item, depth + 1)
  }
  visit(value, 0)
  return [...out]
}
