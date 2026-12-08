import { useEffect } from 'react'
import { ECHTE_UHR, type Uhr } from './aktualisierung.ts'

/** Höchste Wartezeit, die `setTimeout` annimmt (2^31 − 1 ms, gut 24 Tage); darüber feuert er sofort. */
const MAX_WARTEN_MS = 2_147_483_647
/** Etwas nach dem Ziel feuern: Die Anzeige rechnet in ganzen Minuten (`nowHhMm`), zu früh hieße ein Bild ohne Änderung. */
const NACHLAUF_MS = 1000

/** Wartezeit bis kurz nach `ziel`, gekappt auf das, was `setTimeout` annimmt. */
export function wartezeitBis(ziel: number, jetztMs: number): number {
  return Math.min(Math.max(ziel - jetztMs, 0) + NACHLAUF_MS, MAX_WARTEN_MS)
}

type Sicht = Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>

/**
 * Ruft `tick` einmal kurz nach `ziel` auf, ein Timer, kein Dauertakt. Im verborgenen Tab läuft kein Timer (dort gedrosselt und
 * unnütz); wird der Tab wieder sichtbar, folgt sofort ein `tick` und der Timer neu. Feuert er vor dem Ziel (gekappte Wartezeit),
 * wird nachgeplant. Den nächsten Zeitpunkt nach `tick` plant der Aufrufer mit neuem `ziel`. Rückgabe: Aufräumfunktion.
 */
export function zeitpunktTakt(ziel: number | undefined, tick: () => void, doc: Sicht, uhr: Uhr = ECHTE_UHR): () => void {
  let timer: number | undefined
  const stoppe = () => {
    if (timer !== undefined) uhr.loesche(timer)
    timer = undefined
  }
  const plane = () => {
    stoppe()
    if (ziel === undefined || doc.hidden) return
    timer = uhr.setze(() => {
      timer = undefined
      if (uhr.jetzt() < ziel) plane()
      else tick()
    }, wartezeitBis(ziel, uhr.jetzt()))
  }
  const beiSicht = () => {
    if (doc.hidden) return stoppe()
    tick()
    plane()
  }
  doc.addEventListener('visibilitychange', beiSicht)
  plane()
  return () => {
    stoppe()
    doc.removeEventListener('visibilitychange', beiSicht)
  }
}

/** Zeichnet die Komponente kurz nach `ziel` neu und bei Rückkehr in den Tab; je neuem `ziel` ein neuer Timer. */
export function useNeuZeichnenUm(ziel: number | undefined, neuZeichnen: () => void): void {
  // `neuZeichnen` ist bei jedem Rendern neu, maßgeblich ist nur das Ziel.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => zeitpunktTakt(ziel, neuZeichnen, document), [ziel])
}
