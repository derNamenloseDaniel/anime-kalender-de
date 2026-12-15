import { useSyncExternalStore } from 'react'

/**
 * Zustand „Eine neue Fassung der Seite ist da" (Daniel, 15.12.2026). Die Erkennung (`aktualisierung.ts`) setzt ihn, der Hinweis im Kopf
 * (`NeueVersionHinweis.tsx`) liest ihn. Einmal gesetzt bleibt er bis zum Neuladen; nichts lädt von selbst neu.
 */
let verfuegbar = false
const hoerer = new Set<() => void>()

export function neueVersionVerfuegbar(): boolean {
  return verfuegbar
}

export function meldeNeueVersion(): void {
  if (verfuegbar) return
  verfuegbar = true
  hoerer.forEach((h) => h())
}

/** Nur für Tests und Vorschau (Bildschirmfoto mit erzwungenem Hinweis). */
export function setzeNeueVersion(wert: boolean): void {
  verfuegbar = wert
  hoerer.forEach((h) => h())
}

function abonniere(f: () => void): () => void {
  hoerer.add(f)
  return () => void hoerer.delete(f)
}

export function useNeueVersion(): boolean {
  return useSyncExternalStore(abonniere, neueVersionVerfuegbar, neueVersionVerfuegbar)
}
