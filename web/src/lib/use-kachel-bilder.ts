import { useEffect, useState, type RefObject } from 'react'
import { beobachteFruehBilder } from './kachel-bild.ts'

/**
 * Ob die späten Kachelbilder der Datenbank laden dürfen (`kachel-bild.ts`): sobald die ersten Bilder im Raster `wurzel` fertig sind, spätestens nach der Frist.
 * Einmal frei, bleibt es frei (auch wenn die Liste sich ändert); im Server-Rendering läuft kein Effekt, es bleibt `false`.
 * `gezeichnet`: erst, wenn die ersten Bilder auch zu sehen sind (`beobachteFruehBilder`).
 */
export function useKachelBilderFrei(wurzel: RefObject<HTMLElement | null>, gezeichnet = false): boolean {
  const [frei, setFrei] = useState(false)
  useEffect(() => {
    if (frei) return
    return beobachteFruehBilder(() => wurzel.current, () => setFrei(true), undefined, gezeichnet)
  }, [frei, wurzel, gezeichnet])
  return frei
}
