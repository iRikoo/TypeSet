import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, type PDFObject } from 'pdf-lib'

/** scanned: no page has any text. signed: an AcroForm signature field carries a value. */
export async function detectWarnings(bytes: Uint8Array, wordCounts: number[]): Promise<{ scanned: boolean; signed: boolean }> {
  const scanned = wordCounts.length > 0 && wordCounts.every((n) => n === 0)
  let signed = false
  try {
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false })
    const ctx = doc.context
    const deref = (o: PDFObject | undefined) => (o instanceof PDFRef ? ctx.lookup(o) : o)
    const acro = deref(doc.catalog.get(PDFName.of('AcroForm')))
    const seen = new Set<PDFObject>()
    const visit = (o: PDFObject | undefined, inheritedFT?: PDFObject) => {
      const field = deref(o)
      if (!(field instanceof PDFDict) || seen.has(field)) return
      seen.add(field)
      const ft = field.get(PDFName.of('FT')) ?? inheritedFT
      if (ft === PDFName.of('Sig') && field.get(PDFName.of('V'))) signed = true
      const kids = deref(field.get(PDFName.of('Kids')))
      if (kids instanceof PDFArray) kids.asArray().forEach((k) => visit(k, ft))
    }
    if (acro instanceof PDFDict) {
      const fields = deref(acro.get(PDFName.of('Fields')))
      if (fields instanceof PDFArray) fields.asArray().forEach((f) => visit(f))
    }
  } catch {
    // Unreadable structure: no signature warning rather than a crash.
  }
  return { scanned, signed }
}
