// The only place mupdf is loaded: a dynamic import so it stays out of the main bundle.
type MuPDF = typeof import('mupdf')
let cached: Promise<MuPDF> | null = null
export function loadMupdf(): Promise<MuPDF> {
  return (cached ??= import('mupdf'))
}
