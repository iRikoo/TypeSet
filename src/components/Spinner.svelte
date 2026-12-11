<script lang="ts">
  /** Apple-style activity indicator: 8 fading bars. */
  let { size = 20, label = 'Loading' }: { size?: number; label?: string } = $props()
</script>

<span class="spinner" style="width:{size}px; height:{size}px" role="status" aria-label={label}>
  {#each Array(8) as _, i}
    <i style="transform: rotate({i * 45}deg); animation-delay: {(i - 8) * 0.125}s"></i>
  {/each}
</span>

<style>
  .spinner { position: relative; display: inline-block; flex: none; color: currentColor; }
  i {
    position: absolute; left: 46%; top: 0; width: 8%; height: 28%; border-radius: 99px;
    background: currentColor; transform-origin: 50% 178%; opacity: 0.18;
    animation: fade 1s linear infinite;
  }
  @keyframes fade { from { opacity: 0.85; } to { opacity: 0.18; } }
  @media (prefers-reduced-motion: reduce) { i { animation-duration: 2.4s; } }
</style>
