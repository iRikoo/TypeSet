export const MAX_BYTES = 50 * 1024 * 1024

export function validateFile(_name: string, bytes: Uint8Array): { ok: true } | { ok: false; message: string } {
  const magic = [0x25, 0x50, 0x44, 0x46, 0x2d] // %PDF-
  if (bytes.length < magic.length || magic.some((b, i) => bytes[i] !== b)) {
    return { ok: false, message: 'Please choose a PDF file.' }
  }
  if (bytes.length > MAX_BYTES) return { ok: false, message: 'File is larger than 50 MB.' }
  return { ok: true }
}
