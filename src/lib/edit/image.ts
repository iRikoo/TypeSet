/** Scale (w,h) to fit inside (maxW,maxH), keeping aspect ratio and never scaling up. */
export function fitInside(w: number, h: number, maxW: number, maxH: number): { w: number; h: number } {
  const k = Math.min(1, maxW / w, maxH / h)
  return { w: w * k, h: h * k }
}
