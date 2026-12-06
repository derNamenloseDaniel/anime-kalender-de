/** Das Stück eines Elements, das der Helfer braucht; echte Elemente passen, Tests brauchen kein DOM. */
export interface KuerzbaresElement {
  scrollHeight: number
  clientHeight: number
  scrollWidth: number
  clientWidth: number
  setAttribute(name: string, wert: string): void
  removeAttribute(name: string): void
}

/** Ob der Inhalt mit Auslassungspunkten gekürzt ist (`line-clamp`, `truncate`); +1 fängt Rundung ab. */
export function istGekuerzt(el: KuerzbaresElement): boolean {
  return el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
}

/**
 * `onMouseEnter` für einen gekürzten Titel: gemessen wird erst beim Darüberfahren (nicht beim Rendern,
 * kein Beobachter, kein Zustand). Gekürzt → `title` mit dem vollen Namen, sonst kein `title`.
 * Der Text kommt aus dem Namen, nicht aus innerText: `TrefferName` fügt Hervorhebungen ein.
 */
export function kuerzungsHover(name: string): { onMouseEnter: (e: { currentTarget: KuerzbaresElement }) => void } {
  return {
    onMouseEnter: (e) => {
      if (istGekuerzt(e.currentTarget)) e.currentTarget.setAttribute('title', name) // title-ok: nur bei Kürzung, Wunsch von Daniel 06.12.2026; Tooltip-Bauteil wäre je Karte ein Zusatzbaum
      else e.currentTarget.removeAttribute('title')
    },
  }
}
