import { useEffect, useState } from 'react'

const lesen = () => window.visualViewport?.height ?? window.innerHeight

/**
 * Höhe des sichtbaren Bereichs (schrumpft mit der Tastatur), solange `aktiv`. Beim Öffnen gelesen, bevor das Fenster im Dokument steht: Danach erzwänge das
 * Lesen ein Layout der ganzen Seite, das die Sperre des Hintergrunds gleich wieder verwirft (N220).
 */
export function useVisualViewportHoehe(aktiv: boolean): number {
  const [hoehe, setHoehe] = useState(lesen)
  const [war, setWar] = useState(aktiv)
  if (aktiv !== war) {
    setWar(aktiv)
    if (aktiv) setHoehe(lesen())
  }
  useEffect(() => {
    if (!aktiv) return
    const vv = window.visualViewport
    const neu = () => setHoehe(lesen())
    vv?.addEventListener('resize', neu)
    window.addEventListener('resize', neu)
    return () => {
      vv?.removeEventListener('resize', neu)
      window.removeEventListener('resize', neu)
    }
  }, [aktiv])
  return hoehe
}
