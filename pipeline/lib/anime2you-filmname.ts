/**
 * **Wie Anime2You einen Film nennt und wie er bei uns heißt** (N155, 27.12.2026). Zwei Abweichungen, bei denen derselbe Film sicher gemeint ist:
 *
 * - **Deutscher Name ohne den angehängten Originalnamen:** Der Bestand führt „Tränen der Erinnerung: Only Yesterday“, der Artikel „Tränen der Erinnerung“. Der Teil
 *   hinter dem Doppelpunkt ist selbst ein Name desselben Films, der Teil davor also sein deutscher Name. Ohne Handeintrag hätten zwei Filme an Silvester gefehlt.
 * - **Filmnummer und Schreibweise:** „Detektiv Conan Film 27: Das 1-Million-Dollar-Pentagram“ für „Detektiv Conan: Das 1-Million-Dollar-Pentagramm“.
 *
 * Beide gelten nur für Filme und nur, wenn `anime2you-uebernahme.ts` mit dem genauen Namen nichts fand. Trägt ein anderer Titel denselben Anfang („DanMachi“
 * neben „DanMachi: … Arrow of the Orion“, „Project Itoh“ mit drei Filmen), ist der Kurzname eine Reihe und kein Film: dann gibt es ihn nicht.
 */
import type { Title } from '../../shared/types.ts'
import { namensWoerter } from './sammel-titel.ts'
import { titelNamen } from './titel-name-trifft.ts'

/** So viele Wörter braucht ein Kurzname; ein einzelnes Wort („Sarusuberi“) ist zu leicht der Name einer Reihe, die der Bestand nicht führt. */
const KURZNAME_WOERTER = 2
/** So viele Wörter braucht ein Name, bei dem ein doppelter Mitlaut nicht zählt. */
const SCHREIBWEISE_WOERTER = 4

const folge = (name: string): string => namensWoerter(name).join(' ')

/** Das erste Wort eines Namens; ein Anfang ohne Buchstaben („– Titel“) braucht den ganzen Namen. */
const erstesWort = (name: string): string | undefined => namensWoerter(name.split(' ', 1)[0]!)[0] ?? namensWoerter(name)[0]

/** Die Teile „vorn“ eines Namens „vorn: hinten“, bei denen „hinten“ ein weiterer Name desselben Films ist. */
function deutscheTeile(t: Title): string[] {
  const namen = [...new Set(titelNamen(t))]
  return namen.flatMap((n) =>
    [...n.matchAll(/:\s+|\s[-–]\s/g)].flatMap((m) => {
      const hinten = folge(n.slice(m.index + m[0].length))
      return hinten && namen.some((x) => x !== n && folge(x) === hinten) ? [n.slice(0, m.index)] : []
    }),
  )
}

/** Die Kurznamen der Filme des Bestands, je Titel-Kennung; ein Kurzname, mit dem auch ein anderer Titel beginnt, fehlt. */
export function filmKurznamen(titel: Title[]): Map<number, string[]> {
  const kandidaten = titel
    .filter((t) => t.format === 'MOVIE')
    .flatMap((t) => [...new Set(deutscheTeile(t))].map((name) => ({ id: t.id, name, frage: folge(name) })))
    .filter((k) => k.frage.split(' ').length >= KURZNAME_WOERTER)
  if (!kandidaten.length) return new Map()
  /* Nur Namen mit demselben ersten Wort ganz zerlegen: das spart fast den ganzen Bestand. */
  const anfaenge = new Set<string | undefined>(kandidaten.map((k) => k.frage.split(' ')[0]))
  const verwandt = titel.flatMap((t) => titelNamen(t).flatMap((n) => (anfaenge.has(erstesWort(n)) ? [{ id: t.id, n: folge(n) }] : [])))
  const erg = new Map<number, string[]>()
  for (const k of kandidaten) {
    if (verwandt.some((a) => a.id !== k.id && (a.n === k.frage || a.n.startsWith(`${k.frage} `)))) continue
    erg.set(k.id, [...(erg.get(k.id) ?? []), k.name])
  }
  return erg
}

/**
 * Der Name ohne Filmnummer und mit einfachen Mitlauten, als Schlüssel; `undefined` für kurze Namen. Selbstlaute bleiben, sonst wäre „Overlord II“ gleich
 * „Overlord I“; Ziffern bleiben, sonst wäre „Film 2“ gleich „Film 22“.
 */
export function filmSchreibweise(name: string): string | undefined {
  const w = namensWoerter(name.replace(/\s+Film\s+\d{1,2}(?=:\s)/i, ''))
  return w.length < SCHREIBWEISE_WOERTER ? undefined : w.join('').replace(/([bdfgklmnprst])\1/g, '$1')
}
