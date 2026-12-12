import { inject } from '@vercel/analytics'

declare const __ON_VERCEL__: boolean

/**
 * Count page visits with Vercel Web Analytics, on Vercel builds only. Never pass anything about the user's
 * PDF (file name, text, edits) to analytics: the site promises that files stay on the device.
 */
export function startAnalytics() {
  if (!__ON_VERCEL__) return
  // Send the bare page address, without any query string or hash.
  inject({ mode: 'production', beforeSend: (e) => ({ ...e, url: e.url.split(/[?#]/)[0] }) })
}
