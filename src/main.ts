import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'

const app = mount(App, {
  target: document.getElementById('app')!,
})

// Fade out the splash once the app is on screen; keep it up briefly so it never just flickers.
const splash = document.getElementById('splash')
if (splash) {
  const shownFor = performance.now()
  const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900
  Promise.all([document.fonts?.ready, new Promise((r) => setTimeout(r, Math.max(0, minimum - shownFor)))]).then(() => {
    requestAnimationFrame(() => {
      splash.classList.add('done')
      splash.addEventListener('transitionend', () => splash.remove(), { once: true })
      setTimeout(() => splash.remove(), 800) // in case transitionend never fires
    })
  })
}

export default app
