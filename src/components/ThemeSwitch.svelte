<script lang="ts">
  import { theme, setTheme, type Theme } from '../lib/theme.svelte'

  const options: { id: Theme; label: string; icon: string }[] = [
    { id: 'light', label: 'Light', icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
    { id: 'dark', label: 'Dark', icon: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>' },
    { id: 'system', label: 'System', icon: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>' },
  ]
</script>

<div class="theme" role="radiogroup" aria-label="Appearance">
  {#each options as o}
    <button
      role="radio"
      aria-checked={theme.value === o.id}
      class:active={theme.value === o.id}
      title={o.label}
      aria-label={o.label}
      onclick={() => setTheme(o.id)}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html o.icon}</svg>
    </button>
  {/each}
</div>

<style>
  .theme { display: inline-flex; padding: 2px; border-radius: 9px; background: var(--fill); }
  button {
    width: 28px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 7px;
    background: transparent; color: var(--text-2); cursor: pointer;
    transition: background 0.2s var(--ease), color 0.2s var(--ease), box-shadow 0.2s var(--ease);
  }
  button:hover { color: var(--text); }
  button.active { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm), 0 0 0 0.5px var(--hairline); }
</style>
