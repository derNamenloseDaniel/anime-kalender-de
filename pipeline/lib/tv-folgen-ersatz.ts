
import { folgenKern } from '../../shared/folgen-zuordnung.ts'
import type { WikiFolge } from './wikipedia-folgen.ts'
import type { WikiListen } from './tv-termine.ts'

const hoechsteNr = (folgen: WikiFolge[]): number => folgen.reduce((m, f) => Math.max(m, f.nr), 0)

const letztesWort = (s: string): string => (s.toLowerCase().match(/[\p{L}\p{N}-]+/gu) ?? []).at(-1) ?? ''

/**
 * Gilt die per `nummerFuer` (auch unscharf) gefundene Nummer des Ersatzes? Endet der Titel in der Liste auf ein anderes Zählwort als der der Sendung
 * („Teil 1“ gegen „Teil 2“, „II“ gegen „III“: ein Zeichen Abstand, aber eine andere Folge), ist es eine andere Folge; ein kurzes Schlusswort (bis 3 Zeichen) muss gleich sein.
 */
export function ersatzNummerGilt(ersatz: WikiFolge[], nr: number, folge: string): boolean {
  const dt = ersatz.find((f) => f.nr === nr)?.dt
  if (dt === undefined) return false
  const a = letztesWort(dt)
  const b = letztesWort(folge)
  return a === b || (a.length > 3 && b.length > 3)
}

const MIN_GLEICH = 5

/**
 * Um wie viel zählt die führende Liste höher als aniSearch (Pokémon Reisen: TMDB franchiseweit, aniSearch ab 1; Nr. 1112 = aniSearch 24)? Belegt nur,
 * wenn mindestens fünf wörtlich gleiche, je Liste einmalige Folgentitel denselben Abstand haben und Abweichler die Ausnahme bleiben (wie `ohneWikiVersatz`).
 */
export function zaehlVersatz(fuehrend: WikiFolge[], ani: WikiFolge[]): number | undefined {
  const nummern = new Map<string, number[]>()
  for (const f of fuehrend) nummern.set(folgenKern(f.dt), [...(nummern.get(folgenKern(f.dt)) ?? []), f.nr])
  const je = new Map<number, number>()
  let treffer = 0
  for (const f of ani) {
    const n = nummern.get(folgenKern(f.dt))
    if (n?.length !== 1) continue
    treffer++
    je.set(n[0]! - f.nr, (je.get(n[0]! - f.nr) ?? 0) + 1)
  }
  const [versatz, gleich] = [...je.entries()].sort((a, b) => b[1] - a[1])[0] ?? []
  return versatz !== undefined && gleich !== undefined && versatz > 0 && gleich >= MIN_GLEICH && gleich > 4 * (treffer - gleich) ? versatz : undefined
}

/** Die aniSearch-Folgen als Ersatz für die führende Liste: bei gleichem Zählmaß wie sie sind, bei höherer Zählung nur um den belegten Versatz verschoben. */
function ersatzFolgen(l: WikiListen[string], ani: WikiFolge[]): WikiFolge[] | undefined {
  if (hoechsteNr(l.folgen) <= hoechsteNr(ani)) return ani
  const versatz = zaehlVersatz(l.folgen, ani)
  return versatz === undefined ? undefined : ani.map((f) => ({ ...f, nr: f.nr + versatz }))
}

/**
 * Hängt jeder Liste, die die aniSearch-Liste des Titels überstimmt (TMDB, Wikipedia, RTL+), die aniSearch-Liste als Ersatz an: Nennt die Sendung einen
 * Folgentitel, den nur aniSearch kennt (Dororo, Eyeshield 21: TMDB schreibt sie anders), bekommt sie dort ihre Nummer. Zählt die führende Liste höher
 * als aniSearch (Pokémon Reisen franchiseweit bis 1235, aniSearch bis 90), nur mit belegtem Versatz (`zaehlVersatz`), sonst wäre es eine andere Zählung.
 */
export function mitAnisearchErsatz(liste: WikiListen, anisearch: WikiListen): WikiListen {
  return Object.fromEntries(
    Object.entries(liste).map(([id, l]) => {
      const ani = anisearch[id]
      const ersatz = ani && ani !== l ? ersatzFolgen(l, ani.folgen) : undefined
      return [id, ersatz ? { ...l, ersatz } : l]
    }),
  )
}
