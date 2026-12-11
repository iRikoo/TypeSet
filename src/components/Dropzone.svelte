<script lang="ts">
  import { validateFile } from '../lib/pdf/validate'
  import { pdfClient } from '../lib/pdf/client'
  import { resetEditor } from '../lib/edit/editor.svelte'
  import { doc, loadDoc } from '../lib/doc.svelte'
  import { icons } from './icons'
  import Spinner from './Spinner.svelte'

  let dragging = $state(false)
  let busy = $state(false)
  let error = $state<string | null>(null)
  let input: HTMLInputElement

  async function open(file: File | undefined) {
    if (!file || busy) return
    error = null
    busy = true
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const valid = validateFile(file.name, bytes)
      if (!valid.ok) return void (error = valid.message)
      const res = await pdfClient.openPdf(bytes)
      if (!res.ok) {
        error =
          res.reason === 'encrypted'
            ? 'This PDF is password-protected. Remove the password in another app, then try again.'
            : 'This file could not be opened as a PDF.'
        return
      }
      loadDoc(res.pages)
      resetEditor(file.name, bytes)
      pdfClient.detectWarnings(bytes).then((w) => (doc.warnings = w)).catch(() => {})
    } catch (e) {
      error = e instanceof Error ? e.message : 'Something went wrong while opening the file.'
    } finally {
      busy = false
      if (input) input.value = ''
    }
  }
</script>

<div
  class="drop"
  class:dragging
  role="button"
  tabindex="0"
  aria-label="Choose a PDF to edit"
  ondragover={(e) => { e.preventDefault(); dragging = true }}
  ondragleave={() => (dragging = false)}
  ondrop={(e) => { e.preventDefault(); dragging = false; open(e.dataTransfer?.files[0]) }}
  onclick={() => input.click()}
  onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && input.click()}
>
  {#if busy}
    <div class="doc-icon loading"><Spinner size={30} label="Opening PDF" /></div>
    <p class="title">Opening…</p>
    <p class="sub">Preparing your pages</p>
  {:else}
    <div class="doc-icon">{@html icons.doc}</div>
    <p class="title">Drop a PDF here</p>
    <p class="sub">or</p>
    <span class="btn btn-primary btn-lg">Choose File</span>
  {/if}
  <p class="limit">PDF up to 50 MB</p>
  <input bind:this={input} type="file" accept="application/pdf,.pdf" hidden onchange={(e) => open(e.currentTarget.files?.[0])} />
</div>

{#if error}
  <p class="error" role="alert">{error}</p>
{/if}

<style>
  .doc-icon.loading { display: grid; place-items: center; color: var(--text-2); animation: pop 0.3s var(--ease); }
  @keyframes pop { from { transform: scale(0.85); opacity: 0; } }
  .drop {
    display: flex; flex-direction: column; align-items: center; gap: 6px;
    padding: 88px 40px 64px; border-radius: 28px; min-height: 420px; justify-content: center; cursor: pointer;
    background: var(--surface); box-shadow: var(--shadow-md);
    outline: 2px dashed transparent; outline-offset: -14px;
    transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease), outline-color 0.2s var(--ease);
  }
  .drop:hover { transform: translateY(-2px); box-shadow: var(--shadow-lg); }
  .dragging { outline-color: var(--accent); transform: scale(1.01); }
  .doc-icon { color: var(--accent); margin-bottom: 18px; transform: scale(2.9); height: 52px; display: grid; place-items: center; }
  .title { margin: 0; font-size: 26px; font-weight: 600; letter-spacing: -0.02em; }
  .sub { margin: 2px 0 10px; color: var(--text-3); font-size: 15px; }
  .limit { margin: 20px 0 0; color: var(--text-3); font-size: 13px; }
  .error {
    margin: 16px auto 0; max-width: 460px; padding: 12px 16px; border-radius: 12px;
    background: color-mix(in srgb, var(--danger) 10%, var(--surface)); color: var(--danger);
    font-size: 14px; text-align: center;
  }
  @media (max-width: 560px) { .drop { min-height: 320px; padding: 56px 24px 44px; } .title { font-size: 22px; } }
</style>
