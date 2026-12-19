import { useEffect, useState, type RefObject } from 'react'
import { bilderFreigeben, fruehBilder } from './kachel-bild.ts'

const PRUEFUNG_MS = 200

/**
 * Ob die späten Kachelbilder der Datenbank laden dürfen (`kachel-bild.ts`): sobald die ersten Bilder im Raster `wurzel` fertig sind, spätestens nach der Frist.
 * Einmal frei, bleibt es frei (auch wenn die Liste sich ändert); ein Fenster ohne Zeitgeber (Server-Rendering) bleibt auf `false`.
 */
export function useKachelBilderFrei(wurzel: RefObject<HTMLElement | null>): boolean {
  const [frei, setFrei] = useState(false)
  useEffect(() => {
    if (frei) return
    const begonnen = Date.now()
    const takt = setInterval(() => {
      const fruehe = fruehBilder(wurzel.current)
      if (!bilderFreigeben(fruehe, Date.now() - begonnen)) return
      clearInterval(takt)
      setFrei(true)
    }, PRUEFUNG_MS)
    return () => clearInterval(takt)
  }, [frei, wurzel])
  return frei
}
