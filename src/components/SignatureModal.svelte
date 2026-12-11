<script lang="ts">
  import { onMount } from 'svelte'
  import SignaturePad from 'signature_pad'

  let { onuse, onclose }: { onuse: (png: Uint8Array, w: number, h: number) => void; onclose: () => void } = $props()

  let tab = $state<'draw' | 'upload'>('draw')
  let canvas = $state<HTMLCanvasElement>()
  let pad: SignaturePad | null = null
  let empty = $state(true)
  let uploaded = $state<{ canvas: HTMLCanvasElement; url: string } | null>(null)
  let error = $state<string | null>(null)

  function setupPad() {
    if (!canvas) return
    const dpr = Math.max(devicePixelRatio || 1, 1)
    canvas.width = canvas.offsetWidth * dpr
    canvas.height = canvas.offsetHeight * dpr
    canvas.getContext('2d')!.scale(dpr, dpr)
    pad?.off()
    pad = new SignaturePad(canvas, { penColor: '#000', backgroundColor: 'rgba(0,0,0,0)', minWidth: 0.8, maxWidth: 2.6 })
    pad.addEventListener('endStroke', () => (empty = pad!.isEmpty()))
    empty = true
  }

  onMount(() => {
    setupPad()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onclose()
    addEventListener('keydown', esc)
    return () => { removeEventListener('keydown', esc); pad?.off() }
  })

  $effect(() => { if (tab === 'draw' && canvas && !pad) setupPad() })

  /** Crop to the non-transparent pixels so the placed signature has no empty margin. */
  function trim(src: HTMLCanvasElement): HTMLCanvasElement {
    const ctx = src.getContext('2d')!
    const { width, height } = src
    const data = ctx.getImageData(0, 0, width, height).data
    let x0 = width, y0 = height, x1 = -1, y1 = -1
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    if (x1 < 0) return src
    const pad = 4
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad)
    const out = document.createElement('canvas')
    out.width = x1 - x0 + 1
    out.height = y1 - y0 + 1
    out.getContext('2d')!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
    return out
  }

  const toPng = (c: HTMLCanvasElement) =>
    new Promise<Uint8Array>((res, rej) =>
      c.toBlob((b) => (b ? b.arrayBuffer().then((a) => res(new Uint8Array(a))) : rej(new Error('Could not read image'))), 'image/png'),
    )

  async function onFile(file: File | undefined) {
    error = null
    if (!file) return
    if (!/^image\/(png|jpeg)$/.test(file.type)) return void (error = 'Please choose a PNG or JPEG image.')
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    try { await img.decode() } catch { URL.revokeObjectURL(url); return void (error = 'This image could not be read.') }
    const c = document.createElement('canvas')
    c.width = img.naturalWidth
    c.height = img.naturalHeight
    c.getContext('2d')!.drawImage(img, 0, 0)
    if (uploaded) URL.revokeObjectURL(uploaded.url)
    uploaded = { canvas: c, url }
  }

  async function use() {
    if (tab === 'draw') {
      if (!canvas || !pad || pad.isEmpty()) return
      const dpr = Math.max(devicePixelRatio || 1, 1)
      const t = trim(canvas)
      onuse(await toPng(t), t.width / dpr, t.height / dpr)
    } else if (uploaded) {
      onuse(await toPng(uploaded.canvas), uploaded.canvas.width, uploaded.canvas.height)
    }
  }

  const ready = $derived(tab === 'draw' ? !empty : !!uploaded)
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sig-title">
    <h2 id="sig-title">Add Signature</h2>
    <div class="segmented" role="tablist">
      <button role="tab" aria-selected={tab === 'draw'} class:active={tab === 'draw'} onclick={() => (tab = 'draw')}>Draw</button>
      <button role="tab" aria-selected={tab === 'upload'} class:active={tab === 'upload'} onclick={() => (tab = 'upload')}>Upload</button>
    </div>

    {#if tab === 'draw'}
      <div class="pad-wrap">
        <canvas bind:this={canvas} class="pad"></canvas>
        <div class="line"></div>
        {#if empty}<span class="hint">Sign here</span>{/if}
      </div>
      <div class="sub-row"><button class="btn btn-plain" onclick={() => { pad?.clear(); empty = true }} disabled={empty}>Clear</button></div>
    {:else}
      <label class="upload">
        {#if uploaded}
          <img src={uploaded.url} alt="Uploaded signature preview" />
        {:else}
          <span class="up-title">Choose an image</span>
          <span class="up-sub">PNG or JPEG · transparent PNGs look best</span>
        {/if}
        <input type="file" accept="image/png,image/jpeg" hidden onchange={(e) => onFile(e.currentTarget.files?.[0])} />
      </label>
      {#if error}<p class="err">{error}</p>{/if}
    {/if}

    <div class="actions">
      <button class="btn btn-secondary" onclick={onclose}>Cancel</button>
      <button class="btn btn-primary" onclick={use} disabled={!ready}>Place Signature</button>
    </div>
  </div>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; background: rgba(0, 0, 0, 0.32); backdrop-filter: blur(4px); animation: fade 0.2s var(--ease); }
  .sheet { width: min(520px, calc(100% - 32px)); padding: 24px; border-radius: 22px; background: var(--surface); box-shadow: var(--shadow-lg); animation: sheet 0.32s var(--ease); }
  h2 { margin: 0 0 16px; font-size: 20px; font-weight: 600; letter-spacing: -0.02em; text-align: center; }
  .segmented { display: flex; padding: 2px; border-radius: 9px; background: var(--fill); margin-bottom: 16px; }
  .segmented button { flex: 1; height: 28px; border: 0; border-radius: 7px; background: transparent; cursor: pointer; font-size: 13px; font-weight: 500; }
  .segmented button.active { background: var(--surface); box-shadow: var(--shadow-sm), 0 0 0 0.5px var(--hairline); }
  .pad-wrap { position: relative; height: 200px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1px var(--hairline); }
  .pad { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: crosshair; }
  .line { position: absolute; left: 32px; right: 32px; bottom: 52px; height: 1px; background: #d2d2d7; pointer-events: none; }
  .hint { position: absolute; left: 32px; bottom: 28px; font-size: 13px; color: #86868b; pointer-events: none; }
  .sub-row { display: flex; justify-content: flex-end; margin-top: 4px; min-height: 32px; }
  .upload { height: 200px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; border-radius: 14px; background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--hairline); cursor: pointer; overflow: hidden; }
  .upload:hover { background: var(--fill); }
  .upload img { max-width: 90%; max-height: 90%; object-fit: contain; background: repeating-conic-gradient(#eee 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
  .up-title { font-size: 17px; font-weight: 600; color: var(--accent); }
  .up-sub { font-size: 12px; color: var(--text-3); }
  .err { margin: 8px 0 0; color: var(--danger); font-size: 13px; }
  .actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
  @keyframes fade { from { opacity: 0; } }
  @keyframes sheet { from { opacity: 0; transform: translateY(12px) scale(0.98); } }
</style>
