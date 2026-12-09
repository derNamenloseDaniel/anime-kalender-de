/**
 * **Preisaktionen aus der Handdatei** (`data/aktionen.yaml`, Art `aktion`): laden und prüfen, für die Seite filtern, als News-Meldung.
 * Ein kaputter Eintrag bricht den Bau ab, statt still eine halbe Aktion zu zeigen. Fehlt die Datei (Wegwerf-Wurzel eines Tests), gibt es keine Aktion.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { NewsMeldung, Title } from '../../shared/types.ts'
import { hostVon } from '../../shared/quelle.ts'
import { AKTION_UNGEPRUEFT, aktionFehler, aktionLaeuft, berlinMs, type Preisaktion } from '../../shared/preisaktion.ts'

export const AKTIONEN_DATEI = 'data/aktionen.yaml'

export function aktionenLaden(wurzel: string): Preisaktion[] {
  const pfad = resolve(wurzel, AKTIONEN_DATEI)
  if (!existsSync(pfad)) return []
  const roh = yaml.load(readFileSync(pfad, 'utf8')) as { eintraege?: Record<string, unknown>[] } | null
  const ids = new Set<string>()
  return (roh?.eintraege ?? []).map((e, i) => {
    const fehler = aktionFehler(e, ids)
    if (fehler.length) throw new Error(`${AKTIONEN_DATEI}, Eintrag ${i + 1} (${String(e?.id)}): ${fehler.join('; ')}`)
    ids.add(e.id as string)
    return e as unknown as Preisaktion
  })
}

/** Was die Seite braucht: laufende und künftige Aktionen zum Zeitpunkt des Baus; Abgelaufenes bleibt nur in der Handdatei. */
export function aktionenFuerSeite(liste: readonly Preisaktion[], jetzt: number): Preisaktion[] {
  return liste.filter((a) => aktionLaeuft({ ende: a.ende }, jetzt) || (a.beginn !== undefined && berlinMs(a.beginn) > jetzt))
}

/** Je Aktion und Titel eine News-Meldung am Tag des Artikels; ein Titel, der in `titles` fehlt, ergibt keine (wie `offizielleMeldungen`). */
export function aktionMeldungen(
  titles: Iterable<Title>,
  liste: readonly Preisaktion[],
): (NewsMeldung & { schluessel: string; fallback: string; titel: Title })[] {
  const nachId = new Map([...titles].map((t) => [t.id, t]))
  return liste.flatMap((a) =>
    a.titleIds.flatMap((id) => {
      const t = nachId.get(id)
      if (!t) return []
      return [
        {
          schluessel: `aktion:${a.id}:${id}`,
          fallback: a.gemeldetAm,
          art: 'aktion' as const,
          titel: t,
          anbieter: a.anbieter,
          bisZeit: a.ende,
          ausgabe: a.produkte.map((p) => p.name).join(', '),
          quelle: a.quelle,
          ...(a.unsicher ? { hinweis: AKTION_UNGEPRUEFT } : {}),
          belege: [{ url: a.quelle, name: hostVon(a.quelle), veroeffentlichtAm: a.gemeldetAm }],
        },
      ]
    }),
  )
}
