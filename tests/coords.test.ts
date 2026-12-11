import { describe, expect, it } from 'vitest'
import { pagePointToPdfLib, pageRectToPdfLib, pageToScreen, screenToPage } from '../src/lib/pdf/coords'
import type { PageInfo } from '../src/lib/types'

const a4: PageInfo = { width: 595, height: 842, rotation: 0, mediaWidth: 595, mediaHeight: 842, cropX: 0, cropY: 0 }

describe('screen ↔ page', () => {
  it('scales both ways', () => {
    expect(screenToPage(150, 300, 1.5)).toEqual({ x: 100, y: 200 })
    expect(pageToScreen(100, 200, 1.5)).toEqual({ px: 150, py: 300 })
  })
})

describe('pageRectToPdfLib', () => {
  it('flips y on an unrotated page', () => {
    expect(pageRectToPdfLib({ x: 72, y: 60, w: 100, h: 14 }, a4)).toEqual({ x: 72, y: 768, w: 100, h: 14, rotate: 0 })
  })

  it('shifts by a non-zero crop origin', () => {
    const cropped = { ...a4, cropX: 10, cropY: 20 }
    expect(pageRectToPdfLib({ x: 72, y: 60, w: 100, h: 14 }, cropped)).toEqual({ x: 82, y: 788, w: 100, h: 14, rotate: 0 })
  })

  it('maps corners of a 90° page', () => {
    const r90: PageInfo = { ...a4, width: 842, height: 595, rotation: 90 }
    expect(pagePointToPdfLib(0, 0, r90)).toEqual({ x: 0, y: 0 })
    expect(pagePointToPdfLib(842, 595, r90)).toEqual({ x: 595, y: 842 })
    expect(pageRectToPdfLib({ x: 0, y: 0, w: 10, h: 10 }, r90).rotate).toBe(90)
  })

  it('maps corners of 180° and 270° pages onto the media box', () => {
    const r180: PageInfo = { ...a4, rotation: 180 }
    expect(pagePointToPdfLib(0, 0, r180)).toEqual({ x: 595, y: 0 })
    expect(pagePointToPdfLib(595, 842, r180)).toEqual({ x: 0, y: 842 })
    const r270: PageInfo = { ...a4, width: 842, height: 595, rotation: 270 }
    expect(pagePointToPdfLib(0, 0, r270)).toEqual({ x: 595, y: 842 })
    expect(pagePointToPdfLib(842, 595, r270)).toEqual({ x: 0, y: 0 })
  })
})
