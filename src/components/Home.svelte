<script lang="ts">
  import Dropzone from './Dropzone.svelte'
  import { icons } from './icons'
  import ThemeSwitch from './ThemeSwitch.svelte'
  import Brand from './Brand.svelte'
  import { SITE } from '../lib/site'

  /**
   * Pop cards in one by one whenever they scroll into view (down or back up), and reset them once they
   * leave, so the animation plays again next time.
   */
  function popIn(section: HTMLElement) {
    const io = new IntersectionObserver((entries) => {
      const entering = entries.filter((e) => e.isIntersecting).sort((a, b) =>
        a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      // Scrolling up, cards enter from the top: order the batch so the nearest edge pops first.
      if (entering.length && entering[0].boundingClientRect.top < 0) entering.reverse()
      entering.forEach((e, n) => {
        const el = e.target as HTMLElement
        el.style.setProperty('--d', n * 110 + 'ms')
        el.classList.add('in')
      })
      for (const e of entries) if (!e.isIntersecting) (e.target as HTMLElement).classList.remove('in')
    }, { threshold: 0.15 })
    for (const card of section.children) io.observe(card)
    return { destroy: () => io.disconnect() }
  }
  // Required by the AGPL (TypeSet uses MuPDF): visitors must be offered the source. Set at build time.
  const SOURCE_URL = import.meta.env.VITE_SOURCE_URL as string | undefined
</script>

<header class="top"><div class="top-inner"><Brand size="lg" /><ThemeSwitch size="lg" /></div></header>

<main class="home">
  <section class="hero">
    <h1>Fix any PDF.<br /><span>Right in your browser.</span></h1>
    <p class="lead">Correct typos and wrong names, add text, and sign.</p>
  </section>

  <section class="card"><Dropzone /></section>

  <section class="features" use:popIn>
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
    <div class="feature">
      <div class="f-icon">{@html icons.erase}</div>
      <h3>Remove</h3>
      <p>Take out an old signature, image or stamp with one click.</p>
    </div>
  </section>

  <footer>
    <p>{SITE.name} — your files never leave your device. No sign-up required.</p>
    <p>
      © {new Date().getFullYear()} {#if SITE.authorUrl}<a href={SITE.authorUrl} target="_blank" rel="noopener">{SITE.author}</a>{:else}{SITE.author}{/if}
      {#if SOURCE_URL}· <a href={SOURCE_URL} target="_blank" rel="noopener">Source code</a>{/if}
    </p>
  </footer>
</main>

<style>
    .top { position: fixed; inset: 0 0 auto 0; z-index: 5; height: 68px; background: color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter: saturate(180%) blur(20px); -webkit-backdrop-filter: saturate(180%) blur(20px); border-bottom: 0.5px solid var(--hairline); }
  .top-inner { max-width: 1032px; height: 100%; margin: 0 auto; padding: 0 24px; display: flex; align-items: center; justify-content: space-between; }
  .home { min-height: 100%; max-width: 1032px; margin: 0 auto; padding: 140px 24px 48px; display: flex; flex-direction: column; align-items: center; }
  .hero { text-align: center; max-width: 820px; }
  h1 { margin: 0; font-size: clamp(44px, 7.4vw, 76px); line-height: 1.04; font-weight: 700; letter-spacing: -0.035em; }
  h1 span { color: var(--text-3); }
  /* Silver shine sweeping across the headline */
  h1, h1 span {
    --shine: #aeaeb4;
    background: linear-gradient(105deg, var(--base) 0%, var(--base) 38%, var(--shine) 50%, var(--base) 62%, var(--base) 100%);
    background-size: 300% 100%;
    -webkit-background-clip: text; background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: shine 4.5s cubic-bezier(0.45, 0, 0.25, 1) infinite;
  }
  h1 { --base: var(--text); }
  h1 span { --base: var(--text-3); animation-delay: 0.12s; }
  :global(:root[data-theme='dark']) h1, :global(:root[data-theme='dark']) h1 span { --shine: #ffffff; }
  @media (prefers-color-scheme: dark) { :global(:root:not([data-theme='light'])) h1, :global(:root:not([data-theme='light'])) h1 span { --shine: #ffffff; } }
  :global(:root[data-theme='dark']) h1 { --base: #c7c7cc; }
  @media (prefers-color-scheme: dark) { :global(:root:not([data-theme='light'])) h1 { --base: #c7c7cc; } }
  @keyframes shine { 0% { background-position: 100% 0; } 60%, 100% { background-position: 0% 0; } }
  @media (prefers-reduced-motion: reduce) { h1, h1 span { animation: none; } }
  .lead { margin: 22px auto 0; max-width: 600px; font-size: 21px; line-height: 1.4; color: var(--text-2); letter-spacing: -0.015em; }
  .card { width: 100%; margin-top: 64px; }
  .features { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; width: 100%; margin-top: 40px; }
  .feature {
    position: relative; overflow: hidden; padding: 28px; border-radius: var(--radius); background: var(--surface); box-shadow: var(--shadow-sm);
    opacity: 0; transform: translateY(28px) scale(0.9);
    transition: transform 0.3s var(--ease), box-shadow 0.3s var(--ease);
  }
  .feature:global(.in) { opacity: 1; transform: none; animation: pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) var(--d, 0ms) backwards; }
  @keyframes pop {
    from { opacity: 0; transform: translateY(28px) scale(0.9); }
    60% { opacity: 1; }
    to { opacity: 1; transform: none; }
  }
  .feature::after {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    background: linear-gradient(115deg, transparent 35%, color-mix(in srgb, var(--text) 7%, transparent) 50%, transparent 65%);
    transform: translateX(-120%); transition: transform 0.8s var(--ease);
  }
  .f-icon { transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); }
  @media (hover: hover) {
    .feature:global(.in):hover { transform: translateY(-4px); box-shadow: var(--shadow-md); }
    .feature:hover::after { transform: translateX(120%); }
    .feature:hover .f-icon { transform: scale(1.12) rotate(-6deg); }
  }
  .feature:global(.in):active { transform: scale(0.98); transition-duration: 0.15s; }
  @media (prefers-reduced-motion: reduce) {
    .feature, .feature:global(.in) { opacity: 1; transform: none; animation: none; transition: box-shadow 0.3s var(--ease); }
    .feature::after { display: none; }
  }
  .f-icon { width: 46px; height: 46px; border-radius: 12px; display: grid; place-items: center; background: var(--accent-soft); color: var(--accent); }
  .feature h3 { margin: 16px 0 6px; font-size: 19px; font-weight: 600; }
  .feature p { margin: 0; color: var(--text-2); font-size: 15px; line-height: 1.45; }
  footer { margin-top: auto; padding-top: 80px; text-align: center; font-size: 13px; line-height: 1.6; color: var(--text-2); }
  footer p { margin: 0; }
  footer a { color: inherit; text-decoration: none; }
  footer a:hover { color: var(--text); text-decoration: underline; }
  @media (max-width: 900px) { .features { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 560px) { .features { grid-template-columns: 1fr; } .home { padding-top: 100px; } }
</style>
