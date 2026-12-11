<script lang="ts">
  import type { FontFamily, FontKey } from '../lib/types'
  import { FONT_FAMILIES, fontKey, parseFontKey } from '../lib/fontStyle'

  let { value, onchange, compact = false }: { value: FontKey; onchange: (f: FontKey) => void; compact?: boolean } = $props()
  const style = $derived(parseFontKey(value))
  const set = (patch: Partial<ReturnType<typeof parseFontKey>>) => onchange(fontKey({ ...style, ...patch }))
</script>

<div class="picker" class:compact role="group" aria-label="Font">
  <label class="family">
    <span class="sr-only">Font family</span>
    <select value={style.family} onchange={(e) => set({ family: e.currentTarget.value as FontFamily })}>
      {#each FONT_FAMILIES as f}
        <option value={f.id} style="font-family:{f.css}">{f.label}</option>
      {/each}
    </select>
    <svg class="chev" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 4l2.5 2.5L7.5 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
  </label>
  <button class="toggle b" class:on={style.bold} aria-pressed={style.bold} onclick={() => set({ bold: !style.bold })} title="Bold">B</button>
  <button class="toggle i" class:on={style.italic} aria-pressed={style.italic} onclick={() => set({ italic: !style.italic })} title="Italic">I</button>
</div>

<style>
  .picker { display: inline-flex; align-items: center; gap: 2px; }
  .family { position: relative; display: inline-flex; align-items: center; }
  select {
    appearance: none; -webkit-appearance: none; height: 28px; padding: 0 24px 0 10px; border: 0; border-radius: 7px;
    background: var(--fill); color: var(--text); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
  }
  select:hover { background: var(--fill-strong); }
  .chev { position: absolute; right: 8px; pointer-events: none; color: var(--text-2); }
  .toggle {
    width: 28px; height: 28px; border: 0; border-radius: 7px; background: none; color: var(--text);
    font-size: 14px; cursor: pointer; font-family: Georgia, 'Times New Roman', serif;
  }
  .toggle:hover { background: var(--fill); }
  .toggle.on { background: var(--accent-soft); color: var(--accent); }
  .b { font-weight: 700; }
  .i { font-style: italic; }
  .compact select { height: 26px; font-size: 12px; }
  .compact .toggle { width: 26px; height: 26px; }
</style>
