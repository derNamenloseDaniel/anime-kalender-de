import { memo } from 'react'
import { DbKarte, type DbKarteProps } from './db-karte.tsx'

/** Zwei Angaben mit demselben Inhalt: Schlichte Objekte und Listen werden bis `tiefe` aufgeklappt, alles andere (auch `Map` und `Set`) zählt nach Identität. */
function gleich(a: unknown, b: unknown, tiefe: number): boolean {
  if (Object.is(a, b)) return true
  if (!tiefe || !schlicht(a) || !schlicht(b)) return false
  const von = Object.entries(a)
  return von.length === Object.keys(b).length && von.every(([k, w]) => k in b && gleich(w, b[k], tiefe - 1))
}

const schlicht = (w: unknown): w is Record<string, unknown> => Array.isArray(w) || (!!w && Object.getPrototypeOf(w) === Object.prototype)

/**
 * Ob eine Kachel gleich aussähe wie zuvor. Die Listen der Favoriten und Ausgeblendeten sind bei jedem Stern neu, betreffen aber nur die Kacheln,
 * deren Titel sie nennen. Rückrufe zählen nach Identität: Der Aufrufer reicht feste herein (`useStabil`).
 */
export function gleicheKarte(a: DbKarteProps, b: DbKarteProps): boolean {
  const { favorites: favA, hidden: wegA, ausgeschlossen: ausA, ...restA } = a
  const { favorites: favB, hidden: wegB, ausgeschlossen: ausB, ...restB } = b
  return (
    gleich(restA, restB, 2) &&
    gleich(ausA, ausB, 2) &&
    b.members.every((m) => favA.has(m.id) === favB.has(m.id) && wegA.has(m.id) === wegB.has(m.id))
  )
}

/**
 * Die Kachel, die stehen bleibt, solange sich an ihr nichts ändert. Vorher rechnete jeder Tipp in der Datenbank (Stern, Filter, Titel öffnen, Suche,
 * „weitere anzeigen“) alle gezeigten Kacheln neu, bevor das nächste Bild kam.
 */
export const DbKarteGemerkt = memo(DbKarte, gleicheKarte)
