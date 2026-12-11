// Builds samples/sample.pdf: 3 pages with typos to fix, a tinted box, and one rotated page.
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { writeFileSync } from 'node:fs'

const doc = await PDFDocument.create()
const helv = await doc.embedFont(StandardFonts.Helvetica)
const bold = await doc.embedFont(StandardFonts.HelveticaBold)
const times = await doc.embedFont(StandardFonts.TimesRoman)
for (let n = 0; n < 3; n++) {
  const p = doc.addPage([595, 842])
  p.drawRectangle({ x: 0, y: 772, width: 595, height: 70, color: rgb(0.96, 0.96, 0.97) })
  p.drawText('Certificate of Completion', { x: 72, y: 795, size: 22, font: bold })
  p.drawText('Name: Jonh Smith', { x: 72, y: 700, size: 12, font: helv })
  p.drawText('Date: 2026-12-11', { x: 72, y: 680, size: 12, font: helv })
  p.drawText('This certifies that the above named person has completed the course.', { x: 72, y: 640, size: 11, font: times })
  p.drawRectangle({ x: 72, y: 520, width: 451, height: 60, color: rgb(1, 0.98, 0.8) })
  p.drawText('Reviewer: Alise Johnson', { x: 84, y: 545, size: 12, font: helv })
  p.drawText('Signature: ____________________', { x: 72, y: 200, size: 12, font: helv })
  // A name typed on an underscore blank, and one on a drawn line: fixing either must keep the line.
  p.drawText('Prepared by: ______________________________', { x: 72, y: 300, size: 12, font: helv })
  p.drawText('Manuel Dela Cruz', { x: 160, y: 300, size: 12, font: helv })
  p.drawText('Approved by:', { x: 72, y: 260, size: 12, font: helv })
  p.drawLine({ start: { x: 150, y: 258 }, end: { x: 360, y: 258 }, thickness: 0.8, color: rgb(0, 0, 0) })
  p.drawText('Mariel Santos', { x: 160, y: 260, size: 12, font: helv })
  p.drawText(`Page ${n + 1}`, { x: 280, y: 40, size: 10, font: helv, color: rgb(0.5, 0.5, 0.5) })
  if (n === 2) p.setRotation(degrees(90))
}
writeFileSync(new URL('./sample.pdf', import.meta.url), await doc.save())
console.log('wrote samples/sample.pdf')
