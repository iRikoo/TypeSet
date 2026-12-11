import { describe, expect, it } from 'vitest'
import { groupLines, selectWords, toSelLines } from '../src/lib/edit/selection'
import type { FixTextEdit, Word } from '../src/lib/types'

const w = (text: string, x: number, baseline: number, width = 30): Word =>
  ({ text, rect: { x, y: baseline - 10, w: width, h: 12 }, baseline, fontName: 'Helvetica', size: 12 })

// Line 1 at baseline 100, line 2 at 120, line 3 at 140.
const words = [
  w('Name:', 72, 100), w('Jonh', 110, 100), w('Smith', 145, 100),
  w('Lives', 72, 120), w('in', 110, 120, 12), w('Manila', 130, 120),
  w('Date:', 72, 140), w('today', 110, 140),
]

describe('groupLines', () => {
  it('groups by baseline and sorts left to right', () => {
    const lines = groupLines([...words].reverse())
    expect(lines.map((l) => l.words.map((x) => x.text).join(' '))).toEqual(['Name: Jonh Smith', 'Lives in Manila', 'Date: today'])
  })
})

describe('selectWords', () => {
  const texts = (sel: Word[][]) => sel.map((l) => l.map((x) => x.text).join(' '))
  it('selects a phrase on one line', () => {
    expect(texts(selectWords(words, { x: 112, y: 95 }, { x: 160, y: 96 }))).toEqual(['Jonh Smith'])
  })
  it('selects across lines like text selection, in either drag direction', () => {
    const down = selectWords(words, { x: 112, y: 95 }, { x: 115, y: 135 })
    expect(texts(down)).toEqual(['Jonh Smith', 'Lives in Manila', 'Date: today'])
    expect(texts(selectWords(words, { x: 115, y: 135 }, { x: 112, y: 95 }))).toEqual(texts(down))
  })
  it('stops at the end point on the last line', () => {
    expect(texts(selectWords(words, { x: 75, y: 115 }, { x: 105, y: 135 }))).toEqual(['Lives in Manila', 'Date:'])
  })
})

describe('toSelLines', () => {
  it('shows earlier fixes in place of the words they replaced', () => {
    const fix: FixTextEdit = { id: 'f1', type: 'fixText', page: 0, rect: words[1].rect, baseline: 100, newText: 'John', size: 12, color: [0, 0, 1], font: 'Helvetica' }
    const [line] = toSelLines([[words[1], words[2]]], [fix])
    expect(line.text).toBe('John Smith')
    expect(line.replaces).toEqual(['f1'])
    expect(line.rect).toEqual({ x: 110, y: 90, w: 65, h: 12 })
    expect(line.color).toEqual([0, 0, 1])
  })
})
