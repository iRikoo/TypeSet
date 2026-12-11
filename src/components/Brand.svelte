<script lang="ts">
  let { size = 'md' }: { size?: 'sm' | 'md' } = $props()
</script>

<span class="brand {size}">
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="15" fill="var(--accent)" />
    <path d="M18 19h28M32 19v27" stroke="#fff" stroke-width="7" stroke-linecap="round" />
    <path d="M24 49h16" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55" />
  </svg>
  <span class="word">Type<b>Set</b></span>
</span>

<style>
  .brand { display: inline-flex; align-items: center; gap: 8px; color: var(--text); }
  svg { width: 26px; height: 26px; flex: none; }
  .word { font-size: 17px; font-weight: 600; letter-spacing: -0.02em; }
  .word b { font-weight: 600; color: var(--accent); }
  .sm svg { width: 20px; height: 20px; }
  .sm .word { font-size: 14px; }
</style>
