# TypeSet

TypeSet is a browser-only PDF editor for the small fixes people actually need:

- **Fix Text**: click a misspelled word or wrong name and type the correction. The original glyphs are
  **removed from the file** with MuPDF redaction, not just hidden behind a white box, so search and
  copy-paste find only the new text.
- **Add Text**: place new text anywhere, 8–72 pt, any colour.
- **Sign**: draw a signature or upload a PNG/JPEG, then move and resize it.
- **Remove**: take out an existing signature, image, drawing, stamp or annotation with one click, or drag a
  box to erase an area. Signed PDFs get a one-click **Remove signature** button. Undo or Restore brings it back.

Light, Dark and System appearance; works on phones.

Download saves `<original-name>-edited.pdf`.

## Privacy

Your file never leaves your device. All parsing, rendering and saving happen in your browser
(MuPDF compiled to WebAssembly, in a Web Worker). There are no uploads.

The Vercel-hosted site counts page visits with [Vercel Web Analytics](https://vercel.com/docs/analytics), which
uses no cookies. It receives visit details such as the page address, referrer, country, browser and device type,
and never your PDF, its name or your edits. Other builds include no analytics.

## Limits

- Fix Text redraws the replacement with a standard PDF font (Helvetica, Times or Courier, picked to match
  the original). Characters outside those fonts (for example Chinese, Japanese or Korean) can't be used;
  the app tells you before you download.
- Fix Text works on horizontal text. Scanned pages have no real text, so Fix Text is turned off for them.
- Editing a digitally signed PDF invalidates its signature. The app warns you when it detects one, and can
  remove the signature field.
- Password-protected PDFs must be unlocked in another app first.
- Files up to 50 MB.

## Development

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run check      # type-check
npm run build      # production build in dist/
node samples/make-sample.mjs   # writes samples/sample.pdf, a 3-page test document
```

Pushing to `main` runs the tests, builds and deploys to GitHub Pages. The site also deploys as-is on Vercel
(framework preset: Vite, output: `dist`)
(`.github/workflows/deploy.yml`). Enable Pages with "GitHub Actions" as the source in the repo settings.

## Licence

AGPL-3.0-or-later, because this app uses [MuPDF.js](https://mupdf.com) (AGPL). See [LICENSE](LICENSE).
If you host a copy, you must offer its source code to your users. The footer links to the repository set in
`src/lib/site.ts` (`sourceUrl`); point it at your fork if you host a modified version.
