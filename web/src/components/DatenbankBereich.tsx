import '../lib/i18n-spaet-datenbank.ts' // Texte dieser Ansicht
import { useEffect, useMemo } from 'react'
import type { Title } from '@shared/types.ts'
import type { KopfZahlen } from '@shared/datenbank-kopf.ts'
import { zaehleHerkunft } from '../lib/herkunft.ts'
import { HerkunftZaehlungContext } from '../lib/herkunft-zaehlung.ts'
import type { Dataset } from '../lib/data.ts'
import type { FilterState } from '../lib/filters.ts'
import type { Fundstelle } from '../lib/search.ts'
import type { AppRoute } from '../lib/router.ts'
import { useLang } from '../lib/i18n.tsx'
import { useMobil } from '../lib/use-mobil.ts'
import { SuchfundstellenContext } from '../lib/such-kontext.ts'
import { SucheLeerenContext } from '../lib/suche-leeren-kontext.ts'
import { DatabaseView } from './DatabaseView.tsx'
import { FilterBarDock } from './FilterBar.tsx'
import type { HinweisLoesen } from './SuchHinweis.tsx'
import { SprecherLeiste } from './SprecherLeiste.tsx'
import { Ladeanzeige } from './ui.tsx'
import { Ladeplatz } from './Ladeplatz.tsx'
import { dbFilterVorab } from './filter/DbFilterLazy.tsx'

export { dbFilterVorab }

export interface DatenbankBereichProps {
  data: Dataset
  route: AppRoute
  navigate: (next: Partial<AppRoute>) => void
  setFilters: (filters: FilterState) => void
  /** Die vollständige Titelliste ist da (sonst Ladeanzeige). */
  geladen: boolean
  titles: { liste: Title[]; fundstellen: Map<string, Fundstelle[]> }
  /** Alle Titel der Ansicht vor dem Filter — daraus die Zahlen an der Herkunft. */
  quelle: Title[]
  grouped: boolean
  onGroupedChange: (next: boolean) => void
  ohneSynchro: boolean
  onOhneSynchroChange: (next: boolean) => void
  laedt: boolean
  /** Die Liste steht erst aus der Kopfdatei: die Zahlen der ganzen Liste; Herkunftszahlen und Zähler am Filter fehlen, bis alle Titel da sind. */
  teil?: KopfZahlen
  favorites: Set<number>
  hidden: Set<number>
  onToggleFavorite: (id: number) => void
  onToggleHidden: (id: number) => void
}

/**
 * Der Knopf des Suchhinweises: Filter und Schalter „ohne Synchro“ in einem Adresswechsel (zwei getrennte Aufrufe schrieben je die ganze
 * Adresse aus ihrem alten Stand). Ohne Filteränderung genügt der Schalter allein.
 */
export function loeseHinweis(p: DatenbankBereichProps): HinweisLoesen {
  return (filters, schalterAn) => {
    if (!filters) return p.onOhneSynchroChange(true)
    p.navigate({ filters: { ...filters, search: p.route.filters.search }, ...(schalterAn ? { ohne: true as const } : {}) })
  }
}

/** Die Datenbank: Filterfeld und Titelraster. */
export function DatenbankBereich(p: DatenbankBereichProps) {
  const { t } = useLang()
  const { data, route } = p
  const mobil = useMobil()
  /* Mit der Kopfdatei allein wären die Zahlen falsch (60 statt rund 3.500 Titel): ohne Zählung zeigt das Filterfenster keine. */
  const teilweise = p.teil !== undefined
  /* Die Filter liegen bereit, sobald die ganze Liste steht; wer vorher tippt, lädt sie damit. */
  useEffect(() => {
    if (!teilweise) void dbFilterVorab()
  }, [teilweise])
  const herkunftZaehlung = useMemo(() => (teilweise ? undefined : zaehleHerkunft(p.quelle)), [p.quelle, teilweise])
  const kern = useMemo(() => (teilweise ? undefined : { titel: p.quelle, releasesByTitle: data.releasesByTitle, nurUntertitelByTitle: data.nurUntertitelByTitle, gruppiert: p.grouped, sort: route.sort ?? 'relevanz', suche: route.filters.search }), [teilweise, p.quelle, data.releasesByTitle, data.nurUntertitelByTitle, p.grouped, route.sort, route.filters.search])
  const ansicht = (
    <>
      {p.geladen ? (
        <SuchfundstellenContext.Provider value={p.titles.fundstellen}>
          <DatabaseView
            data={data}
            titles={p.titles.liste}
            grouped={p.grouped}
            onGroupedChange={p.onGroupedChange}
            ohneSynchro={p.ohneSynchro}
            onOhneSynchroChange={p.onOhneSynchroChange}
            ohneSynchroLaedt={p.laedt}
            teil={p.teil}
            favorites={p.favorites}
            hidden={p.hidden}
            onToggleFavorite={p.onToggleFavorite}
            onToggleHidden={p.onToggleHidden}
            onOpenTitle={(id) => p.navigate({ title: id, disc: undefined })}
            suche={route.filters.search}
            gewaehlt={route.sort}
            onSortChange={(sort) => p.navigate({ sort })}
            filters={route.filters}
            onFiltersChange={p.setFilters}
            onHinweisLoesen={loeseHinweis(p)}
            kern={kern}
          />
        </SuchfundstellenContext.Provider>
      ) : (
        <>
          <Ladeanzeige label={t('app.loadingTitles', { count: data.meta.titleCount.toLocaleString('de-DE') })} />
          <Ladeplatz ohneHinweis />
        </>
      )}
    </>
  )
  return (
    <HerkunftZaehlungContext.Provider value={herkunftZaehlung}>
      <SucheLeerenContext.Provider value={() => p.navigate({ filters: { ...route.filters, search: '' } })}>
        {/* Eine Überschrift, die keiner sieht und viele brauchen: der Sprungpunkt für Vorlesende (20.08.2026). */}
        <h1 className="sr-only">{`Anime-Kalender DE — ${t('view.datenbank')}`}</h1>
        {/* Am Rechner dockt das Filterfeld unten an; am Handy steht die Werkzeugleiste oben (`DbKopfbereich`). */}
        {mobil ? (
          <SprecherLeiste data={data} filters={route.filters}>{ansicht}</SprecherLeiste>
        ) : (
          <>
            <SprecherLeiste data={data} filters={route.filters}><FilterBarDock meta={data.meta} filters={route.filters} onChange={p.setFilters} showConfidence favoriteCount={p.favorites.size} kern={kern} /></SprecherLeiste>
            {ansicht}
          </>
        )}
      </SucheLeerenContext.Provider>
    </HerkunftZaehlungContext.Provider>
  )
}
