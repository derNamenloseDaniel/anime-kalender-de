/**
 * Warten auf den Zustand statt fester Pausen am Filter-Knopf der Datenbank (`ansicht-filterknopf.mjs`, 27.12.2026): weiter geht es, sobald das Dock
 * den erwarteten Zustand hat (`aria-expanded`), keine Animation mehr läuft und Knopf, Dock und Fokus `RUHE_MS` lang gleich geblieben sind.
 * Tritt das nicht ein, wird nach `hoechstens` ms trotzdem gemessen: genau wie nach der festen Pause, der Befund bleibt derselbe.
 * Nur für Schritte, nach denen ein Endzustand geprüft wird; wo nichts passieren darf („Escape schließt nicht“), bleibt die feste Pause.
 */
export const RUHE_MS = 150

/** Einmal je Bild im Browser: wahr, wenn das Dock lange genug ruht. Merkt sich den letzten Stand in `window.__knopfRuhe`. */
export function knopfRuht({ sel, offen, ruheMs }) {
  const knopf = document.querySelector(sel)
  const kasten = (e) => {
    const b = e?.getBoundingClientRect()
    return b ? [b.x, b.y, b.width, b.height] : null
  }
  const stand = JSON.stringify([knopf?.getAttribute('aria-expanded'), kasten(knopf), kasten(knopf?.closest('.fixed')), document.activeElement === knopf])
  const laeuft = document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity)
  const erreicht = knopf?.getAttribute('aria-expanded') === String(offen)
  const vorher = window.__knopfRuhe
  if (!vorher || vorher.stand !== stand || laeuft || !erreicht) {
    window.__knopfRuhe = { stand, seit: performance.now() }
    return false
  }
  return performance.now() - vorher.seit >= ruheMs
}

/** Wartet auf `knopfRuht`, höchstens `hoechstens` ms. */
export async function warteAufKnopf(seite, sel, offen, hoechstens) {
  try {
    await seite.waitForFunction(knopfRuht, { sel, offen, ruheMs: RUHE_MS }, { timeout: hoechstens })
  } catch (e) {
    if (e.name !== 'TimeoutError') throw e
  }
}
