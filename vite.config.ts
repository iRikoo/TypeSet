import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages serves from /<repo-name>/; override with BASE_PATH when deploying elsewhere.
  base: process.env.BASE_PATH ?? './',
  plugins: [svelte()],
  worker: { format: 'es' },
  build: { target: 'es2022' },
  optimizeDeps: { exclude: ['mupdf'] },
})
