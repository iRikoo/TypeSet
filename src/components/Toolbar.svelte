<script lang="ts">
  import { editor, undo, redo, canUndo, canRedo, type Tool } from '../lib/edit/editor.svelte'
  import { doc, closeDoc, showToast } from '../lib/doc.svelte'
  import { pdfClient } from '../lib/pdf/client'
  import { icons } from './icons'
  import ThemeSwitch from './ThemeSwitch.svelte'
  import Brand from './Brand.svelte'
  import Spinner from './Spinner.svelte'

  let { onSign }: { onSign: () => void } = $props()
  let exporting = $state(false)

  const tools: { id: Tool; label: string; key: string }[] = [
    { id: 'select', label: 'Select', key: 'V' },
    { id: 'fixText', label: 'Fix Text', key: 'F' },
    { id: 'addText', label: 'Add Text', key: 'T' },
    { id: 'sign', label: 'Sign', key: 'S' },
    { id: 'erase', label: 'Remove', key: 'E' },
  ]

  function pick(t: Tool) {
    if (t === 'sign') return onSign()
    editor.tool = t
    editor.selectedId = null
  }

  function back() {
    if (editor.edits.length && !confirm('Close this PDF? Your edits will be lost.')) return
    closeDoc()
  }

  async function download() {
    if (!editor.original || exporting) return
    exporting = true
    try {
      const out = await pdfClient.exportPdf(editor.original, $state.snapshot(editor.edits))
      const url = URL.createObjectURL(new Blob([out as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `${editor.fileName.replace(/\.pdf$/i, '')}-edited.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      showToast('Saved to your downloads.')
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Export failed.', 'error', 6000)
    } finally {
      exporting = false
    }
  }

  const blocked = $derived(doc.invalidIds.length > 0)
</script>

<header class="bar">
  <div class="left">
    <button class="icon-btn" onclick={back} title="Close PDF" aria-label="Close PDF">{@html icons.back}</button>
    <span class="brand-slot"><Brand size="sm" /></span>
    <span class="divider"></span>
    <span class="name" title={editor.fileName}>{editor.fileName}</span>
  </div>

  <div class="segmented" role="toolbar" aria-label="Tools">
    {#each tools as t}
      <button
        class:active={editor.tool === t.id}
        aria-pressed={editor.tool === t.id}
        disabled={t.id === 'fixText' && doc.warnings.scanned}
        title="{t.label} ({t.key})"
        onclick={() => pick(t.id)}
      >
        {@html icons[t.id]}<span>{t.label}</span>
      </button>
    {/each}
  </div>

  <div class="right">
    <span class="theme-slot"><ThemeSwitch /></span>
    <span class="theme-cycle"><ThemeSwitch cycle /></span>
    <button class="icon-btn" onclick={undo} disabled={!canUndo()} title="Undo (Ctrl+Z)" aria-label="Undo">{@html icons.undo}</button>
    <button class="icon-btn" onclick={redo} disabled={!canRedo()} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">{@html icons.redo}</button>
    <button
      class="btn btn-primary"
      onclick={download}
      disabled={exporting || blocked}
      title={blocked ? 'Fix unsupported characters first' : 'Download the edited PDF'}
    >
      {#if exporting}<Spinner size={14} label="Saving" />Saving…{:else}{@html icons.download}Download{/if}
    </button>
  </div>
</header>

<style>
  .bar {
    position: sticky; top: 0; z-index: 30; height: 52px; padding: 0 12px;
    display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px;
    background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
    border-bottom: 0.5px solid var(--hairline);
  }
  .left, .right { display: flex; align-items: center; gap: 4px; min-width: 0; }
  .right { justify-content: flex-end; }
  .right .btn { margin-left: 8px; }
  .brand-slot { display: inline-flex; margin: 0 4px 0 2px; }
  .divider { width: 0.5px; height: 18px; background: var(--hairline-strong); margin: 0 8px; }
  .theme-slot { margin-right: 8px; display: inline-flex; }
  .theme-cycle { display: none; margin-right: 6px; }
  .right .btn :global(svg) { width: 16px; height: 16px; }
  .name { font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .segmented { display: flex; padding: 2px; border-radius: 10px; background: var(--fill); }
  .segmented button {
    display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 12px;
    border: 0; border-radius: 8px; background: transparent; cursor: pointer; font-size: 13px; font-weight: 500;
    transition: background 0.2s var(--ease), box-shadow 0.2s var(--ease);
  }
  .segmented button :global(svg) { width: 15px; height: 15px; }
  .segmented button.active { background: var(--surface); box-shadow: var(--shadow-sm), 0 0 0 0.5px var(--hairline); }
  .segmented button:disabled { opacity: 0.35; cursor: default; }
  @media (max-width: 1060px) { .segmented span { display: none; } }
  @media (max-width: 860px) { .name, .divider { display: none; } }
  @media (max-width: 520px) {
    .bar { gap: 6px; padding: 0 6px; }
    .segmented button { padding: 0 9px; }
    .right .icon-btn, .theme-slot { display: none; }
    .theme-cycle { display: inline-flex; }
    .right .btn { margin-left: 0; padding: 0 12px; font-size: 0; gap: 0; }
    .right .btn :global(svg) { width: 18px; height: 18px; }
  }
</style>
