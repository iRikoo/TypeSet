<script lang="ts">
  import { onMount } from 'svelte'
  import type { Edit, FontKey, Word } from '../lib/types'
  import type { SelLine } from '../lib/edit/selection'
  import { canEncode, pickFallbackFont, textWidthAt1pt, UNSUPPORTED_CHAR_MESSAGE } from '../lib/pdf/fonts'
  import { fitFontSize, OVERLAP_WARNING } from '../lib/edit/fit'
  import { cssFont } from '../lib/fontStyle'
  import { startDrag } from '../lib/edit/drag'
  import { snapTargets, snapText } from '../lib/edit/snap'
  import { doc } from '../lib/doc.svelte'
  import FontPicker from './FontPicker.svelte'
  import { icons } from './icons'

  export type FixResult = { text: string; size: number }

  let {
    lines, s, words, edits, onconfirm, oncancel,
  }: {
    lines: SelLine[]; s: number; words: Word[]; edits: Edit[]
    onconfirm: (results: FixResult[], font: FontKey, offset: { dx: number; dy: number }) => void
    oncancel: () => void
  } = $props()

  /* svelte-ignore state_referenced_locally */
  const multi = lines.length > 1
  /* svelte-ignore state_referenced_locally */
  let value = $state(lines.map((l) => l.text).join('\n'))
  /* svelte-ignore state_referenced_locally */
  let font = $state<FontKey>(lines[0].font ?? pickFallbackFont(lines[0].fontName))
  /* svelte-ignore state_referenced_locally */
  let dx = $state(lines[0].dx)
  /* svelte-ignore state_referenced_locally */
  let dy = $state(lines[0].dy)
  let unsupported = $state(false)
  let overflow = $state(false)
  let field = $state<HTMLInputElement | HTMLTextAreaElement>()

  const first = $derived(lines[0])
  const size = $derived(Math.max(...lines.map((l) => l.size)))
  const width = $derived(Math.max(...lines.map((l) => l.rect.w)))
  const lineGap = $derived(multi ? (lines[lines.length - 1].baseline - first.baseline) / (lines.length - 1) : size * 1.2)
  const typed = $derived(value.split('\n'))
  const tooMany = $derived(typed.length > lines.length)

  onMount(() => { field?.focus(); field?.select() })

  async function fit(): Promise<FixResult[]> {
    return Promise.all(
      lines.map(async (l, i) => {
        const text = (typed[i] ?? '').trim()
        return { text, size: text ? fitFontSize(await textWidthAt1pt(text, font), l.rect.w, l.size).size : l.size }
      }),
    )
  }

  $effect(() => {
    const v = value
    const fk = font
    ;(async () => {
      unsupported = !(await canEncode(v, fk))
      if (unsupported) return void (overflow = false)
      const rows = v.split('\n')
      const over = await Promise.all(lines.map(async (l, i) => fitFontSize(await textWidthAt1pt((rows[i] ?? '').trim(), fk), l.rect.w, l.size).overflow))
      overflow = over.some(Boolean)
    })()
  })

  async function confirm() {
    if (unsupported || tooMany) return
    onconfirm(await fit(), font, { dx, dy })
  }

  /** Drag the popover to place the replacement; it snaps to the page's text. Hold Alt to place freely. */
  function move(e: PointerEvent) {
    const targets = snapTargets(words, edits, '')
    const x0 = dx
    const y0 = dy
    startDrag(
      e,
      (mx, my, ev) => {
        const nx = first.rect.x + x0 + mx / s
        const ny = first.baseline + y0 + my / s
        const r = ev.altKey ? { x: nx, baseline: ny, guideX: null, guideY: null } : snapText(nx, ny, targets, 5 / s)
        dx = r.x - first.rect.x
        dy = r.baseline - first.baseline
        doc.guides = { x: r.guideX, y: r.guideY }
      },
      () => { doc.guides = { x: null, y: null }; field?.focus() },
    )
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') return oncancel()
    if (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); return void confirm() }
    if (e.altKey && e.key.startsWith('Arrow')) {
      e.preventDefault()
      const d = e.shiftKey ? 5 : 0.5
      if (e.key === 'ArrowLeft') dx -= d
      if (e.key === 'ArrowRight') dx += d
      if (e.key === 'ArrowUp') dy -= d
      if (e.key === 'ArrowDown') dy += d
    }
  }

  const f = $derived(cssFont(font))
  const fieldStyle = $derived(
    `font-size:${size * s}px; font-family:${f.family}; font-weight:${f.weight}; font-style:${f.style}; ` +
      `line-height:${lineGap * s}px; min-width:${Math.max(width * s + 48, 160)}px`,
  )
</script>

<!-- The field sits where the replacement will be drawn: its first baseline on the target baseline. -->
<div
  class="pop"
  style="left:{(first.rect.x + dx) * s - 10}px; top:{(first.baseline + dy) * s - (lineGap * s) / 2 - size * s * 0.35 - 8}px"
  role="dialog"
  aria-label="Fix text"
>
  {#if multi}
    <textarea bind:this={field} bind:value rows={lines.length} style={fieldStyle} aria-label="Replacement text, one line per selected line" onkeydown={onKey}></textarea>
  {:else}
    <input bind:this={field} bind:value style={fieldStyle} aria-label="Replacement text" onkeydown={onKey} />
  {/if}
  <div class="row">
    <button class="grip" onpointerdown={move} title="Drag to adjust position (Alt+arrows to nudge)" aria-label="Move replacement">{@html icons.grip}</button>
    <FontPicker value={font} onchange={(v) => { font = v; field?.focus() }} compact />
    <span class="spacer"></span>
    <button class="btn btn-secondary small" onclick={oncancel}>Cancel</button>
    <button class="btn btn-primary small" onclick={confirm} disabled={unsupported || tooMany}>Apply</button>
  </div>
  {#if unsupported}<p class="msg err">{UNSUPPORTED_CHAR_MESSAGE}</p>
  {:else if tooMany}<p class="msg err">Keep one line per selected line ({lines.length}). Select more text to add lines.</p>
  {:else if overflow}<p class="msg warn">{OVERLAP_WARNING}</p>
  {:else}<p class="msg">{multi ? 'Ctrl+Enter to apply · an empty line deletes it' : 'Enter to apply'} · ⠿ or Alt+arrows to move</p>{/if}
</div>

<style>
  .pop {
    position: absolute; z-index: 10; padding: 8px; border-radius: 14px;
    background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
    box-shadow: var(--shadow-lg); border: 0.5px solid var(--hairline); animation: pop 0.18s var(--ease);
  }
  input, textarea {
    display: block; width: 100%; padding: 0 2px; border: 0; border-radius: 4px; background: #fff; color: #000;
    outline: 2px solid var(--accent); resize: none; overflow: hidden; white-space: pre;
  }
  .row { display: flex; align-items: center; gap: 4px; margin-top: 8px; }
  .grip { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 7px; background: var(--fill); color: var(--text); cursor: grab; touch-action: none; }
  .grip:active { cursor: grabbing; }
  .grip :global(svg) { width: 14px; height: 14px; }
  .spacer { flex: 1; min-width: 12px; }
  .msg { margin: 6px 2px 0; font-size: 12px; color: var(--text-3); white-space: nowrap; }
  .msg.warn { color: var(--warn-text); }
  .msg.err { color: var(--danger); }
  .small { height: 26px; padding: 0 12px; font-size: 12px; }
  @keyframes pop { from { opacity: 0; transform: scale(0.98); } }
</style>
