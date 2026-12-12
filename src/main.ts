import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { startAnalytics } from './lib/analytics'

const app = mount(App, {
  target: document.getElementById('app')!,
})

startAnalytics()

// Fade out the splash once the app is on screen; keep it up briefly so it never just flickers.
const splash = document.getElementById('splash')
if (splash) {
  const shownFor = performance.now()
  const minimum = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900
  Promise.all([document.fonts?.ready, new Promise((r) => setTimeout(r, Math.max(0, minimum - shownFor)))]).then(() => {
    requestAnimationFrame(() => {
      let gone = false
      const finish = () => {
        if (gone) return
        gone = true
        splash.remove()
        window.dispatchEvent(new Event('splashdone')) // the page's own entrance animations start now
      }
      splash.classList.add('done')
      splash.addEventListener('transitionend', (e) => e.target === splash && e.propertyName === 'opacity' && finish())
      setTimeout(finish, 800) // in case transitionend never fires
    })
  })
}

export default app
