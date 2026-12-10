/** Netlify can inject a review badge ("nl-wrap") that covers the app's buttons. Remove it whenever it appears. */
const SELECTOR = '.nl-wrap, nl-wrap, #nl-wrap, [id^="netlify-drawer"], netlify-drawer, [class*="netlify-badge"]'

export function hideNetlifyBadge(): void {
  if (typeof document === 'undefined') return
  const sweep = () => document.querySelectorAll(SELECTOR).forEach((el) => el.remove())
  sweep()
  new MutationObserver(sweep).observe(document.documentElement, { childList: true, subtree: true })
}
