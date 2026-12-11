<script lang="ts">
  import { editor, undo, redo, removeEdit, addEdit, updateEdit } from '../lib/edit/editor.svelte'
  import { doc } from '../lib/doc.svelte'
  import { canEncode } from '../lib/pdf/fonts'
  import { fitInside } from '../lib/edit/image'
  import Toolbar from './Toolbar.svelte'
  import Thumbnails from './Thumbnails.svelte'
  import PageView from './PageView.svelte'
  import Banner from './Banner.svelte'
  import SignatureModal from './SignatureModal.svelte'

  let signing = $state(false)

  // Download stays blocked while any committed text has characters the fallback font can't encode.
  $effect(() => {
    const edits = $state.snapshot(editor.edits)
    let stale = false
    Promise.all(
      edits.map(async (e) => {
        if (e.type === 'signature' || e.type === 'erase') return null
        const text = e.type === 'fixText' ? e.newText : e.text
        return (await canEncode(text, e.font)) ? null : e.id
      }),
    ).then((ids) => { if (!stale) doc.invalidIds = ids.filter((x): x is string => !!x) })
    return () => { stale = true }
  })

  function placeSignature(png: Uint8Array, w: number, h: number) {
    signing = false
    const page = doc.pages[editor.page]
    const size = fitInside(w, h, 200, 80)
    editor.selectedId = addEdit({
      type: 'signature', page: editor.page, png,
      rect: { x: (page.width - size.w) / 2, y: (page.height - size.h) / 2, ...size },
    })
    editor.tool = 'select'
  }

  const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

  /** Nudge the selected item: 0.5 pt per press, 5 pt with Shift. */
  function nudge(id: string, [x, y]: [number, number], big: boolean) {
    const e = editor.edits.find((x) => x.id === id)
    if (!e || e.type === 'erase') return
    const d = big ? 5 : 0.5
    if (e.type === 'fixText') updateEdit(id, { textX: (e.textX ?? e.rect.x) + x * d, textY: (e.textY ?? e.baseline) + y * d })
    else updateEdit(id, { rect: { ...e.rect, x: e.rect.x + x * d, y: e.rect.y + y * d } })
  }

  function onKey(e: KeyboardEvent) {
    const t = e.target as HTMLElement
    const typing = t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'
    if (typing || signing) return
    const mod = e.ctrlKey || e.metaKey
    const k = e.key.toLowerCase()
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
    if (mod && k === 'y') { e.preventDefault(); redo(); return }
    if (mod) return
    if ((e.key === 'Delete' || e.key === 'Backspace') && editor.selectedId) { e.preventDefault(); removeEdit(editor.selectedId); return }
    if (ARROWS[e.key] && editor.selectedId) { e.preventDefault(); nudge(editor.selectedId, ARROWS[e.key], e.shiftKey); return }
    if (e.key === 'Escape') { editor.selectedId = null; editor.tool = 'select'; return }
    if (k === 'v') editor.tool = 'select'
    else if (k === 'f' && !doc.warnings.scanned) editor.tool = 'fixText'
    else if (k === 't') editor.tool = 'addText'
    else if (k === 's') signing = true
    else if (k === 'e') editor.tool = 'erase'
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') editor.page = Math.min(editor.page + 1, doc.pages.length - 1)
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') editor.page = Math.max(editor.page - 1, 0)
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="editor">
  <Toolbar onSign={() => (signing = true)} />
  <Banner />
  <div class="workspace">
    <Thumbnails />
    <PageView />
  </div>
</div>

{#if signing}
  <SignatureModal onuse={placeSignature} onclose={() => (signing = false)} />
{/if}

<style>
  .editor { position: relative; height: 100%; display: flex; flex-direction: column; }
  .workspace { flex: 1; min-height: 0; display: flex; }
</style>
