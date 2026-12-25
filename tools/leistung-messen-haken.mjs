/**
 * Messhaken in der Seite für tools/leistung-messen.mjs: lange Tasks und LCP, dazu das Warten auf Ruhe. Beide Funktionen laufen in der Seite, ohne Importe.
 *
 * Ein `PerformanceObserver` stellt seine Einträge erst in einem späteren Task zu; unter CPU-Drosselung oder Last liegt ein fertiger langer
 * Task beim Auslesen oft noch im Puffer (25.12.2026: Handy meldete „lange Tasks 0“ in 6 von 8 Läufen ohne Last). `abholen()` leert den Puffer
 * mit `takeRecords()` und muss vor jedem Auslesen laufen.
 */
export function messhaken() {
  const m = { lange: [], ende: 0, lcp: 0 }
  window.__leistung = m
  const beobachte = (art, nimm) => {
    const beobachter = new PerformanceObserver((l) => l.getEntries().forEach(nimm))
    beobachter.observe({ type: art, buffered: true })
    return () => beobachter.takeRecords().forEach(nimm)
  }
  const tasks = beobachte('longtask', (e) => {
    m.lange.push(Math.round(e.duration))
    m.ende = Math.max(m.ende, e.startTime + e.duration)
  })
  const lcp = beobachte('largest-contentful-paint', (e) => (m.lcp = Math.round(e.startTime)))
  m.abholen = () => {
    tasks()
    lcp()
  }
}

/**
 * Für `waitForFunction`: liefert die Messwerte, sobald seit `ab` (Seitenzeit) und seit dem Ende des letzten langen Tasks mehr als `ruheMs`
 * vergangen sind (`stand: 'ruhe'`), oder wenn das nach `hoechstensMs` seit `ab` noch nicht so ist (`stand: 'frist'`, Seite kommt nicht zur
 * Ruhe); sonst false (weiter warten). Abholen und Ablesen in einem Schritt: dazwischen kann kein Task liegen bleiben.
 */
export function ruhig([ab, ruheMs, hoechstensMs]) {
  const m = window.__leistung
  m.abholen()
  const jetzt = performance.now()
  const still = jetzt - Math.max(ab, m.ende) > ruheMs
  if (!still && jetzt - ab <= hoechstensMs) return false
  const nav = performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd | 0
  return { stand: still ? 'ruhe' : 'frist', lcp: m.lcp, lange: m.lange, nav }
}
