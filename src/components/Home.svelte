<script lang="ts">
  import Dropzone from './Dropzone.svelte'
  import { icons } from './icons'
</script>

<main class="home">
  <section class="hero">
    <h1>Fix any PDF.<br /><span>Right in your browser.</span></h1>
    <p class="lead">Correct typos and wrong names, add text, and sign — the old text is truly removed, not just covered up.</p>
  </section>

  <section class="card"><Dropzone /></section>

  <section class="features">
    <div class="feature">
      <div class="f-icon">{@html icons.fixText}</div>
      <h3>Fix Text</h3>
      <p>Click a word, type the correction. The original glyphs are redacted from the file.</p>
    </div>
    <div class="feature">
      <div class="f-icon">{@html icons.addText}</div>
      <h3>Add Text</h3>
      <p>Place new text anywhere, in any size and colour.</p>
    </div>
    <div class="feature">
      <div class="f-icon">{@html icons.sign}</div>
      <h3>Sign</h3>
      <p>Draw your signature or upload an image, then drop it in place.</p>
    </div>
  </section>

  <footer>
    <p class="privacy">{@html icons.lock} Your file never leaves your device. Everything happens in your browser.</p>
    <p class="notice">Only edit documents you have the right to change.</p>
    <p class="notice">Open source under the AGPL-3.0 licence.</p>
  </footer>
</main>

<style>
  .home { min-height: 100%; max-width: 980px; margin: 0 auto; padding: 88px 24px 48px; display: flex; flex-direction: column; align-items: center; }
  .hero { text-align: center; max-width: 720px; }
  h1 { margin: 0; font-size: clamp(40px, 6vw, 64px); line-height: 1.06; font-weight: 700; letter-spacing: -0.035em; }
  h1 span { color: var(--text-3); }
  .lead { margin: 20px auto 0; max-width: 560px; font-size: 21px; line-height: 1.4; color: var(--text-2); letter-spacing: -0.015em; }
  .card { width: 100%; max-width: 520px; margin-top: 48px; }
  .features { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; width: 100%; margin-top: 72px; }
  .feature { padding: 24px; border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow-sm); }
  .f-icon { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent); }
  .feature h3 { margin: 14px 0 4px; font-size: 17px; font-weight: 600; }
  .feature p { margin: 0; color: var(--text-2); font-size: 14px; }
  footer { margin-top: auto; padding-top: 64px; text-align: center; }
  .privacy { display: inline-flex; align-items: center; gap: 8px; margin: 0; font-size: 14px; color: var(--text); }
  .privacy :global(svg) { width: 15px; height: 15px; }
  .notice { margin: 6px 0 0; font-size: 12px; color: var(--text-3); }
  @media (max-width: 720px) { .features { grid-template-columns: 1fr; } .home { padding-top: 56px; } }
</style>
