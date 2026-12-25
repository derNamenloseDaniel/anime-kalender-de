/** Messhaken in der Seite für tools/leistung-messen.mjs: lange Tasks (`__lange`) und LCP (`__lcp`). Läuft in der Seite, ohne Importe. */
export function messhaken() {
  window.__lange = []
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lange.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true })
  window.__lcp = 0
  new PerformanceObserver((l) => { const e = l.getEntries().at(-1); if (e) window.__lcp = Math.round(e.startTime) }).observe({ type: 'largest-contentful-paint', buffered: true })
}
