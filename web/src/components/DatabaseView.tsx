import { useMemo } from 'react'

import type { Title } from '@shared/types.ts'
import { DB_SEITE, type KopfZahlen } from '@shared/datenbank-kopf.ts'
import { todayIso } from '@shared/time.ts'
import type { Dataset } from '../lib/data.ts'
import { DbKopfbereich } from './filter/DbWerkzeug.tsx'
import type { ZaehlKern } from './filter/FilterZaehlungsrahmen.tsx'
import { zaehleMitSynchro } from './db-kopfzeile.tsx'
import { DbLeer, DbRaster, MehrKnopf } from './db-bedienung.tsx'
import { EcchiHinweis, useVersteckteEcchi } from './EcchiHinweis.tsx'
import type { FilterState } from '../lib/filters.ts'
import { groupByFranchise, type TitleGroup } from '../lib/db-gruppen.ts'
import { ordneListe } from '../lib/db-liste.ts'
import { useHinweisInhalt, type HinweisLoesen } from './SuchHinweis.tsx'
import { useSuchhinweis } from '../lib/use-suchhinweis.ts'
import { useShare } from '../lib/share.ts'
import { useStabil } from '../lib/use-stabil.ts'
import { useNachschub } from '../lib/nachschub.ts'
import { usePlatzhalter } from '../lib/karten-platz.ts'
import { dbListe, useGemerkteZahl } from '../lib/reiter-stelle.ts'
import type { DbSort } from '../lib/router.ts'

/* Genau so viele Karten trägt die Kopfdatei (`shared/datenbank-kopf.ts`): Die erste Seite aus ihr ist so voll wie die aus der ganzen Liste. */
const PAGE_SIZE = DB_SEITE

export interface DatabaseViewProps {
  data: Dataset
  titles: Title[]
  grouped: boolean
  onGroupedChange: (next: boolean) => void
  /** Titel ohne belegte deutsche Synchro mitzeigen. */
  ohneSynchro: boolean
  onOhneSynchroChange: (next: boolean) => void
  /** Die Zusatzdatei ist unterwegs — der Schalter steht, die Titel noch nicht. */
  ohneSynchroLaedt: boolean
  /** Die Liste ist erst die erste Seite aus der Kopfdatei: Zahlen der ganzen Liste für Kopfzeile und Gruppenköpfe (kein Sprung, wenn der Rest kommt). */
  teil?: KopfZahlen
  favorites: Set<number>
  hidden: Set<number>
  onToggleFavorite: (id: number) => void
  onToggleHidden: (id: number) => void
  onOpenTitle: (id: number) => void
  /** Ist eine Suche aktiv, kommen die Titel nach Treffergüte sortiert (lib/search.ts). */
  suche: string
  /** Sortierung aus der Adresse (`?sort=`); ohne Wahl gilt die Vorgabe unten. */
  gewaehlt?: DbSort
  onSortChange: (next: DbSort) => void
  /** Die Filter für die Werkzeugleiste am Handy. */
  filters: FilterState
  onFiltersChange: (next: FilterState) => void
  /** Der Knopf des Hinweises auf Treffer ohne Synchro: Filter und Schalter in einem Adresswechsel. */
  onHinweisLoesen: HinweisLoesen
  /** Der Kernbestand vor dem Filter — Grundlage der Zahlen an den Chips. */
  kern?: ZaehlKern
}

export function DatabaseView({
  data,
  titles,
  grouped,
  onGroupedChange,
  ohneSynchro,
  onOhneSynchroChange,
  ohneSynchroLaedt,
  teil,
  favorites,
  hidden,
  onToggleFavorite,
  onToggleHidden,
  onOpenTitle,
  suche,
  gewaehlt,
  onSortChange,
  filters,
  onFiltersChange,
  onHinweisLoesen,
  kern,
}: DatabaseViewProps) {
  const { share, copiedSlug } = useShare()
  const rueckrufe = useStabil({ onToggleFavorite, onToggleHidden, onOpenTitle })
  const today = todayIso()
  /* Je Liste gemerkt: Nach einem Abstecher in einen anderen Reiter reicht die Liste sonst nicht bis zur alten Stelle (`reiter-stelle.ts`). */
  const kennung = dbListe(filters, gewaehlt, grouped, ohneSynchro)
  const [visible, zeigeMehr] = useGemerkteZahl(kennung, PAGE_SIZE)
  const gezeigt = useNachschub(kennung, visible)
  const platz = usePlatzhalter(kennung)
  /* Vorgabe ist „Relevanz": mit Suche die Treffergüte, ohne Suche die Gruppen „Läuft jetzt" / „Demnächst" / „Schon erschienen". */
  const sort = gewaehlt ?? 'relevanz'

  const { liste, zahlen } = useMemo(() => {
    const base: TitleGroup[] = grouped ? groupByFranchise(titles) : titles.map((tt) => ({ main: tt, members: [tt] }))
    return ordneListe(base, sort, suche, data.releasesByTitle, today)
  }, [titles, grouped, sort, suche, data.releasesByTitle, today])
  const mitSynchro = useMemo(() => teil?.mitSynchro ?? zaehleMitSynchro(liste), [liste, teil])
  const hinweis = useSuchhinweis({ data, suche, filters, ohneSynchro, gruppiert: grouped, ergebnisse: liste.length, sichtbar: titles, favorites })
  const versteckt = useVersteckteEcchi({ data, filters, favorites, ohneSynchro, titles })
  const leer = liste.length === 0 && !ohneSynchroLaedt
  const hinweisDa = useHinweisInhalt({ hinweis, filters, ohneSynchro }) !== null

  return (
    <div className="flex flex-col gap-4">
      <DbKopfbereich
        meta={data.meta} filters={filters} onFiltersChange={onFiltersChange} favoriteCount={favorites.size}
        ergebnisse={teil?.ergebnisse ?? liste.length} mitSynchro={mitSynchro} suche={suche}
        sort={sort} onSortChange={onSortChange}
        ohneSynchro={ohneSynchro} onOhneSynchroChange={onOhneSynchroChange} laedt={ohneSynchroLaedt}
        grouped={grouped} onGroupedChange={onGroupedChange}
        hinweis={hinweis} onHinweisLoesen={onHinweisLoesen} kern={kern}
      />

      {!leer && <EcchiHinweis anzahl={versteckt} />}

      <DbRaster
        liste={liste.slice(0, gezeigt)}
        zahlen={teil?.zahlen ?? zahlen}
        platz={platz}
        ausKopf={teil !== undefined}
        data={data}
        ausgeschlossen={filters.excluded}
        today={today}
        grouped={grouped}
        favorites={favorites}
        hidden={hidden}
        {...rueckrufe}
        share={share}
        copiedSlug={copiedSlug}
      />

      {/* Der Rest der Liste ist unterwegs: Platz unter der ersten Seite, damit Mehr-Knopf und Fuß nicht in den Sichtbereich rutschen. */}
      {teil && <div className="min-h-[40vh]" aria-busy="true" />}

      {leer && <DbLeer versteckt={versteckt} ohneSynchro={ohneSynchro || hinweisDa} onOhneSynchro={() => onOhneSynchroChange(true)} />}
      {visible < liste.length && <MehrKnopf schritt={PAGE_SIZE * 2} rest={liste.length - visible} onClick={() => zeigeMehr(PAGE_SIZE * 2)} />}
    </div>
  )
}
