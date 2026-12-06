/**
 * **Deutsche Synchro erwartet: die Fortschreibung beim selben Anbieter** (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage):
 * „wenn anbieter vorherige staffel bereits mehrsprachig released hat können wir davon ausgehen das er es erneut tut“.
 *
 * Steht eine Ankündigung auf `offen` (`data/ankuendigungen.yaml`) und hat eine **frühere** Staffel derselben Reihe (`franchiseId`) beim
 * **selben Anbieter** einen deutschen Ton belegt (Weg mit `dub: true`, nicht bloß abgeleitet), trägt die Ankündigung am Titel `erwartet`:
 * Vorstaffel, Beleg-Link und Tag des Belegs. Das ist weder „angekündigt“ noch belegtes Deutsch; die Oberfläche kennzeichnet es als erwartet.
 * Ein **Nein-Beleg** für die neue Staffel bei diesem Anbieter (`data/dub-confirmed.yaml`, `dub: false`) hebt es auf. Hat nur ein anderer
 * Anbieter die Vorstaffel auf Deutsch, bleibt es bei „offen“ (Meldung „noch nicht angekündigt“, `news-omu.ts`).
 * Abgeleitet wird im Bau, nie von Hand in der YAML.
 */
import type { Title } from '../../shared/types.ts'
import { begannVor } from './news-omu.ts'
import { ladefehlerNein, loadDubChecks } from './dub-confirmed.ts'

export type Erwartet = NonNullable<NonNullable<Title['ankuendigung']>['erwartet']>
type Kopf = Pick<Title, 'id' | 'franchiseId' | 'jpStart' | 'jpYear'>

/** Die Vorstaffel-Kandidaten je Reihe: Titel mit mindestens einem Weg mit `dub: true` (ob er belegt ist und beim selben Anbieter liegt, prüft `leiteErwartetAb`). */
export function vorstaffelIndex(titel: readonly Title[]): Map<number, Title[]> {
  const index = new Map<number, Title[]>()
  for (const t of titel) {
    if (t.franchiseId === undefined || !(t.streams ?? []).some((s) => s.dub === true)) continue
    index.set(t.franchiseId, [...(index.get(t.franchiseId) ?? []), t])
  }
  return index
}

/** Schlüssel der Nein-Belege: `<anilistId>:<anbieter>`. */
export const neinSchluessel = (id: number, platform: string): string => `${id}:${platform}`

/** Alle Nein-Belege (`dub: false`) aus der Liste der Handbelege. */
export function neinBelege(eintraege: readonly { anilistId?: number; platform?: string; dub?: boolean }[]): Set<string> {
  return new Set(eintraege.filter((e) => e.dub === false && e.anilistId !== undefined && e.platform).map((e) => neinSchluessel(e.anilistId!, e.platform!)))
}

/** Die Nein-Belege der Handbelege (`data/dub-confirmed.yaml`); ein Ladefehler („nur 0 von n Folgen geladen“) ist kein Nein. */
export const ladeNeinBelege = (): Set<string> => neinBelege(loadDubChecks().filter((c) => !ladefehlerNein(c)))

const TAG = /^\d{4}-\d{2}-\d{2}$/
const https = (url: string | undefined): url is string => typeof url === 'string' && /^https:\/\//.test(url)

/** Der Tag, an dem der Beleg geprüft wurde: aus `dubBeleg` („hand@2026-09-25“), sonst keiner. */
const belegTag = (dubBeleg: string | undefined): string | undefined => {
  const tag = dubBeleg?.split('@')[1]
  return tag && TAG.test(tag) ? tag : undefined
}

/**
 * Die Erwartung für eine Ankündigung `offen`, oder `undefined`: keine frühere Staffel beim selben Anbieter, kein https-Beleg, oder ein
 * Nein-Beleg für diese Staffel bei diesem Anbieter. Bei mehreren Vorstaffeln gilt die späteste (die nächste vor dieser).
 */
export function leiteErwartetAb(t: Kopf, a: NonNullable<Title['ankuendigung']>, index: ReadonlyMap<number, readonly Title[]>, nein: ReadonlySet<string>): Erwartet | undefined {
  if (a.synchro !== 'offen' || t.franchiseId === undefined || nein.has(neinSchluessel(t.id, a.platform))) return undefined
  const kandidaten = (index.get(t.franchiseId) ?? []).filter((u) => u.id !== t.id && begannVor(u, t))
  for (const u of kandidaten.sort((x, y) => (y.jpStart ?? `${y.jpYear}`).localeCompare(x.jpStart ?? `${x.jpYear}`))) {
    const weg = (u.streams ?? []).find((s) => s.platform === a.platform && s.dub === true && !s.dubAbgeleitet && https(s.url))
    if (!weg) continue
    const tag = belegTag(weg.dubBeleg)
    return { vorstaffel: u.titleEn ?? u.titleRomaji ?? String(u.id), vorstaffelId: u.id, beleg: weg.url, ...(tag ? { belegtAm: tag } : {}) }
  }
  return undefined
}

/** Hängt `erwartet` an die Ankündigung des Titels, wo die Regel greift; sonst bleibt der Titel unverändert. */
export function mitErwartet<T extends Kopf & { ankuendigung?: Title['ankuendigung'] }>(t: T, index: ReadonlyMap<number, readonly Title[]>, nein: ReadonlySet<string>): T {
  if (!t.ankuendigung) return t
  const erwartet = leiteErwartetAb(t, t.ankuendigung, index, nein)
  return erwartet ? { ...t, ankuendigung: { ...t.ankuendigung, erwartet } } : t
}
