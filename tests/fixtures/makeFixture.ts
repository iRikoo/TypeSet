import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

export const DEFAULT_LINES = ['Name: Jonh Smith', 'Date: 2026-12-11']

/** A4 page, Helvetica 12 pt, lines at x=72 starting at baseline y=770 (from bottom), 20 pt spacing. */
export async function makeFixture(opts: { rotate?: 0 | 90; lines?: string[] } = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842])
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const lines = opts.lines ?? DEFAULT_LINES
  lines.forEach((line, i) => {
    page.drawText(line, { x: 72, y: 770 - i * 20, size: 12, font, color: rgb(0, 0, 0) })
  })
  if (opts.rotate) page.setRotation(degrees(opts.rotate))
  return doc.save()
}

/** 8x8 grey PNG, built by hand so tests need no image files. */
export async function tinyPng(size = 10): Promise<Uint8Array> {
  // Minimal PNG encoder (RGBA, no compression via stored deflate blocks).
  const { deflateSync } = await import('node:zlib')
  const raw = new Uint8Array((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0
    for (let x = 0; x < size; x++) {
      const o = y * (size * 4 + 1) + 1 + x * 4
      raw[o] = 40; raw[o + 1] = 40; raw[o + 2] = 40; raw[o + 3] = 255
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf: Uint8Array) => {
    let c = 0xffffffff
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length)
    const dv = new DataView(out.buffer)
    dv.setUint32(0, data.length)
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
    out.set(data, 8)
    dv.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)))
    return out
  }
  const ihdr = new Uint8Array(13)
  const dv = new DataView(ihdr.buffer)
  dv.setUint32(0, size); dv.setUint32(4, size)
  ihdr[8] = 8; ihdr[9] = 6
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', new Uint8Array(deflateSync(raw))),
    chunk('IEND', new Uint8Array()),
  ]
  const total = parts.reduce((n, p) => n + p.length, 0)
  const png = new Uint8Array(total)
  let off = 0
  for (const p of parts) { png.set(p, off); off += p.length }
  return png
}

/** One page containing only an embedded PNG, no text. */
export async function makeScannedFixture(): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const page = doc.addPage([595, 842])
  const img = await doc.embedPng(await tinyPng(16))
  page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 })
  return doc.save()
}

/** makeFixture() saved through MuPDF with AES-256 encryption, user password "test". */
export async function makeEncryptedFixture(): Promise<Uint8Array> {
  const mupdf = await import('mupdf')
  const doc = new mupdf.PDFDocument(await makeFixture())
  const buf = doc.saveToBuffer('encrypt=aes-256,user-password=test,owner-password=owner')
  return buf.asUint8Array().slice()
}

/** makeFixture() plus an AcroForm /Sig field whose /V is a signature dictionary. */
export async function makeSignedFixture(): Promise<Uint8Array> {
  const { PDFName, PDFString } = await import('pdf-lib')
  const doc = await PDFDocument.load(await makeFixture())
  const ctx = doc.context
  const sigValue = ctx.obj({ Type: 'Sig', Filter: 'Adobe.PPKLite', SubFilter: 'adbe.pkcs7.detached' })
  const field = ctx.obj({ FT: 'Sig', T: PDFString.of('Signature1'), V: ctx.register(sigValue) })
  const fieldRef = ctx.register(field)
  const acroForm = ctx.obj({ Fields: [fieldRef], SigFlags: 3 })
  doc.catalog.set(PDFName.of('AcroForm'), ctx.register(acroForm))
  return doc.save()
}
