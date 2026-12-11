import { describe, expect, it } from 'vitest'
import { createDispatcher, transferablesOf } from '../src/lib/pdf/rpc'

describe('createDispatcher', () => {
  const dispatch = createDispatcher({
    add: (a: number, b: number) => a + b,
    boom: () => { throw new Error('kaput') },
  })

  it('resolves known methods', async () => {
    expect(await dispatch({ id: 1, method: 'add', args: [2, 3] })).toEqual({ id: 1, result: 5 })
  })
  it('reports unknown methods', async () => {
    expect(await dispatch({ id: 2, method: 'x', args: [] })).toEqual({ id: 2, error: 'Unknown method: x' })
  })
  it('reports handler errors', async () => {
    expect(await dispatch({ id: 3, method: 'boom', args: [] })).toEqual({ id: 3, error: 'kaput' })
  })
  it('finds whole-buffer typed arrays to transfer', () => {
    const a = new Uint8Array(4)
    expect(transferablesOf({ rgba: a, n: 1 })).toEqual([a.buffer])
    expect(transferablesOf(new Uint8Array(a.buffer, 1, 2))).toEqual([])
  })
})
