import type { Title } from './types.ts'

/**
 * **Titellisten ohne das, was der Kern schon trägt** (`titles-rest.json` und `datenbank-kacheln.json`, nur für die Webseite).
 *
 * `titles-core.json` lädt jede Ansicht. Seine Titel stehen in den großen Listen ein zweites Mal, und beim Zusammenführen gewinnt der Kern.
 * Eine dünne Zeile trägt deshalb nur `id` und die Felder, die dem Kern fehlen; `fuelleAuf` setzt sie vor jeder Benutzung mit ihm zusammen.
 * Dünn erkennt man am fehlenden `slug` (jeder ganze Titel hat einen), nie an der Zahl der Felder: Die Übersetzung in eigene Kennungen
 * hängt Felder an. `titles.json` bleibt vollständig (öffentlich zugesagt).
 */
export const TITEL_REST_DATEI = 'titles-rest'

export interface DuenneListe {
  /** Fingerabdruck des Kerns, gegen den ausgedünnt wurde (`kernStempel`). */
  kern: string
  titel: Title[]
}

/**
 * Wie viele Titel und Felder der Kern hat: Stammen Liste und Kern aus verschiedenen Bauten (Zwischenspeicher), fehlte sonst still jedes Feld,
 * das der ältere Kern noch nicht führt. `al` zählt nicht mit, es entsteht erst bei der Übersetzung in eigene Kennungen.
 */
export function kernStempel(kern: Title[]): string {
  let felder = 0
  for (const t of kern) felder += Object.keys(t).length - ('al' in t ? 1 : 0)
  return `${kern.length}:${felder}`
}

const nachId = (kern: Title[]): Map<number, Title> => new Map(kern.map((t) => [t.id, t]))

/** Schneidet die dünne Liste: gleiche Titel in gleicher Reihenfolge. */
export function duenneAus(voll: Title[], kern: Title[]): DuenneListe {
  const kerne = nachId(kern)
  const titel = voll.map((t) => {
    const k = kerne.get(t.id)
    return k ? (Object.fromEntries(Object.entries(t).filter(([name]) => name === 'id' || !(name in k))) as unknown as Title) : t
  })
  return { kern: kernStempel(kern), titel }
}

/**
 * Die ganzen Zeilen wieder: dünne mit ihrem Kern, ganze unverändert. `undefined`, wenn der Kern nicht zur Liste passt — dann gibt es keine
 * einzige Zeile, nie eine halbe. Eine Liste ohne Hülle (Kachel-Datei aus einem Bau vor der Umstellung) geht unverändert durch.
 */
export function fuelleAuf(liste: DuenneListe | Title[], kern: Title[]): Title[] | undefined {
  if (Array.isArray(liste)) return liste
  if (liste.kern !== kernStempel(kern)) return undefined
  const kerne = nachId(kern)
  const ganze: Title[] = []
  for (const zeile of liste.titel) {
    if ('slug' in zeile) ganze.push(zeile)
    else {
      const k = kerne.get((zeile as Title).id)
      if (!k) return undefined
      ganze.push({ ...(zeile as Title), ...k })
    }
  }
  return ganze
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Gleiche Felder mit gleichen Werten, die Reihenfolge der Felder ist frei. */
export const gleicheFelder = (a: object, b: object): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([name, wert]) => name in b && gleich(wert, (b as Record<string, unknown>)[name]))

/**
 * Widersprüche zwischen dünner Liste, voller Liste und Kern (leer = in Ordnung): Aufgefüllt muss jede Zeile genau das sein, was die Seite
 * bisher aus voller Zeile und Kern zusammensetzte (`{ ...voll, ...kern }`).
 */
export function pruefeDuenneListe(liste: DuenneListe, voll: Title[], kern: Title[]): string[] {
  const ganze = fuelleAuf(liste, kern)
  if (!ganze) return ['Dünne Liste passt nicht zu ihrem Kern (Stempel oder fehlender Titel)']
  const fehler: string[] = []
  if (ganze.length !== voll.length) fehler.push(`Dünne Liste: ${ganze.length} Titel statt ${voll.length}`)
  const kerne = nachId(kern)
  voll.forEach((v, i) => {
    const g = ganze[i]
    if (!g || g.id !== v.id) fehler.push(`Dünne Liste: Titel an Stelle ${i} ist ${g ? g.id : 'nichts'} statt ${v.id}`)
    else if (!gleicheFelder('slug' in liste.titel[i]! ? { ...g, ...kerne.get(v.id) } : g, { ...v, ...kerne.get(v.id) })) fehler.push(`Dünne Liste: Titel ${v.id} weicht aufgefüllt ab`)
  })
  return fehler.slice(0, 20)
}
