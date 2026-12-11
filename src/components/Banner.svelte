<script lang="ts">
  import { doc, showToast } from '../lib/doc.svelte'
  import { editor, replaceEdits } from '../lib/edit/editor.svelte'
  import { pdfClient } from '../lib/pdf/client'
  let dismissed = $state({ scanned: false, signed: false })

  /** Erase every digital signature field in the document, as one undo step. */
  async function removeSignatures() {
    const fields = await pdfClient.getSignatureFields()
    if (!fields.length) return showToast('No visible signature field was found. Use the Remove tool on the page instead.', 'warn', 6000)
    replaceEdits([], fields.map((f) => ({ type: 'erase' as const, page: f.page, only: 'annotation' as const,
      rect: { x: f.rect.x - 1.5, y: f.rect.y - 1.5, w: f.rect.w + 3, h: f.rect.h + 3 } })))
    dismissed.signed = true
    editor.page = fields[0].page
    showToast(fields.length === 1 ? 'Signature removed. Undo to bring it back.' : `${fields.length} signatures removed. Undo to bring them back.`)
  }
</script>

<div class="banners">
  {#if doc.warnings.scanned && !dismissed.scanned}
    <div class="banner" role="status">
      <span>This looks like a scanned document. Fix Text needs real text, so it's turned off — you can still add text and signatures.</span>
      <button class="btn btn-plain" onclick={() => (dismissed.scanned = true)}>Dismiss</button>
    </div>
  {/if}
  {#if doc.warnings.signed && !dismissed.signed}
    <div class="banner" role="status">
      <span>This PDF is digitally signed. Saving changes will invalidate the existing signature.</span>
      <span class="actions">
        <button class="btn btn-plain" onclick={removeSignatures}>Remove signature</button>
        <button class="btn btn-plain" onclick={() => (dismissed.signed = true)}>Dismiss</button>
      </span>
    </div>
  {/if}
</div>

{#if doc.toast}
  <div class="toast {doc.toast.tone}" role="status" aria-live="polite">{doc.toast.text}</div>
{/if}

<style>
  .banners { position: absolute; top: 60px; left: 50%; transform: translateX(-50%); z-index: 20; display: flex; flex-direction: column; gap: 8px; width: min(720px, calc(100% - 32px)); pointer-events: none; }
  .banner {
    pointer-events: auto; display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 8px 8px 8px 16px; border-radius: 14px; font-size: 13px;
    background: var(--warn-bg); color: var(--warn-text); box-shadow: var(--shadow-md);
  }
  .actions { display: flex; flex: none; }
  .toast {
    position: fixed; bottom: 28px; left: 50%; transform: translateX(-50%); z-index: 50;
    padding: 10px 18px; border-radius: 980px; font-size: 14px; font-weight: 500;
    background: var(--glass); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px);
    box-shadow: var(--shadow-lg); border: 0.5px solid var(--hairline);
    animation: rise 0.35s var(--ease);
  }
  .toast.warn { color: var(--warn-text); }
  .toast.error { color: var(--danger); }
  @keyframes rise { from { opacity: 0; transform: translate(-50%, 8px); } }
</style>
