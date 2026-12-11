<script lang="ts">
  import type { SignatureEdit } from '../lib/types'
  import { editor, removeEdit, updateEdit } from '../lib/edit/editor.svelte'
  import { startDrag } from '../lib/edit/drag'
  import { icons } from './icons'

  let { edit, s }: { edit: SignatureEdit; s: number } = $props()
  let dx = $state(0)
  let dy = $state(0)
  let dw = $state(0)
  const selected = $derived(editor.selectedId === edit.id)
  const ratio = $derived(edit.rect.h / edit.rect.w)

  const url = $derived(URL.createObjectURL(new Blob([edit.png as Uint8Array<ArrayBuffer>], { type: 'image/png' })))
  $effect(() => {
    const u = url
    return () => URL.revokeObjectURL(u)
  })

  function move(e: PointerEvent) {
    editor.selectedId = edit.id
    startDrag(e, (x, y) => { dx = x; dy = y }, (x, y) => {
      dx = dy = 0
      if (x || y) updateEdit(edit.id, { rect: { ...edit.rect, x: edit.rect.x + x / s, y: edit.rect.y + y / s } })
    })
  }

  function resize(e: PointerEvent) {
    startDrag(e, (x) => (dw = Math.max(24 - edit.rect.w * s, x)), (x) => {
      dw = 0
      const w = Math.max(24 / s, edit.rect.w + x / s)
      if (x) updateEdit(edit.id, { rect: { ...edit.rect, w, h: w * ratio } })
    })
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<div
  class="sig"
  onclick={(e) => e.stopPropagation()}
  class:selected
  style="left:{edit.rect.x * s + dx}px; top:{edit.rect.y * s + dy}px; width:{edit.rect.w * s + dw}px; height:{(edit.rect.w * s + dw) * ratio}px"
  onpointerdown={move}
  role="img"
  aria-label="Signature"
>
  <img src={url} alt="" draggable="false" />
  {#if selected}
    <button class="del" onpointerdown={(e) => e.stopPropagation()} onclick={() => removeEdit(edit.id)} aria-label="Delete signature">{@html icons.close}</button>
    <span class="handle" onpointerdown={resize} role="presentation"></span>
  {/if}
</div>

<style>
  .sig { position: absolute; z-index: 2; cursor: grab; touch-action: none; border-radius: 4px; }
  .sig:hover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent); }
  .sig.selected { box-shadow: 0 0 0 1.5px var(--accent); }
  img { width: 100%; height: 100%; display: block; pointer-events: none; user-select: none; }
  .handle { position: absolute; right: -6px; bottom: -6px; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.5px var(--accent), var(--shadow-sm); cursor: nwse-resize; }
  .del { position: absolute; top: -11px; right: -11px; width: 22px; height: 22px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: var(--text); color: var(--surface); cursor: pointer; box-shadow: var(--shadow-md); }
  .del :global(svg) { width: 12px; height: 12px; }
</style>
