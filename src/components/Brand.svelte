<script lang="ts">
  let { size = 'md' }: { size?: 'sm' | 'md' } = $props()
</script>

<span class="brand {size}">
  <span class="word">Type<b>Set</b></span>
</span>

<style>
  .brand { display: inline-flex; align-items: center; gap: 8px; color: var(--text); }
  .word { font-size: 17px; font-weight: 600; letter-spacing: -0.02em; }
  .word b { font-weight: 600; color: var(--accent); }
  .sm .word { font-size: 14px; }
</style>
