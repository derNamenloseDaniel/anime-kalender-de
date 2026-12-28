import type { ReactNode } from 'react'
import type { Release, Title } from '@shared/types.ts'
import { todayIso } from '@shared/time.ts'
import { zaehleFilterGen, type FilterZaehlung } from '../../lib/filter-zaehlung.ts'
import { FilterZaehlungContext } from '../../lib/filter-zaehlung-kontext.ts'
import { useZeitscheibe } from '../../lib/use-zeitscheibe.ts'

export interface ZaehlKern {
  titel: Title[]
  releasesByTitle: Map<number, Release[]>
  /** Termine mit Untertiteln allein (`Dataset`): Ihr Anbieter zählt nicht. */
  nurUntertitelByTitle: Map<number, Release[]>
  /** Staffeln sind zusammengefasst: die Zahl nennt dann Karten, nicht Titel. */
  gruppiert: boolean
  /** Die gewählte Sortierung: nur „Relevanz" listet laufende Staffeln einer Reihe einzeln (`ordneListe`). */
  sort: string
  /** Mit Suchtext fasst die Liste keine Staffeln zusammen (`istGruppiert`). */
  suche: string
}

/**
 * Stellt dem Filterfenster die Zahlen an den Chips bereit. Das Fenster hängt erst beim Öffnen ein, so rechnet auch die Zählung erst dann —
 * in Zeitscheiben, damit das Öffnen den Hauptfaden nicht blockiert, und ohne Kosten für Besucher, die nie filtern.
 */
export function FilterZaehlungsrahmen({ kern, children }: { kern?: ZaehlKern; children: ReactNode }) {
  const { wert } = useZeitscheibe<FilterZaehlung | null>(
    () => (kern ? zaehleFilterGen(kern.titel, kern.releasesByTitle, todayIso(), kern.gruppiert, kern.sort, kern.suche, kern.nurUntertitelByTitle) : nichts()),
    [kern?.titel, kern?.releasesByTitle, kern?.nurUntertitelByTitle, kern?.gruppiert, kern?.sort, kern?.suche],
    null,
  )
  return <FilterZaehlungContext.Provider value={wert ?? undefined}>{children}</FilterZaehlungContext.Provider>
}

function* nichts(): Generator<void, null> {
  return null
}
