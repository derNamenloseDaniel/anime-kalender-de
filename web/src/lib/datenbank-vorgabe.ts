import type { Release, Title } from '@shared/types.ts'
import type { KopfArt, KopfZahlen } from '@shared/datenbank-kopf.ts'
import { fuerBesucher } from '@shared/nur-deutsch.ts'
import type { Dataset } from './data.ts'
import { ordneListe } from './db-liste.ts'
import { ohneEcchi } from './ecchi.ts'
import { EMPTY_FILTERS, filterTitles } from './filters.ts'
import { istOhneBelegteSynchro } from './titel-sortierung.ts'
import { titelQuelle } from './titel-quelle.ts'

/**
 * **Die Liste der Datenbank in der Vorgabe** — dieselben Schritte wie die App (Kachel-Titel mit dem Kern verschmolzen, Ecchi aus, Cartoons dahinter,
 * Filter leer, Relevanz-Gruppen), einmal im Bau gerechnet für die Kopfdatei (`pipeline/bau/13-14-datenbank-kacheln.ts`) und im Test gegen die App-Schritte
 * gehalten (`pipeline/check-datenbank-kopf.ts`). Gibt die Liste in der Reihenfolge der Seite zurück, dazu die Zahlen der ganzen Liste.
 */
export function vorgabeListe(kacheln: Title[], cartoons: Title[], kern: Title[], releasesRoh: Release[], heute: string): { liste: Title[]; gesamt: KopfZahlen } {
  const releases = fuerBesucher(releasesRoh)
  const releasesByTitle = new Map<number, Release[]>()
  for (const r of releases) releasesByTitle.set(r.titleId, [...(releasesByTitle.get(r.titleId) ?? []), r])
  const kernNach = new Map(kern.map((t) => [t.id, t]))
  /* Wie `loadDatenbankStart`: Der Kern geht vor, Ecchi bleibt ausgeblendet (die Vorgabe der Besucher). */
  const start = ohneEcchi(kacheln.map((t) => ({ ...t, ...(kernNach.get(t.id) ?? {}) })), false)
  const quelle = titelQuelle([], start, undefined, false, cartoons)
  const gefiltert = filterTitles(quelle, { releasesByTitle } as unknown as Dataset, EMPTY_FILTERS, heute, new Set())
  const { liste, zahlen } = ordneListe(gefiltert.map((t) => ({ main: t, members: [t] })), 'relevanz', '', releasesByTitle, heute)
  return {
    liste: liste.map((e) => e.main),
    gesamt: { ergebnisse: liste.length, mitSynchro: liste.filter((e) => e.members.some((m) => !istOhneBelegteSynchro(m))).length, zahlen: zahlen as Partial<Record<KopfArt, number>> },
  }
}
