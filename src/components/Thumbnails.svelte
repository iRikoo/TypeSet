<script lang="ts">
  import { editor } from '../lib/edit/editor.svelte'
  import { doc } from '../lib/doc.svelte'
  import { pdfClient } from '../lib/pdf/client'

  let list: HTMLElement

  /** Render a thumbnail only once it scrolls into view. */
  function lazyThumb(canvas: HTMLCanvasElement, index: number) {
    const io = new IntersectionObserver(
      async (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        const img = await pdfClient.renderPage(index, 0.2 * Math.min(devicePixelRatio || 1, 2))
        canvas.width = img.width
        canvas.height = img.height
        canvas.getContext('2d')!.putImageData(new ImageData(img.rgba as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0)
        canvas.classList.add('ready')
      },
      { root: list, rootMargin: '200px' },
    )
    io.observe(canvas)
    return { destroy: () => io.disconnect() }
  }

  $effect(() => {
    list?.querySelector(`[data-page="${editor.page}"]`)?.scrollIntoView({ block: 'nearest' })
  })
</script>

<nav class="thumbs" bind:this={list} aria-label="Pages">
  {#each doc.pages as p, i}
    <button class="thumb" class:active={editor.page === i} data-page={i} onclick={() => { editor.page = i; editor.selectedId = null }} aria-label="Page {i + 1}">
      <span class="paper" style="aspect-ratio: {p.width} / {p.height}"><canvas use:lazyThumb={i}></canvas></span>
      <span class="num">{i + 1}</span>
    </button>
  {/each}
</nav>

<style>
  .thumbs { width: 148px; flex: none; overflow-y: auto; padding: 16px 20px; display: flex; flex-direction: column; gap: 14px; border-right: 0.5px solid var(--hairline); background: var(--surface-2); }
  .thumb { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; padding: 0; background: none; cursor: pointer; }
  .paper { display: block; width: 100%; background: #fff; border-radius: 4px; overflow: hidden; box-shadow: var(--shadow-sm), 0 0 0 0.5px var(--hairline); transition: box-shadow 0.2s var(--ease); }
  .thumb.active .paper { box-shadow: 0 0 0 3px var(--accent); }
  canvas { display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 0.3s var(--ease); }
  .paper { background: linear-gradient(100deg, transparent 30%, rgba(0, 0, 0, 0.06) 50%, transparent 70%) #fff; background-size: 220% 100%; animation: shimmer 1.3s linear infinite; }
  .paper:has(:global(canvas.ready)) { animation: none; background: #fff; }
  @keyframes shimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
  @media (prefers-reduced-motion: reduce) { .paper { animation: none; } }
  canvas:global(.ready) { opacity: 1; }
  .num { font-size: 11px; color: var(--text-3); font-weight: 500; padding: 1px 8px; border-radius: 980px; }
  .thumb.active .num { background: var(--accent); color: #fff; }
  @media (max-width: 720px) { .thumbs { display: none; } }
</style>
