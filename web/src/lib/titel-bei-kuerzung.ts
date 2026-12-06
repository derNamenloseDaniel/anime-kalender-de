/** Das Stück eines Elements, das der Helfer braucht; echte Elemente passen, Tests brauchen kein DOM. */
export interface KuerzbaresElement {
  scrollHeight: number
  clientHeight: number
  scrollWidth: number
  clientWidth: number
}

/** Ob der Inhalt mit Auslassungspunkten gekürzt ist (`line-clamp`, `truncate`); +1 fängt Rundung ab. */
export function istGekuerzt(el: KuerzbaresElement): boolean {
  return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
}

/**
 * Attribute für einen gekürzten Titel: der volle Name als `data-hinweis`, dazu die Marke `data-hinweis-kuerzung`.
 * Die gemeinsame Fläche (`KuerzungsHinweisFlaeche`, `hinweis-flaeche.tsx`) zeigt ihn in unserer Blase und misst erst beim
 * Darüberfahren, ob wirklich gekürzt ist; ohne Kürzung bleibt die Blase aus. Nie das native `title` (Daniel, 06.12.2026).
 * Der Text kommt aus dem Namen, nicht aus innerText: `TrefferName` fügt Hervorhebungen ein.
 */
export function kuerzungsHinweis(name: string): { 'data-hinweis': string; 'data-hinweis-kuerzung': '' } {
  return { 'data-hinweis': name, 'data-hinweis-kuerzung': '' }
}
