import { folgenKern } from '../../shared/folgen-zuordnung.ts'
import type { Title } from '../../shared/types.ts'
import type { AdnShow } from './adn.ts'
import type { WikiListen } from './tv-termine.ts'
import type { WikiFolge } from './wikipedia-folgen.ts'

/**
 * **ADN-Folgentitel als letzter Rückfall für die Nummer einer TV-Sendung** (04.12.2026, Mängelart `tv-sichtung-ohne-folge`, Eyeshield 21).
 * ProSieben MAXX nennt „Der Götterbote“; TMDB führt dort „Folge 85“, aniSearch „Der von Gott geliebte Mann“ — nur der ADN-Katalog trägt den
 * Titel der deutschen Fassung samt Nummer. ADN zählt aber je Staffel/`order` teils anders als wir; deshalb gilt eine Show nur, wenn alles
 * zusammenpasst (jede Bedingung belegt die Zählweise, sonst bleibt die Sendung ohne Nummer — geraten wird nicht):
 *  1. Die Show ist über die vorhandene ADN-Zuordnung (`loeseAdnTitelIds`) einem Titel zugeordnet, und kein zweiter Show trägt denselben Titel.
 *  2. Die Folgennummern (`episode` der Folgen vom Typ EPS) sind eindeutig und lückenlos 1…N: durchgezählt, nicht je Staffel neu.
 *  3. N übersteigt die Folgenzahl des Titels nicht (Yu-Gi-Oh! 236 gegen 224: andere Zählung).
 *  4. Mindestens `MIN_BELEG` Folgentitel stehen wörtlich auch in einer bestehenden Liste des Titels (je Liste einmalig) — alle mit derselben Nummer.
 * Übernommen wird nur, was die bestehenden Listen (führende Liste, aniSearch-Ersatz) noch nicht kennen; sie gewinnen immer.
 */
export const MIN_BELEG = 2

export type AdnFolgen = Record<string, WikiFolge[]>

const PLATZHALTER = /^(folge|episode) \d+$/i

/** Die Nummern der Folgen vom Typ EPS, wenn sie eindeutig und lückenlos 1…N laufen; sonst `undefined`. */
function durchgezaehlt(show: Pick<AdnShow, 'episodes'>): { nr: number; titel: string }[] | undefined {
  const eps = show.episodes.filter((e) => e.type === 'EPS')
  if (!eps.length || eps.some((e) => !Number.isInteger(e.episode))) return undefined
  const nummern = new Set(eps.map((e) => e.episode!))
  if (nummern.size !== eps.length || Math.min(...nummern) !== 1 || Math.max(...nummern) !== eps.length) return undefined
  return eps.map((e) => ({ nr: e.episode!, titel: (e.title ?? '').trim() }))
}

/** Je wörtlich gleichem Folgentitel (einmalig in beiden Listen): gleiche und abweichende Nummer. */
export function zaehlBeleg(adn: WikiFolge[], bestehend: WikiFolge[]): { gleich: number; anders: number } {
  const nummern = new Map<string, number[]>()
  for (const f of bestehend) nummern.set(folgenKern(f.dt), [...(nummern.get(folgenKern(f.dt)) ?? []), f.nr])
  const eigene = new Map<string, number>()
  for (const f of adn) eigene.set(folgenKern(f.dt), (eigene.get(folgenKern(f.dt)) ?? 0) + 1)
  let gleich = 0
  let anders = 0
  for (const f of adn) {
    const k = folgenKern(f.dt)
    const n = nummern.get(k)
    if (n?.length !== 1 || eigene.get(k) !== 1) continue
    if (n[0] === f.nr) gleich++
    else anders++
  }
  return { gleich, anders }
}

/**
 * Die ADN-Folgentitel je Titel (Schlüssel = Titel-ID) für die Shows, deren `titleId` gesetzt ist (`loeseAdnTitelIds`). `liste` ist die
 * Folgenliste ohne ADN (führende Liste und Ersatz des Titels): Was dort schon steht, kommt nicht noch einmal hinein.
 */
export function adnFolgenListe(shows: AdnShow[], titles: Map<number, Pick<Title, 'episodes'>>, liste: WikiListen): AdnFolgen {
  const jeTitel = new Map<number, AdnShow[]>()
  for (const s of shows) if (s.titleId !== undefined) jeTitel.set(s.titleId, [...(jeTitel.get(s.titleId) ?? []), s])
  const aus: AdnFolgen = {}
  for (const [id, treffer] of jeTitel) {
    const show = treffer[0]!
    const eps = treffer.length === 1 ? durchgezaehlt(show) : undefined
    const folgenzahl = titles.get(id)?.episodes
    if (!eps || folgenzahl === undefined || eps.length > folgenzahl) continue
    const adn = eps.filter((e) => e.titel && !PLATZHALTER.test(e.titel)).map((e) => ({ nr: e.nr, dt: e.titel }))
    const eigene = liste[String(id)]
    const bestehend = [...(eigene?.folgen ?? []), ...(eigene?.ersatz ?? [])]
    const beleg = zaehlBeleg(adn, bestehend)
    if (beleg.gleich < MIN_BELEG || beleg.anders > 0) continue
    const bekannt = new Set(bestehend.map((f) => folgenKern(f.dt)))
    const neu = adn.filter((f) => !bekannt.has(folgenKern(f.dt)))
    if (neu.length) aus[String(id)] = neu
  }
  return aus
}

/** Hängt die ADN-Folgen als `adn` an die bestehende Liste des Titels (ohne Liste gibt es nie eine ADN-Liste: `MIN_BELEG` braucht Treffer in ihr). */
export function mitAdnFolgen(liste: WikiListen, adn: AdnFolgen): WikiListen {
  return Object.fromEntries(Object.entries(liste).map(([id, l]) => [id, adn[id] ? { ...l, adn: adn[id] } : l]))
}
