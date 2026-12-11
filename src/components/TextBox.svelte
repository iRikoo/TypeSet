<script lang="ts">
  import { onMount } from 'svelte'
  import type { AddTextEdit } from '../lib/types'
  import { editor, removeEdit, updateEdit } from '../lib/edit/editor.svelte'
  import { canEncode, UNSUPPORTED_CHAR_MESSAGE } from '../lib/pdf/fonts'
  import { startDrag, cssFont, rgbCss, rgbToHex, hexToRgb } from '../lib/edit/drag'
  import { ADD_TEXT_BASELINE, LINE_HEIGHT } from '../lib/pdf/layout'
  import { doc } from '../lib/doc.svelte'
  import { icons } from './icons'

  let { edit, s }: { edit: AddTextEdit; s: number } = $props()

  let el: HTMLDivElement
  let dx = $state(0)
  let dy = $state(0)
  let liveError = $state(false)
  const selected = $derived(editor.selectedId === edit.id)
  const error = $derived(liveError || doc.invalidIds.includes(edit.id))
  const f = $derived(cssFont[edit.font])
  // Shift the CSS box so the first CSS baseline sits where export draws it.
  const nudge = $derived((ADD_TEXT_BASELINE - (LINE_HEIGHT - 1) / 2 - 0.9) * edit.size)

  onMount(() => {
    el.innerText = edit.text
    if (selected) {
      el.focus()
      const range = document.createRange()
      range.selectNodeContents(el)
      getSelection()?.removeAllRanges()
      getSelection()?.addRange(range)
    }
  })

  // Keep the DOM in step with undo/redo while not being typed in.
  $effect(() => {
    const t = edit.text
    if (el && document.activeElement !== el && el.innerText !== t) el.innerText = t
  })

  async function check() {
    liveError = !(await canEncode(el.innerText, edit.font))
  }

  function commit() {
    const t = el.innerText.replace(/\n+$/, '')
    if (!t.trim()) return removeEdit(edit.id)
    if (t !== edit.text) updateEdit(edit.id, { text: t })
  }

  function drag(e: PointerEvent) {
    editor.selectedId = edit.id
    startDrag(
      e,
      (x, y) => { dx = x; dy = y },
      (x, y) => {
        dx = dy = 0
        if (x || y) updateEdit(edit.id, { rect: { ...edit.rect, x: edit.rect.x + x / s, y: edit.rect.y + y / s } })
      },
    )
  }

  const setSize = (size: number) => updateEdit(edit.id, { size: Math.min(72, Math.max(8, Math.round(size))) })
</script>

<div
  class="box"
  class:selected
  class:error
  style="left:{edit.rect.x * s + dx}px; top:{(edit.rect.y + nudge) * s + dy}px"
  role="group"
  aria-label="Text box"
>
  {#if selected}
    <div class="hud" role="toolbar" aria-label="Text options">
      <button class="hud-btn grip" onpointerdown={drag} title="Drag to move" aria-label="Move">{@html icons.grip}</button>
      <span class="sep"></span>
      <button class="hud-btn" onclick={() => setSize(edit.size - 1)} aria-label="Smaller">{@html icons.minus}</button>
      <input
        class="size" type="number" min="8" max="72" value={edit.size}
        aria-label="Font size in points"
        onchange={(e) => setSize(Number(e.currentTarget.value) || 12)}
      />
      <button class="hud-btn" onclick={() => setSize(edit.size + 1)} aria-label="Larger">{@html icons.plus}</button>
      <span class="sep"></span>
      <label class="swatch" style="background:{rgbCss(edit.color)}" title="Colour">
        <input type="color" value={rgbToHex(edit.color)} onchange={(e) => updateEdit(edit.id, { color: hexToRgb(e.currentTarget.value) })} />
      </label>
      <span class="sep"></span>
      <button class="hud-btn danger" onclick={() => removeEdit(edit.id)} aria-label="Delete">{@html icons.trash}</button>
    </div>
  {/if}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={el}
    class="text"
    contenteditable="plaintext-only"
    spellcheck="false"
    style="font-size:{edit.size * s}px; font-family:{f.family}; font-weight:{f.weight}; color:{rgbCss(edit.color)}; line-height:{LINE_HEIGHT}"
    onfocus={() => (editor.selectedId = edit.id)}
    oninput={check}
    onblur={commit}
    onpointerdown={(e) => e.stopPropagation()}
    onkeydown={(e) => { if (e.key === 'Escape') { e.currentTarget.blur(); editor.selectedId = null } }}
  ></div>
  {#if error && selected}
    <p class="err">{UNSUPPORTED_CHAR_MESSAGE}</p>
  {/if}
</div>

<style>
  .box { position: absolute; z-index: 2; }
  .text {
    min-width: 1ch; padding: 0 1px; white-space: pre; outline: none; cursor: text;
    border-radius: 2px; box-shadow: 0 0 0 1px transparent; transition: box-shadow 0.15s var(--ease);
  }
  .box:hover .text { box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent); }
  .selected .text { box-shadow: 0 0 0 1.5px var(--accent); }
  .error .text { box-shadow: 0 0 0 1.5px var(--danger); }
  .hud {
    position: absolute; bottom: calc(100% + 8px); left: -6px; display: flex; align-items: center; gap: 2px;
    padding: 4px; border-radius: 12px; white-space: nowrap;
    background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
    box-shadow: var(--shadow-lg); border: 0.5px solid var(--hairline); animation: pop 0.18s var(--ease);
  }
  .hud-btn { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: 7px; background: none; color: var(--text); cursor: pointer; }
  .hud-btn :global(svg) { width: 15px; height: 15px; }
  .hud-btn:hover { background: var(--fill); }
  .grip { cursor: grab; touch-action: none; }
  .danger { color: var(--danger); }
  .sep { width: 0.5px; height: 18px; background: var(--hairline-strong); margin: 0 3px; }
  .size { width: 40px; height: 28px; border: 0; border-radius: 7px; background: var(--fill); text-align: center; color: var(--text); font-size: 13px; -moz-appearance: textfield; appearance: textfield; }
  .size::-webkit-inner-spin-button { display: none; }
  .swatch { position: relative; width: 22px; height: 22px; margin: 0 3px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(0,0,0,.15), 0 0 0 2px var(--surface); cursor: pointer; }
  .swatch input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .err { position: absolute; top: calc(100% + 6px); left: 0; margin: 0; padding: 6px 10px; border-radius: 8px; font-size: 12px; white-space: nowrap; color: #fff; background: var(--danger); box-shadow: var(--shadow-md); }
  @keyframes pop { from { opacity: 0; transform: translateY(4px) scale(0.98); } }
</style>
