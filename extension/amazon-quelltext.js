/**
 * **Der Quelltext der Seite, nur dann neu gebaut, wenn sich das Dokument geändert hat** (26.12.2026).
 *
 * `documentElement.innerHTML` war der teuerste Posten im Takt von `amazon.js` (Nachbau mit 2,9 Mio. Zeichen und 26.000 Elementen:
 * 10 ms je Lesung). Ohne Änderung am Dokument kommt dieselbe Zeichenkette heraus, also reicht die vorige.
 *
 * Der Beobachter ist **einmal scharf**: Er wird beim Lesen angesetzt und trennt sich bei der ersten Änderung der Seite. Auf
 * einer unruhigen Seite kostet er damit einen Aufruf je Lesung, nicht einen je Änderung.
 *
 * **Das eigene Icon zählt nicht:** `akIconZeichnen()` (box.js, für alle Anbieter) beschriftet es in jedem Takt neu, auch ohne
 * Änderung. Niemand liest seinen Text aus dem Quelltext; ohne die Ausnahme gälte das Dokument immer als geändert.
 *
 * Lädt im Manifest vor `amazon.js`. Ohne `MutationObserver` (Sandkasten der Tests) wird jedes Mal gelesen.
 */
globalThis.akAmazonQuelltextLeser = (dok) => {
  let html = ''
  let gelesenVon = null
  // takt-ok: trennt sich in vergessen() bei der ersten Änderung der Seite, also höchstens ein solcher Rückruf je Lesung (alle 2 s)
  const wache = typeof MutationObserver === 'function' ? new MutationObserver((m) => { if (m.some(vonDerSeite)) vergessen() }) : null

  function vonDerSeite({ target }) {
    const element = target?.nodeType === 3 ? target.parentElement : target
    return !element?.closest?.('.ak-icon')
  }

  function vergessen() {
    gelesenVon = null
    wache.disconnect()
  }

  return () => {
    const wurzel = dok.documentElement
    /* Was im selben Durchlauf geändert wurde, hat der Beobachter noch nicht zugestellt. */
    if (gelesenVon && (gelesenVon !== wurzel || wache.takeRecords().some(vonDerSeite))) vergessen()
    if (gelesenVon) return html
    html = dok.documentElement?.innerHTML ?? ''
    if (wache && wurzel) {
      wache.observe(wurzel, { subtree: true, childList: true, attributes: true, characterData: true })
      gelesenVon = wurzel
    }
    return html
  }
}
