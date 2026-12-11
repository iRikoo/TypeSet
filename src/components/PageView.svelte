<script lang="ts">
  import type { FixTextEdit, Word } from '../lib/types'
  import { editor, addEdit, updateEdit, replaceEdits, removeEdit } from '../lib/edit/editor.svelte'
  import { selectWords, toSelLines, type SelLine } from '../lib/edit/selection'
  import type { FixResult } from './FixTextInput.svelte'
  import type { DistributiveOmit, Edit } from '../lib/types'
  import { doc, wordsFor, removablesFor, showToast } from '../lib/doc.svelte'
  import Spinner from './Spinner.svelte'
  import { ERASE_ONLY, type Removable } from '../lib/pdf/removables'
  import type { EraseArea, EraseEdit, Rect } from '../lib/types'
  import { pdfClient } from '../lib/pdf/client'
  import { screenToPage } from '../lib/pdf/coords'
  import { pickFallbackFont } from '../lib/pdf/fonts'
  import { hitTestWord } from '../lib/edit/hitTest'
  import type { FixArea, RestoredGlyph } from '../lib/pdf/redact'
  import { rgbCss, startDrag } from '../lib/edit/drag'
  import { cssFont } from '../lib/fontStyle'
  import { snapTargets, snapText } from '../lib/edit/snap'
  import type { FontKey } from '../lib/types'
  import { icons } from './icons'
  import TextBox from './TextBox.svelte'
  import SignatureBox from './SignatureBox.svelte'
  import FixTextInput from './FixTextInput.svelte'

  let containerWidth = $state(0)
  let canvas = $state<HTMLCanvasElement>()!
  let rendering = $state(true)
  // Show the spinner only if a render takes a moment, so quick re-renders do not flicker.
  let showSpinner = $state(false)
  $effect(() => {
    if (!rendering) { showSpinner = false; return }
    const t = setTimeout(() => (showSpinner = true), 250)
    return () => clearTimeout(t)
  })
  let firstPaint = $state(true)
  let pageWords = $state<Word[]>([])
  const words = $derived(pageWords.filter((w) => !w.vertical))
  let fixDrag = $state<null | { id: string; dx: number; dy: number }>(null)
  const fixBoxes = $state<Record<string, DOMRect>>({})
  let hovered = $state<Word | null>(null)
  let fixing = $state<SelLine[] | null>(null)
  let selecting = $state<null | { start: { x: number; y: number }; end: { x: number; y: number }; moved: boolean }>(null)
  const selection = $derived(selecting?.moved ? selectWords(words, selecting.start, selecting.end) : [])
  const highlights = $derived(selecting ? selection.flat().map((w) => w.rect) : fixing ? fixing.map((l) => l.rect) : [])

  const page = $derived(doc.pages[editor.page])
  const s = $derived(page && containerWidth ? Math.min(Math.max((containerWidth - 100) / page.width, 0.3), 1.6) : 1)
  const pageEdits = $derived(editor.edits.filter((e) => e.page === editor.page))
  const pageFixes = $derived(pageEdits.filter((e): e is FixTextEdit => e.type === 'fixText'))
  // Only what changes the rendered pixels: moving or retyping a replacement doesn't trigger a re-render.
  const fixAreas = $derived(
    pageEdits.flatMap((e): FixArea[] => (e.type === 'fixText' ? [{ rect: e.rect, baseline: e.baseline, size: e.size, originalSize: e.originalSize }] : [])),
  )
  const pageErases = $derived(pageEdits.filter((e): e is EraseEdit => e.type === 'erase'))
  const eraseAreas = $derived(pageErases.map((e): EraseArea => ({ rect: e.rect, only: e.only })))
  const fixKey = $derived(JSON.stringify([fixAreas, eraseAreas]))

  // Remove tool: click a detected item (signature field, image, drawing, annotation) or drag a box.
  let removables = $state<Removable[]>([])
  let target = $state<Removable | null>(null)
  let box = $state<null | { start: { x: number; y: number }; end: { x: number; y: number }; moved: boolean }>(null)
  const KIND_LABEL: Record<Removable['kind'], string> = {
    image: 'Image', drawing: 'Drawing', line: 'Line', annotation: 'Annotation', signature: 'Signature field',
  }
  const boxRect = (b: NonNullable<typeof box>): Rect => ({
    x: Math.min(b.start.x, b.end.x), y: Math.min(b.start.y, b.end.y),
    w: Math.abs(b.end.x - b.start.x), h: Math.abs(b.end.y - b.start.y),
  })
  const erased = (r: Rect) => pageErases.some((e) => r.x >= e.rect.x - 0.5 && r.y >= e.rect.y - 0.5 && r.x + r.w <= e.rect.x + e.rect.w + 0.5 && r.y + r.h <= e.rect.y + e.rect.h + 0.5)
  function targetAt(x: number, y: number): Removable | null {
    let best: Removable | null = null
    for (const r of removables) {
      const q = r.rect
      if (x < q.x - 2 || x > q.x + q.w + 2 || y < q.y - 2 || y > q.y + q.h + 2 || erased(q)) continue
      if (!best || q.w * q.h < best.rect.w * best.rect.h) best = r
    }
    return best
  }
  const padded = (r: Rect, p = 1.5): Rect => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p })
  let restored = $state<RestoredGlyph[]>([])

  // Render the current page; debounced so window resizes don't flood the worker.
  let token = 0
  $effect(() => {
    const index = editor.page
    const scale = s * Math.min(devicePixelRatio || 1, 2.5)
    const [fixes, erases]: [FixArea[], EraseArea[]] = JSON.parse(fixKey)
    if (!page || !containerWidth) return
    const t = ++token
    rendering = true
    const timer = setTimeout(async () => {
      try {
        const img = await pdfClient.renderPage(index, scale, fixes, erases)
        if (t !== token) return
        canvas.width = img.width
        canvas.height = img.height
        canvas.getContext('2d')!.putImageData(new ImageData(img.rgba as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0)
        doc.render = { page: index, rgba: img.rgba, width: img.width, scale }
        restored = img.restored
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'Could not render page.', 'error')
      } finally {
        if (t === token) { rendering = false; firstPaint = false }
      }
    }, 60)
    return () => clearTimeout(timer)
  })

  $effect(() => {
    const index = editor.page
    fixing = null
    hovered = null
    pageWords = []
    wordsFor(index).then((w) => { if (editor.page === index) pageWords = w })
  })

  $effect(() => {
    const index = editor.page
    removables = []
    target = null
    if (editor.tool !== 'erase') return
    removablesFor(index).then((r) => { if (editor.page === index) removables = r })
  })

  $effect(() => {
    if (editor.tool === 'fixText' && pageWords.length && !words.length)
      showToast('Fix Text works on horizontal text. Text on this page runs sideways.', 'warn', 6000)
  })

  const toPage = (e: PointerEvent | MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return screenToPage(e.clientX - r.left, e.clientY - r.top, s)
  }

  function existingFixAt(x: number, y: number) {
    return pageEdits.find(
      (e): e is FixTextEdit => e.type === 'fixText' && x >= e.rect.x && x <= e.rect.x + e.rect.w && y >= e.rect.y && y <= e.rect.y + e.rect.h,
    )
  }

  const overlaps = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

  /** Open the editor on an earlier fix, showing its current text. */
  function openFix(fix: FixTextEdit) {
    const under = words.filter((w) => overlaps(w.rect, fix.rect))
    if (under.length) fixing = toSelLines([under], pageFixes)
  }

  // Fix Text: click a word, or drag across text (a phrase, or several lines) to retype it all at once.
  function onDown(e: PointerEvent) {
    if (editor.tool === 'erase' && e.button === 0) {
      const p = toPage(e)
      box = { start: p, end: p, moved: false }
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      return
    }
    if (editor.tool !== 'fixText' || e.button !== 0) return
    if (fixing) return void (fixing = null)
    const p = toPage(e)
    selecting = { start: p, end: p, moved: false }
    hovered = null
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onMove(e: PointerEvent) {
    const p = toPage(e)
    if (editor.tool === 'erase') {
      if (box) box = { ...box, end: p, moved: box.moved || Math.hypot(p.x - box.start.x, p.y - box.start.y) * s > 4 }
      else target = targetAt(p.x, p.y)
      return
    }
    if (selecting) {
      const moved = selecting.moved || Math.hypot(p.x - selecting.start.x, p.y - selecting.start.y) * s > 4
      selecting = { ...selecting, end: p, moved }
      return
    }
    if (editor.tool !== 'fixText' || fixing) return
    hovered = hitTestWord(words, p.x, p.y)
  }

  function onUp() {
    if (editor.tool === 'erase' && box) {
      const b = box
      box = null
      if (b.moved) {
        const r = boxRect(b)
        if (r.w > 2 && r.h > 2) editor.selectedId = addEdit({ type: 'erase', page: editor.page, rect: r })
      } else if (target) {
        editor.selectedId = addEdit({ type: 'erase', page: editor.page, rect: padded(target.rect), only: ERASE_ONLY[target.kind] })
        target = null
      }
      return
    }
    const sel = selecting
    if (!sel) return
    selecting = null
    if (!sel.moved) {
      const existing = existingFixAt(sel.start.x, sel.start.y)
      if (existing) return openFix(existing)
      const w = hitTestWord(words, sel.start.x, sel.start.y)
      if (w) fixing = toSelLines([[w]], pageFixes)
      return
    }
    const picked = selectWords(words, sel.start, sel.end)
    if (picked.length) fixing = toSelLines(picked, pageFixes)
  }

  function onClick(e: MouseEvent) {
    const p = toPage(e)
    if (editor.tool === 'addText') {
      const size = 12
      editor.selectedId = addEdit({
        type: 'addText', page: editor.page, rect: { x: p.x, y: p.y - size * 0.6, w: 120, h: size * 1.2 },
        text: 'Text', size, color: [0, 0, 0], font: doc.textFont,
      })
      editor.tool = 'select'
    } else if (editor.tool === 'select') {
      editor.selectedId = null
    }
  }

  function applyFix(results: FixResult[], font: FontKey, offset: { dx: number; dy: number }) {
    const lines = fixing
    fixing = null
    if (!lines) return
    const moved = Math.abs(offset.dx) > 0.01 || Math.abs(offset.dy) > 0.01
    const removes = new Set<string>()
    const adds: DistributiveOmit<Edit, 'id'>[] = []
    lines.forEach((l, i) => {
      const r = results[i]
      if (!l.replaces.length && !moved && r.text === l.text && font === pickFallbackFont(l.fontName)) return // untouched line
      l.replaces.forEach((id) => removes.add(id))
      adds.push({
        type: 'fixText', page: editor.page, rect: l.rect, baseline: l.baseline, newText: r.text,
        size: r.size, originalSize: l.size, color: l.color, font,
        ...(moved ? { textX: l.rect.x + offset.dx, textY: l.baseline + offset.dy } : {}),
      })
    })
    if (!adds.length) return
    const ids = replaceEdits([...removes], adds) // one undo step for the whole selection
    editor.selectedId = ids[0]
  }

  /** Move a Fix Text replacement (not its redaction patch), snapping to the page's lines. Hold Alt to place freely. */
  function dragFix(ev: PointerEvent, e: FixTextEdit) {
    if (editor.tool !== 'select' && editor.tool !== 'fixText') return
    if (fixing) fixing = null
    editor.selectedId = e.id
    const targets = snapTargets(pageWords, editor.edits, e.id)
    const x0 = e.textX ?? e.rect.x
    const y0 = e.textY ?? e.baseline
    let moved = false
    startDrag(
      ev,
      (dx, dy, pe) => {
        if (!moved && Math.hypot(dx, dy) < 3) return
        moved = true
        const r = pe.altKey
          ? { x: x0 + dx / s, baseline: y0 + dy / s, guideX: null, guideY: null }
          : snapText(x0 + dx / s, y0 + dy / s, targets, 5 / s)
        fixDrag = { id: e.id, dx: r.x - x0, dy: r.baseline - y0 }
        doc.guides = { x: r.guideX, y: r.guideY }
      },
      () => {
        doc.guides = { x: null, y: null }
        const d = fixDrag
        fixDrag = null
        if (moved && d) updateEdit(e.id, { textX: x0 + d.dx, textY: y0 + d.dy })
        else if (!moved && editor.tool === 'fixText') openFix(e) // a tap in Fix Text edits it
      },
    )
  }

  /** Records each replacement's on-screen box so the selected one can be outlined. */
  function measure(el: SVGTextElement, id: string) {
    const update = () => { try { fixBoxes[id] = el.getBBox() as DOMRect } catch { /* not rendered yet */ } }
    update()
    return { update, destroy: () => delete fixBoxes[id] }
  }
</script>

<div class="stage" bind:clientWidth={containerWidth}>
  {#if page}
    <div class="paper" style="width:{page.width * s}px; height:{page.height * s}px">
      <canvas bind:this={canvas} style="width:100%; height:100%" class:dim={rendering && !firstPaint}></canvas>
      {#if firstPaint}<div class="shimmer"></div>{/if}
      {#if showSpinner}<div class="page-loading"><Spinner size={28} label="Rendering page" /></div>{/if}

      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div
        class="overlay tool-{editor.tool}"
        onpointerdown={onDown}
        onpointermove={onMove}
        onpointerup={onUp}
        onpointerleave={() => { hovered = null; target = null }}
        onclick={onClick}
      >
        <svg class="fixes" class:movable={editor.tool === 'select' || editor.tool === 'fixText'} width={page.width * s} height={page.height * s}>
          {#each restored as g}
            {@const gf = cssFont(pickFallbackFont(g.fontName))}
            <text x={g.x * s} y={g.y * s} font-size={g.size * s} font-family={gf.family} fill={rgbCss(g.color)}>_</text>
          {/each}
          {#each pageEdits as e (e.id)}
            {#if e.type === 'fixText'}
              {@const off = fixDrag?.id === e.id ? fixDrag : { dx: 0, dy: 0 }}
              {@const f = cssFont(e.font)}
              {#if editor.selectedId === e.id && fixBoxes[e.id]}
                {@const b = fixBoxes[e.id]}
                <rect class="sel" x={b.x + off.dx * s - 2} y={b.y + off.dy * s - 2} width={b.width + 4} height={b.height + 4} rx="2" />
              {/if}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <text
                use:measure={e.id + e.newText + e.font + e.size + s + (e.textX ?? '') + (e.textY ?? e.baseline)}
                x={((e.textX ?? e.rect.x) + off.dx) * s} y={((e.textY ?? e.baseline) + off.dy) * s}
                font-size={e.size * s} font-family={f.family} font-weight={f.weight} font-style={f.style}
                fill={rgbCss(e.color)} xml:space="preserve"
                onpointerdown={(ev) => dragFix(ev, e)}
                onclick={(ev) => ev.stopPropagation()}
              ><title>Drag to move · {editor.tool === 'fixText' ? 'click to edit' : 'Delete to remove'}</title>{e.newText}</text>
            {/if}
          {/each}
        </svg>

        {#each highlights as r}
          <div class="hl" style="left:{r.x * s - 1}px; top:{r.y * s - 1}px; width:{r.w * s + 2}px; height:{r.h * s + 2}px"></div>
        {/each}

        {#if hovered && !fixing && !selecting}
          <div class="hover" style="left:{hovered.rect.x * s - 2}px; top:{hovered.rect.y * s - 2}px; width:{hovered.rect.w * s + 4}px; height:{hovered.rect.h * s + 4}px"></div>
        {/if}

        {#each pageEdits as e (e.id)}
          {#if e.type === 'addText'}<TextBox edit={e} {s} words={pageWords} />
          {:else if e.type === 'signature'}<SignatureBox edit={e} {s} />{/if}
        {/each}

        {#if editor.tool === 'erase'}
          {#each pageErases as e (e.id)}
            <div class="erased" class:selected={editor.selectedId === e.id} style="left:{e.rect.x * s}px; top:{e.rect.y * s}px; width:{e.rect.w * s}px; height:{e.rect.h * s}px">
              <button class="restore" onpointerdown={(ev) => ev.stopPropagation()} onclick={(ev) => { ev.stopPropagation(); removeEdit(e.id) }} title="Bring back what was removed here">Restore</button>
            </div>
          {/each}
          {#if target && !box}
            <div class="target" style="left:{(target.rect.x - 2) * s}px; top:{(target.rect.y - 2) * s}px; width:{(target.rect.w + 4) * s}px; height:{(target.rect.h + 4) * s}px">
              <span>Remove {KIND_LABEL[target.kind].toLowerCase()}</span>
            </div>
          {/if}
          {#if box?.moved}
            {@const r = boxRect(box)}
            <div class="target band" style="left:{r.x * s}px; top:{r.y * s}px; width:{r.w * s}px; height:{r.h * s}px"></div>
          {/if}
        {/if}

        {#if doc.guides.x !== null}<div class="guide v" style="left:{doc.guides.x * s}px"></div>{/if}
        {#if doc.guides.y !== null}<div class="guide h" style="top:{doc.guides.y * s}px"></div>{/if}
      </div>

      {#if fixing}
        <FixTextInput lines={fixing} {s} words={pageWords} edits={editor.edits} onconfirm={applyFix} oncancel={() => (fixing = null)} />
      {/if}
    </div>

    {#if editor.tool === 'fixText' && !fixing}
      <p class="tip">Click a word, or drag across text to retype a phrase or several lines.</p>
    {:else if editor.tool === 'erase'}
      <p class="tip">Click a signature, image or drawing to remove it, or drag a box to erase an area.</p>
    {:else if editor.tool === 'addText'}
      <p class="tip">Click where the new text should go.</p>
    {/if}

    {#if doc.pages.length > 1}
      <div class="pager">
        <button class="icon-btn" disabled={editor.page === 0} onclick={() => editor.page--} aria-label="Previous page">{@html icons.back}</button>
        <span>{editor.page + 1} of {doc.pages.length}</span>
        <button class="icon-btn" disabled={editor.page === doc.pages.length - 1} onclick={() => editor.page++} aria-label="Next page">{@html icons.next}</button>
      </div>
    {/if}
  {/if}
</div>

<style>
  .stage { flex: 1; min-width: 0; overflow: auto; padding: 40px 40px 96px; display: flex; flex-direction: column; align-items: center; }
  .paper { position: relative; flex: none; background: #fff; border-radius: 3px; box-shadow: 0 2px 6px rgba(0,0,0,.06), 0 12px 40px rgba(0,0,0,.1), 0 0 0 0.5px rgba(0,0,0,.06); }
  canvas { display: block; border-radius: 3px; transition: opacity 0.2s var(--ease); }
  canvas.dim { opacity: 0.6; }
  .page-loading { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; color: #6e6e73; z-index: 3; animation: fadein 0.2s var(--ease); }
  .page-loading :global(.spinner) { padding: 14px; box-sizing: content-box; border-radius: 16px; background: rgba(255, 255, 255, 0.85); box-shadow: var(--shadow-md); backdrop-filter: blur(10px); }
  .shimmer { position: absolute; inset: 0; border-radius: 3px; pointer-events: none; background: linear-gradient(100deg, transparent 30%, rgba(0, 0, 0, 0.05) 50%, transparent 70%) #fff; background-size: 220% 100%; animation: shimmer 1.3s linear infinite; }
  @keyframes shimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @keyframes fadein { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .shimmer { animation: none; } }
  .overlay { position: absolute; inset: 0; }
  .tool-addText { cursor: text; }
  .tool-fixText { cursor: text; user-select: none; touch-action: none; }
  .tool-erase { cursor: crosshair; user-select: none; touch-action: none; }
  .target { position: absolute; pointer-events: none; border-radius: 4px; border: 1.5px dashed #ff3b30; background: rgba(255, 59, 48, 0.08); }
  .target span { position: absolute; left: -1.5px; bottom: calc(100% + 4px); padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; white-space: nowrap; color: #fff; background: #ff3b30; box-shadow: var(--shadow-sm); }
  .target.band { border-style: solid; }
  .erased { position: absolute; border-radius: 3px; border: 1px dashed color-mix(in srgb, var(--text-3) 70%, transparent); }
  .erased.selected { border-color: var(--accent); }
  .restore { position: absolute; right: -1px; top: -22px; height: 20px; padding: 0 8px; border: 0; border-radius: 6px; font-size: 11px; font-weight: 600; color: var(--accent); background: var(--surface); box-shadow: var(--shadow-md); cursor: pointer; opacity: 0; transition: opacity 0.15s var(--ease); }
  .erased:hover .restore, .erased.selected .restore { opacity: 1; }
  .hl { position: absolute; pointer-events: none; border-radius: 2px; background: color-mix(in srgb, var(--accent) 22%, transparent); mix-blend-mode: multiply; }
  .fixes { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
  .fixes.movable text { pointer-events: bounding-box; cursor: move; touch-action: none; }
  .fixes .sel { fill: none; stroke: var(--accent); stroke-width: 1.5; }
  .guide { position: absolute; z-index: 5; pointer-events: none; background: #ff2d55; }
  .guide.v { top: 0; bottom: 0; width: 1px; }
  .guide.h { left: 0; right: 0; height: 1px; }
  .hover { position: absolute; border-radius: 4px; background: var(--accent-soft); box-shadow: 0 0 0 1.5px var(--accent); pointer-events: none; }
  .tip { position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%); margin: 0; padding: 8px 16px; border-radius: 980px; font-size: 13px; color: var(--text-2); background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px); box-shadow: var(--shadow-md); border: 0.5px solid var(--hairline); pointer-events: none; }
  .pager { position: fixed; bottom: 24px; right: 28px; display: flex; align-items: center; gap: 4px; padding: 4px; border-radius: 980px; font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px); box-shadow: var(--shadow-md); border: 0.5px solid var(--hairline); }
  .pager .icon-btn { border-radius: 50%; width: 28px; height: 28px; }
  .pager span { padding: 0 4px; color: var(--text-2); }
</style>
