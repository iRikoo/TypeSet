export type Theme = 'system' | 'light' | 'dark'
const KEY = 'pdf-editor-theme'

function stored(): Theme {
  try {
    const t = localStorage.getItem(KEY)
    return t === 'light' || t === 'dark' ? t : 'system'
  } catch {
    return 'system'
  }
}

export const theme = $state({ value: stored() })

/** Apply and remember the theme (kept in this browser only). */
export function setTheme(t: Theme) {
  theme.value = t
  const root = document.documentElement
  if (t === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', t)
  try {
    if (t === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, t)
  } catch {
    /* private mode: still applies for this visit */
  }
}
