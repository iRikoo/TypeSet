<script lang="ts">
  import type { FixTextEdit, Word } from '../lib/types'
  import { editor, addEdit, updateEdit } from '../lib/edit/editor.svelte'
  import { doc, wordsFor, showToast } from '../lib/doc.svelte'
  import { pdfClient } from '../lib/pdf/client'
  import { screenToPage } from '../lib/pdf/coords'
  import { pickFallbackFont } from '../lib/pdf/fonts'
  import { hitTestWord } from '../lib/edit/hitTest'
  import type { FixArea, RestoredGlyph } from '../lib/pdf/redact'
  import { OVERLAP_WARNING } from '../lib/edit/fit'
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
  let pageWords = $state<Word[]>([])
  const words = $derived(pageWords.filter((w) => !w.vertical))
  let fixDrag = $state<null | { id: string; dx: number; dy: number }>(null)
  const fixBoxes = $state<Record<string, DOMRect>>({})
  let hovered = $state<Word | null>(null)
  let fixing = $state<null | { word: Word; existing?: FixTextEdit }>(null)

  const page = $derived(doc.pages[editor.page])
  const s = $derived(page && containerWidth ? Math.min(Math.max((containerWidth - 100) / page.width, 0.3), 1.6) : 1)
  const pageEdits = $derived(editor.edits.filter((e) => e.page === editor.page))
  // Only what changes the rendered pixels: moving or retyping a replacement doesn't trigger a re-render.
  const fixAreas = $derived(
    pageEdits.flatMap((e): FixArea[] => (e.type === 'fixText' ? [{ rect: e.rect, baseline: e.baseline, size: e.size, originalSize: e.originalSize }] : [])),
  )
  const fixKey = $derived(JSON.stringify(fixAreas))
  let restored = $state<RestoredGlyph[]>([])

  // Render the current page; debounced so window resizes don't flood the worker.
  let token = 0
  $effect(() => {
    const index = editor.page
    const scale = s * Math.min(devicePixelRatio || 1, 2.5)
    const fixes: FixArea[] = JSON.parse(fixKey)
    if (!page || !containerWidth) return
    const t = ++token
    rendering = true
    const timer = setTimeout(async () => {
      try {
        const img = await pdfClient.renderPage(index, scale, fixes)
        if (t !== token) return
        canvas.width = img.width
        canvas.height = img.height
        canvas.getContext('2d')!.putImageData(new ImageData(img.rgba as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0)
        doc.render = { page: index, rgba: img.rgba, width: img.width, scale }
        restored = img.restored
      } catch (e) {
        showToast(e instanceof Error ? e.message : 'Could not render page.', 'error')
      } finally {
        if (t === token) rendering = false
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

  function onMove(e: PointerEvent) {
    if (editor.tool !== 'fixText' || fixing) return
    const p = toPage(e)
    hovered = hitTestWord(words, p.x, p.y)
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
    } else if (editor.tool === 'fixText') {
      if (fixing) return void (fixing = null)
      const existing = existingFixAt(p.x, p.y)
      const word = hitTestWord(words, p.x, p.y)
      if (existing) {
        fixing = { existing, word: { text: existing.newText, rect: existing.rect, baseline: existing.baseline, fontName: '', size: existing.size } }
      } else if (word) {
        fixing = { word }
      }
    } else {
      editor.selectedId = null
    }
  }

  function applyFix(text: string, size: number, overflow: boolean, font: FontKey) {
    if (!fixing) return
    const { word, existing } = fixing
    fixing = null
    if (overflow) showToast(OVERLAP_WARNING, 'warn')
    if (existing) {
      updateEdit(existing.id, { newText: text, size, font })
      return
    }
    addEdit({
      type: 'fixText', page: editor.page, rect: word.rect, baseline: word.baseline, newText: text,
      size, originalSize: word.size, color: [0, 0, 0], font,
    })
  }

  const fixFont = (f: { word: Word; existing?: FixTextEdit }) => f.existing?.font ?? pickFallbackFont(f.word.fontName)
  const fixSize = (f: { word: Word; existing?: FixTextEdit }) => f.existing?.originalSize ?? f.existing?.size ?? f.word.size

  /** Move a Fix Text replacement (not its redaction patch), snapping to the page's lines. Hold Alt to place freely. */
  function dragFix(ev: PointerEvent, e: FixTextEdit) {
    if (editor.tool !== 'select') return
    editor.selectedId = e.id
    const targets = snapTargets(pageWords, editor.edits, e.id)
    const x0 = e.textX ?? e.rect.x
    let moved = false
    startDrag(
      ev,
      (dx, dy, pe) => {
        if (!moved && Math.hypot(dx, dy) < 3) return
        moved = true
        const r = pe.altKey
          ? { x: x0 + dx / s, baseline: e.baseline + dy / s, guideX: null, guideY: null }
          : snapText(x0 + dx / s, e.baseline + dy / s, targets, 5 / s)
        fixDrag = { id: e.id, dx: r.x - x0, dy: r.baseline - e.baseline }
        doc.guides = { x: r.guideX, y: r.guideY }
      },
      () => {
        doc.guides = { x: null, y: null }
        const d = fixDrag
        fixDrag = null
        if (moved && d) updateEdit(e.id, { textX: x0 + d.dx, baseline: e.baseline + d.dy })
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
      <canvas bind:this={canvas} style="width:100%; height:100%" class:dim={rendering}></canvas>

      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div
        class="overlay tool-{editor.tool}"
        onpointermove={onMove}
        onpointerleave={() => (hovered = null)}
        onclick={onClick}
      >
        <svg class="fixes" class:movable={editor.tool === 'select'} width={page.width * s} height={page.height * s}>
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
                use:measure={e.id + e.newText + e.font + e.size + s + (e.textX ?? '') + e.baseline}
                x={((e.textX ?? e.rect.x) + off.dx) * s} y={(e.baseline + off.dy) * s}
                font-size={e.size * s} font-family={f.family} font-weight={f.weight} font-style={f.style}
                fill={rgbCss(e.color)} xml:space="preserve"
                onpointerdown={(ev) => dragFix(ev, e)}
                onclick={(ev) => editor.tool === 'select' && ev.stopPropagation()}
              ><title>Drag to move · Delete to remove</title>{e.newText}</text>
            {/if}
          {/each}
        </svg>

        {#if hovered && !fixing}
          <div class="hover" style="left:{hovered.rect.x * s - 2}px; top:{hovered.rect.y * s - 2}px; width:{hovered.rect.w * s + 4}px; height:{hovered.rect.h * s + 4}px"></div>
        {/if}

        {#each pageEdits as e (e.id)}
          {#if e.type === 'addText'}<TextBox edit={e} {s} words={pageWords} />
          {:else if e.type === 'signature'}<SignatureBox edit={e} {s} />{/if}
        {/each}

        {#if doc.guides.x !== null}<div class="guide v" style="left:{doc.guides.x * s}px"></div>{/if}
        {#if doc.guides.y !== null}<div class="guide h" style="top:{doc.guides.y * s}px"></div>{/if}
      </div>

      {#if fixing}
        <FixTextInput
          rect={fixing.word.rect} {s}
          initial={fixing.word.text}
          font={fixFont(fixing)}
          size={fixSize(fixing)}
          onconfirm={applyFix}
          oncancel={() => (fixing = null)}
        />
      {/if}
    </div>

    {#if editor.tool === 'fixText' && !fixing}
      <p class="tip">Click a word to correct it.</p>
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
  .overlay { position: absolute; inset: 0; }
  .tool-addText { cursor: text; }
  .tool-fixText { cursor: pointer; }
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
