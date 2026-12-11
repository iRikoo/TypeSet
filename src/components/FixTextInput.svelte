<script lang="ts">
  import { onMount } from 'svelte'
  import type { FontKey, Rect } from '../lib/types'
  import { canEncode, textWidthAt1pt, UNSUPPORTED_CHAR_MESSAGE } from '../lib/pdf/fonts'
  import { fitFontSize, OVERLAP_WARNING } from '../lib/edit/fit'
  import { cssFont } from '../lib/fontStyle'
  import FontPicker from './FontPicker.svelte'

  let {
    rect, s, initial, font: initialFont, size, onconfirm, oncancel,
  }: {
    rect: Rect; s: number; initial: string; font: FontKey; size: number
    onconfirm: (text: string, fitted: number, overflow: boolean, font: FontKey) => void
    oncancel: () => void
  } = $props()

  // svelte-ignore state_referenced_locally
  let value = $state(initial)
  // svelte-ignore state_referenced_locally
  let font = $state(initialFont)
  let unsupported = $state(false)
  let overflow = $state(false)
  let input: HTMLInputElement

  onMount(() => { input.focus(); input.select() })

  $effect(() => {
    const v = value
    const fk = font
    ;(async () => {
      unsupported = !(await canEncode(v, fk))
      overflow = !unsupported && fitFontSize(await textWidthAt1pt(v, fk), rect.w, size).overflow
    })()
  })

  async function confirm() {
    const text = value.trim()
    if (!text || unsupported) return
    const fit = fitFontSize(await textWidthAt1pt(text, font), rect.w, size)
    onconfirm(text, fit.size, fit.overflow, font)
  }
</script>

<div class="pop" style="left:{rect.x * s - 8}px; top:{rect.y * s - 8}px" role="dialog" aria-label="Fix text">
  <input
    bind:this={input}
    bind:value
    aria-label="Replacement text"
    style="font-size:{size * s}px; font-family:{cssFont(font).family}; font-weight:{cssFont(font).weight}; font-style:{cssFont(font).style}; min-width:{Math.max(rect.w * s + 48, 140)}px"
    onkeydown={(e) => { if (e.key === 'Enter') confirm(); if (e.key === 'Escape') oncancel() }}
  />
  <div class="row">
    <FontPicker value={font} onchange={(f) => { font = f; input.focus() }} compact />
    <span class="spacer"></span>
    <button class="btn btn-secondary small" onclick={oncancel}>Cancel</button>
    <button class="btn btn-primary small" onclick={confirm} disabled={unsupported || !value.trim()}>Apply</button>
  </div>
  {#if unsupported}<p class="msg err">{UNSUPPORTED_CHAR_MESSAGE}</p>
  {:else if overflow}<p class="msg warn">{OVERLAP_WARNING}</p>
  {:else}<p class="msg">Enter to apply · Esc to cancel</p>{/if}
</div>

<style>
  .pop {
    position: absolute; z-index: 10; padding: 8px; border-radius: 14px;
    background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
    box-shadow: var(--shadow-lg); border: 0.5px solid var(--hairline); animation: pop 0.18s var(--ease);
  }
  input { display: block; width: 100%; padding: 2px 6px; border: 0; border-radius: 6px; background: #fff; color: #000; outline: 2px solid var(--accent); }
  .row { display: flex; align-items: center; gap: 6px; margin-top: 8px; }
  .spacer { flex: 1; min-width: 12px; }
  .msg { margin: 6px 2px 0; font-size: 12px; color: var(--text-3); white-space: nowrap; }
  .msg.warn { color: var(--warn-text); }
  .msg.err { color: var(--danger); }
  .small { height: 26px; padding: 0 12px; font-size: 12px; }
  @keyframes pop { from { opacity: 0; transform: scale(0.98); } }
</style>
