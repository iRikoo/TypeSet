<script lang="ts">
  import { doc } from '../lib/doc.svelte'
  let dismissed = $state({ scanned: false, signed: false })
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
      <button class="btn btn-plain" onclick={() => (dismissed.signed = true)}>Dismiss</button>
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
