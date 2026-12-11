<script lang="ts">
  import { editor } from './lib/edit/editor.svelte'
  import Home from './components/Home.svelte'
  import Editor from './components/Editor.svelte'
</script>

{#if editor.original}
  <Editor />
{:else}
  <Home />
{/if}
