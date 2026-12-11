/** Pointer drag with capture: reports cumulative screen-pixel deltas, then the final delta once on release. */
export function startDrag(
  e: PointerEvent,
  onMove: (dx: number, dy: number) => void,
  onEnd: (dx: number, dy: number) => void,
) {
  e.preventDefault()
  e.stopPropagation()
  const target = e.currentTarget as HTMLElement
  target.setPointerCapture(e.pointerId)
  const x0 = e.clientX
  const y0 = e.clientY
  const move = (ev: PointerEvent) => onMove(ev.clientX - x0, ev.clientY - y0)
  const up = (ev: PointerEvent) => {
    target.removeEventListener('pointermove', move)
    target.removeEventListener('pointerup', up)
    target.removeEventListener('pointercancel', up)
    onEnd(ev.clientX - x0, ev.clientY - y0)
  }
  target.addEventListener('pointermove', move)
  target.addEventListener('pointerup', up)
  target.addEventListener('pointercancel', up)
}

export const cssFont: Record<string, { family: string; weight: number }> = {
  Helvetica: { family: 'Helvetica, Arial, sans-serif', weight: 400 },
  HelveticaBold: { family: 'Helvetica, Arial, sans-serif', weight: 700 },
  TimesRoman: { family: '"Times New Roman", Times, serif', weight: 400 },
  TimesRomanBold: { family: '"Times New Roman", Times, serif', weight: 700 },
  Courier: { family: '"Courier New", Courier, monospace', weight: 400 },
  CourierBold: { family: '"Courier New", Courier, monospace', weight: 700 },
}

export const rgbCss = (c: [number, number, number]) =>
  `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)})`

export const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
export const rgbToHex = (c: [number, number, number]) =>
  '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
