import {
  type PlatformId,
  PLATFORMS,
  RELEASE_TYPES,
  type ReleaseType,
  type DataMeta,
  type Fsk,
  type ReleaseStatus,
} from '@shared/types.ts'
import { Chip, Tooltip } from './ui.tsx'
import { TIPPFLAECHE_HOCH } from './detail/tippziel.ts'
import { SchnellChips } from './schnellfilter.tsx'
import { FilterSuche } from './filter/filter-suchfeld.tsx'
import { FilterSuchHinweis } from './filter/such-hinweis.tsx'
import { FilmSerieChips } from './filter/film-serie-gruppe.tsx'
import { WertungInhalt, wertungTexte } from './filter/wertung-gruppe.tsx'
import { filterMode, modusVon, TERMIN_STATUS, type ModusFeld, type FilterState, type ListKey } from '../lib/filters.ts'
import { anbieterDerDatenbank, bezugsquellenOhneAnbieter, nachZahlGeordnet } from '../lib/filter-liste.ts'
import { JAHRZEHNTE, jahrText } from '../lib/jahr-text.ts'
import { zyklusFilter } from '../lib/filter-zyklus.ts'
import { useGenreSicht } from './filter/genre-sicht.tsx'
import { bereichsSuche, titelWoerter, type BereichsSuche } from '../lib/filter-suche.ts'
import type { Translate } from '../lib/i18n.tsx'
import type { Dispatch, SetStateAction, ReactNode } from 'react'
import { useLang } from '../lib/i18n.tsx'
import { useContext, useState } from 'react'
import { SprecherFilter } from './SprecherFilter.tsx'
import { TitelNamenContext } from '../lib/sprecher.ts'
import { HerkunftZaehlungContext } from '../lib/herkunft-zaehlung.ts'
import { FilterZaehlungContext } from '../lib/filter-zaehlung-kontext.ts'
import { herkunftListe, herkunftName, HerkunftChip, InfoZeichen } from './filter/herkunft-gruppe.tsx'
import { STATUS_LABEL_KEY } from './filter/status-etiketten.ts'

export const FSK_OPTIONS: Fsk[] = [0, 6, 12, 16, 18]

export const STATUS_OPTIONS: ReleaseStatus[] = ['airing', 'tba', 'abgeschlossen', 'erschienen', 'unbekannt']

export const KEYWORD_PREVIEW = 24

/**
 * **Der UND/ODER-Schalter einer Kategorie.**
 *
 * Er erscheint erst ab der zweiten gewählten Pill: Bei einer einzigen bewirkt er
 * nichts, und ein Schalter ohne Wirkung ist Rauschen.
 */
function ModusSchalter({ wert, setzen }: { wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }) {
  const knopf = (w: 'und' | 'oder', text: string, titel: string) => (
    <Tooltip text={titel} eigenerFokus>
      <button
        type="button"
        onClick={() => setzen(w)}
        aria-pressed={wert === w}
        className={
          'rounded px-1.5 py-px text-[11px] uppercase tracking-wider transition ' +
          (wert === w ? 'bg-ak-gewaehlt font-bold text-ak-auf-gewaehlt' : 'font-semibold text-ak-leise hover:text-ak-text')
        }
      >
        {text}
      </button>
    </Tooltip>
  )
  return (
    <span className="ml-1 inline-flex items-center gap-px rounded bg-ak-flaeche-2 p-px">
      {knopf('oder', 'egal', 'Mindestens eines der gewählten')}
      {knopf('und', 'alle', 'Alle gewählten zusammen')}
    </span>
  )
}

/**
 * **Die Überschrift mit hervorgehobener Fundstelle** (01.10.2026).
 *
 * Trifft die Filtersuche ein Wort des Titels, bleibt der ganze Bereich stehen — dann soll man
 * auch sehen, **warum**. Markiert wird nur das ganze Wort: „FSK" leuchtet bei „fsk", nicht bei
 * „fs" (das öffnet den Bereich ohnehin nicht).
 */
function BereichsLabel({ label, suche }: { label: string; suche?: BereichsSuche }) {
  if (!suche) return <>{label}</>
  const treffer = new Set(titelWoerter(suche.query))
  const istTreffer = (wort: string) =>
    titelWoerter(wort).some((w) => treffer.has(w))
  return (
    <>
      {label.split(/([^\p{L}\p{N}]+)/u).map((teil, i) =>
        istTreffer(teil) ? (
          <mark key={i} className="rounded bg-ak-akzent/30 px-0.5 text-ak-text">
            {teil}
          </mark>
        ) : (
          teil
        ),
      )}
    </>
  )
}

export function Group({
  label,
  children,
  modus,
  inline,
  suche,
  klasse,
  info,
}: {
  label: string
  /** Erklärung als ⓘ neben der Überschrift. */
  info?: string
  /** Zusätzliche Klassen, z. B. Platz im Raster des Filterkastens. */
  klasse?: string
  children: ReactNode
  modus?: { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  /** Label und Chips in **einer** Zeile — für kurze Gruppen wie „Schnell". */
  inline?: boolean
  /** Die laufende Filtersuche — hebt Treffer in der Überschrift hervor. */
  suche?: BereichsSuche
}) {
  return (
    <div className={[inline ? 'flex flex-wrap items-center gap-2' : 'flex flex-col gap-1.5', klasse].filter(Boolean).join(' ')}>
      <span className="flex items-center text-[11px] font-semibold uppercase tracking-[0.14em] text-ak-leise">
        <BereichsLabel label={label} suche={suche} />
        {info ? <InfoZeichen text={info} /> : null}
        {modus && modus.anzahl > 1 ? <ModusSchalter wert={modus.wert} setzen={modus.setzen} /> : null}
      </span>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  )
}

/**
 * **Eine Gruppe, die die Filtersuche kennt** — sie verschwindet samt Überschrift, wenn weder ein
 * Pillentext noch ein Titelwort passt. `texte` sind nur die Pillenbeschriftungen zum Prüfen;
 * angezeigt werden die Kinder, die der Aufrufer schon gefiltert hat.
 */
function Bereich({
  label,
  suche,
  texte,
  modus,
  inline,
  klasse,
  info,
  children,
}: {
  label: string
  info?: string
  suche?: BereichsSuche
  texte: (string | undefined)[]
  modus?: { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  inline?: boolean
  klasse?: string
  children: ReactNode
}) {
  if (suche && !suche.bereich(label, texte)) return null
  return (
    <Group label={label} modus={modus} inline={inline} suche={suche} klasse={klasse} info={info}>
      {children}
    </Group>
  )
}

/** Bleibt diese Pille unter der laufenden Suche stehen? */
function zeigePille(suche: BereichsSuche | undefined, label: string, text: string): boolean {
  return !suche || suche.zeige(label, text)
}

/**
 * **„Meine Anbieter" — die eigenen Abos als ein Klick** (18.09.2026).
 *
 * Wer Netflix und Crunchyroll hat, wählt beide bei jedem Besuch neu aus.
 * Gespeichert wird im Browser, nicht in der Adresse — eine Vorliebe ist keine
 * Ansicht.
 */
const MEINE_ANBIETER = 'meineAnbieter'

function meineAnbieterLesen(verfuegbar: PlatformId[]): PlatformId[] {
  try {
    const roh = JSON.parse(localStorage.getItem(MEINE_ANBIETER) ?? '[]') as unknown
    return Array.isArray(roh) ? verfuegbar.filter((p) => roh.includes(p)) : []
  } catch {
    return []
  }
}

export function MeineAnbieter({
  aktuell,
  verfuegbar,
  setzen,
}: {
  aktuell: PlatformId[]
  verfuegbar: PlatformId[]
  setzen: (platforms: PlatformId[]) => void
}) {
  const { t } = useLang()
  const [gemerkt, setGemerkt] = useState(() => meineAnbieterLesen(verfuegbar))
  const gleich = gemerkt.length === aktuell.length && gemerkt.every((p) => aktuell.includes(p))
  const merken = () => {
    try {
      localStorage.setItem(MEINE_ANBIETER, JSON.stringify(aktuell))
    } catch {
      /* Gesperrter Speicher: dann gilt die Auswahl nur für diesen Besuch. */
    }
    setGemerkt([...aktuell])
  }
  const knopf =
    'cursor-pointer rounded-full border border-dashed border-ak-rand px-2.5 py-0.5 text-xs text-ak-leise transition hover:bg-ak-flaeche-2'
  if (gemerkt.length && !gleich)
    return (
      <Tooltip text={gemerkt.map((p) => PLATFORMS[p].name).join(', ')} seite="unten">
        <button type="button" className={knopf} onClick={() => setzen(gemerkt)}>
          ★ {t('filter.meineAnbieter')}
        </button>
      </Tooltip>
    )
  if (aktuell.length && !gleich)
    return (
      <button type="button" className={knopf} onClick={merken}>
        ☆ {t('filter.meineAnbieterMerken')}
      </button>
    )
  return null
}

/**
 * **Die Schnell-Schalter** — ein Chip je Filter, Logik in `lib/schnellfilter.ts`, Darstellung in `schnellfilter.tsx`.
 * Sie sind Kurzformen echter Filter: Disc, TV und Cartoon zeigen denselben Stand wie ihre Pillen in den Gruppen darunter,
 * und ein Klick an einer Stelle wirkt an der anderen. Jeder Tipp schaltet reihum nichts → ausgewählt → ausgeschlossen → nichts.
 */
function SchnellSchalter({
  t,
  filters,
  set,
  favoriteCount,
  showConfidence,
  tvAn,
  setTvAn,
  suche,
}: {
  t: Translate
  filters: FilterState
  set: (patch: Partial<FilterState>) => void
  favoriteCount?: number
  showConfidence: boolean
  tvAn?: boolean
  setTvAn?: (an: boolean) => void
  suche?: BereichsSuche
}) {
  const zaehlung = useContext(FilterZaehlungContext)
  const label = t('filter.schnell')
  const schluessel = ['favoriten', 'cartoon', 'kostenlos', 'tv', 'disc', 'bestaetigt', 'verfuegbar', 'zweitanbieter']
  const texte = schluessel.map((k) => t(`filter.schnell.${k}` as never))
  /* Das Band gehört zum Bereich: ohne Treffer verschwindet es mit der Überschrift, sonst bliebe ein leerer farbiger Streifen. */
  if (suche && !suche.bereich(label, texte)) return null
  /* Einfarbig wie das übrige Fenster, nur durch eine Linie getrennt (E9, 23.11.2026); Chips bleiben grün/rot. */
  return (
    <div className="border-b border-ak-linie px-3 py-3">
      <Bereich label={label} suche={suche} texte={texte} klasse="[&>div]:gap-y-0">
        <SchnellChips t={t} filters={filters} onChange={(next) => set(next)} favoriteCount={favoriteCount} showConfidence={showConfidence} tvAn={tvAn} setTvAn={setTvAn} zeige={(text) => zeigePille(suche, label, text)} zaehlung={zaehlung?.schnell} />
      </Bereich>
    </div>
  )
}

interface FilterDetailsProps {
  t: Translate
  modusVon2: (feld: ModusFeld, anzahl: number) => { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  filters: FilterState
  meta: DataMeta
  set: (patch: Partial<FilterState>) => void
  chipState: <K extends ListKey>(key: K, value: FilterState[K][number]) => { active: boolean; excluded: boolean }
  pick: <K extends ListKey>(key: K, value: FilterState[K][number]) => void
  /** Die Datenbank: zeigt, was nur am Titel entschieden wird (Streambar, Belegstärke, Bezugsquelle). Im Kalender wirkt davon nichts. */
  showConfidence: boolean
  showAllProviders: boolean
  setShowAllProviders: Dispatch<SetStateAction<boolean>>
  tRelease: (type: ReleaseType, variant?: 'name' | 'short' | 'hint') => string
  visibleGenres: string[]
  tGenre: (name: string) => string
  shownKeywords: string[]
  tKeyword: (name: string) => string
  hiddenKeywordCount: number
  setAllKeywords: Dispatch<SetStateAction<boolean>>
  allKeywords: boolean
  matchingKeywords: string[]
  /** Zahl der gemerkten Titel — steht am Favoriten-Chip. */
  favoriteCount?: number
  /** Im Kalender: Schalter fürs Fernsehen und die Zahlen des Zeitraums. */
  tvAn?: boolean
  setTvAn?: (an: boolean) => void
  /** Das Suchfeld oben — durchsucht alle Pillen (01.10.2026). */
  filterQuery: string
  setFilterQuery: Dispatch<SetStateAction<string>>
  platformZaehlung?: Map<PlatformId, number>
  genreListe?: string[]
  genreZaehlung?: Map<string, number>
  /** Nur der Kalender: der Streifen der aktiven Filter zwischen Schnell und Gruppen, im Scrollbereich unter dem Suchfeld. */
  zwischen?: ReactNode
}

/** Die Plattform-Gruppe: „Meine Anbieter“ und ein Chip je Plattform, mit der Zahl des Zeitraums. */
function PlattformGruppe({ label, suche, plattformen, filters, verfuegbar, set, modus, chipState, pick, platformZaehlung }: {
  label: string
  suche?: BereichsSuche
  plattformen: PlatformId[]
  filters: FilterState
  /** Alle Anbieter, die der Filter hier kennt (für „Meine Anbieter“). */
  verfuegbar: PlatformId[]
  set: (patch: Partial<FilterState>) => void
  modus?: { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  chipState: FilterDetailsProps['chipState']
  pick: FilterDetailsProps['pick']
  platformZaehlung?: Map<PlatformId, number>
}) {
  const mitZahl = (n: number | undefined) => (n ? <span className="opacity-70">{n}</span> : null)
  const zaehlung = useContext(FilterZaehlungContext)
  const sichtbarPlattformen = plattformen.filter((p) => zeigePille(suche, label, PLATFORMS[p].name))
  return (
    <Bereich
      label={label} klasse="sm:col-span-2"
      suche={suche}
      texte={plattformen.map((p) => PLATFORMS[p].name)}
      modus={modus}
    >
      <MeineAnbieter
        aktuell={filters.platforms}
        verfuegbar={verfuegbar}
        setzen={(platforms) => set({ platforms })}
      />
      {sichtbarPlattformen.map((p) => (
        <Chip
          key={p}
          zahl={zaehlung?.platforms.get(p) ?? (zaehlung ? 0 : undefined)}
          color={PLATFORMS[p].color}
          {...chipState('platforms', p)}
          onClick={() => pick('platforms', p)}
        >
          {PLATFORMS[p].name} {mitZahl(platformZaehlung?.get(p))}
        </Chip>
      ))}
    </Bereich>
  )
}

/**
 * **Was gerade greift, steht als entfernbarer Streifen darüber** — siehe
 * `kalender/AktiveFilter.tsx` (Kalender) bzw. `FilterBar.tsx` (Datenbank).
 */
export function FilterDetails(p: FilterDetailsProps) {
  const [mehr, setMehr] = useState(false)
  const suche = bereichsSuche(p.filterQuery)
  const zaehlung = useContext(FilterZaehlungContext)
  const verfuegbar = p.setTvAn ? p.meta.platforms : anbieterDerDatenbank(p.meta.platforms, [...p.filters.platforms, ...p.filters.excluded.platforms], zaehlung?.platforms)
  const plattformen: PlatformId[] = (p.platformZaehlung ? nachZahlGeordnet(verfuegbar, p.platformZaehlung) : verfuegbar).filter((x) => x !== 'disc' && !(p.setTvAn && x === 'tv'))
  const genreSicht = useGenreSicht(p.genreListe, p.visibleGenres, p.filters, !!suche, p.t)
  const genre = (
    <GenreGruppe t={p.t} suche={suche} genreSicht={genreSicht} tGenre={p.tGenre} modus={p.modusVon2('genres', p.filters.genres.length)} chipState={p.chipState} pick={p.pick} zaehlung={p.genreZaehlung} />
  )
  return (
    <>
      <div data-filter-scroll tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <FilterSuche t={p.t} filterQuery={p.filterQuery} setFilterQuery={p.setFilterQuery} />
      <SchnellSchalter
        t={p.t}
        filters={p.filters}
        set={p.set}
        favoriteCount={p.favoriteCount}
        showConfidence={p.showConfidence}
        tvAn={p.tvAn}
        setTvAn={p.setTvAn}
        suche={suche}
      />
      {p.zwischen}
      {/* Ein Rahmen: das Fenster. Die Gruppen trennen Überschriften; weitere (etwa „Herkunft") reihen sich im Raster ein. */}
      <div className="px-3 py-2.5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <PlattformGruppe
            label={p.t('filter.platform')}
            suche={suche}
            plattformen={plattformen}
            filters={p.filters}
            verfuegbar={verfuegbar}
            set={p.set}
            modus={p.setTvAn ? undefined /* Ein Termin hat genau einen Anbieter und eine Art: „alle" fände nie etwas. */ : p.modusVon2('platforms', p.filters.platforms.length)}
            chipState={p.chipState}
            pick={p.pick}
            platformZaehlung={p.platformZaehlung}
          />
          <Grundgruppen t={p.t} meta={p.meta} filters={p.filters} modusVon2={p.modusVon2} chipState={p.chipState} pick={p.pick} suche={suche} set={p.set} tRelease={p.tRelease} kalender={Boolean(p.setTvAn)} />
        </div>

        {!suche && <MehrKnopf t={p.t} mehr={mehr} setMehr={setMehr} />}
        {/* **Auch die Filter hinter „mehr Filter" werden durchsucht**:
            Während gesucht wird, klappt die Fläche auf, damit ein Treffer nicht verborgen bleibt. */}
        {(mehr || suche) && (
          <FilterMehr
            t={p.t}
            meta={p.meta}
            filters={p.filters}
            showConfidence={p.showConfidence}
            kalender={Boolean(p.setTvAn)}
            modusVon2={p.modusVon2}
            chipState={p.chipState}
            pick={p.pick}
            set={p.set}
            tRelease={p.tRelease}
            tKeyword={p.tKeyword}
            showAllProviders={p.showAllProviders}
            setShowAllProviders={p.setShowAllProviders}
            shownKeywords={p.shownKeywords}
            hiddenKeywordCount={p.hiddenKeywordCount}
            setAllKeywords={p.setAllKeywords}
            allKeywords={p.allKeywords}
            matchingKeywords={p.matchingKeywords}
            suche={suche}
            genre={genre}
          />
        )}
      </div>
      </div>
    </>
  )
}

/** Genre steht hinter „mehr Filter“, über die ganze Breite (Daniel, 16.11.2026). */
function GenreGruppe({ t, suche, genreSicht, tGenre, modus, chipState, pick, zaehlung }: {
  t: Translate
  suche?: BereichsSuche
  genreSicht: ReturnType<typeof useGenreSicht>
  tGenre: (name: string) => string
  modus: { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  chipState: <K extends ListKey>(key: K, value: FilterState[K][number]) => { active: boolean; excluded: boolean }
  pick: <K extends ListKey>(key: K, value: FilterState[K][number]) => void
  zaehlung?: Map<string, number>
}) {
  const label = t('filter.genre')
  const n = zaehlung ? (g: string) => zaehlung.get(g) : () => undefined
  return (
    <Bereich label={label} klasse="col-span-full" suche={suche} texte={genreSicht.alle.map((g) => tGenre(g))} modus={modus}>
      {genreSicht.sichtbar.filter((g) => zeigePille(suche, label, tGenre(g))).map((g) => (
        <Chip key={g} {...chipState('genres', g)} onClick={() => pick('genres', g)}>
          {tGenre(g)} {n(g) ? <span className="opacity-70">{n(g)}</span> : null}
        </Chip>
      ))}
      {genreSicht.mehrChip}
    </Bereich>
  )
}

/** Der Knopf „mehr Filter" / „weniger" unter den Grundgruppen. */
function MehrKnopf({ t, mehr, setMehr }: { t: Translate; mehr: boolean; setMehr: Dispatch<SetStateAction<boolean>> }) {
  return (
    <div className="mt-3 border-t border-dashed border-ak-linie pt-3">
      <button
        type="button"
        onClick={() => setMehr(!mehr)}
        aria-expanded={mehr}
        className={`cursor-pointer text-[13px] font-bold text-ak-akzent-text hover:underline ${TIPPFLAECHE_HOCH}`}
      >
        {mehr ? t('filter.weniger') : t('filter.mehr')}
      </button>
    </div>
  )
}

/**
 * **Die weiteren Filter** — erst hinter „mehr Filter". Sie schalten wie Anbieter und Genre darüber
 * reihum nichts → ausgewählt → ausgeschlossen.
 */
type FilterMehrProps = {
  t: Translate
  meta: DataMeta
  filters: FilterState
  showConfidence: boolean
  kalender: boolean
  modusVon2: (feld: ModusFeld, anzahl: number) => { anzahl: number; wert: 'und' | 'oder'; setzen: (w: 'und' | 'oder') => void }
  chipState: <K extends ListKey>(key: K, value: FilterState[K][number]) => { active: boolean; excluded: boolean }
  pick: <K extends ListKey>(key: K, value: FilterState[K][number]) => void
  set: (patch: Partial<FilterState>) => void
  tRelease: (type: ReleaseType, variant?: 'name' | 'short' | 'hint') => string
  tKeyword: (name: string) => string
  showAllProviders: boolean
  setShowAllProviders: Dispatch<SetStateAction<boolean>>
  shownKeywords: string[]
  hiddenKeywordCount: number
  setAllKeywords: Dispatch<SetStateAction<boolean>>
  allKeywords: boolean
  matchingKeywords: string[]
  /** Die laufende Filtersuche — `undefined`, solange nicht gesucht wird. */
  suche?: BereichsSuche
  /** Die Genre-Gruppe: steht als Erste hinter „mehr Filter“. */
  genre: ReactNode
}

const CONFIDENCE_STUFEN = ['low', 'normal', 'high', 'very-high'] as const

const confidenceText = (t: Translate, i: number) => t('filter.beleg').split('|')[i]!

/**
 * Der Sprecher-Filter als Bereich; die Zahl der gewählten Sprecher steht in der Überschrift, wie der Zähler an „Filter“.
 * Nur in der Datenbank: Dort stellt `App` die Titelnamen bereit (`TitelNamenContext`), im Kalender fehlen sie.
 */
function SprecherBereich({
  t,
  filters,
  set,
  suche,
}: Pick<FilterMehrProps, 't' | 'filters' | 'set' | 'suche'>) {
  const anzahl = filters.sprecher.length + filters.excluded.sprecher.length
  const label = t('filter.sprecher')
  if (!useContext(TitelNamenContext)) return null
  return (
    <Bereich label={anzahl ? `${label} (${anzahl})` : label} suche={suche} texte={[]}>
      <SprecherFilter filters={filters} onChange={set} />
    </Bereich>
  )
}

/** Die Herkunft des Titels mit Zahl; ohne Zählung der Ansicht (`HerkunftZaehlungContext`) fehlt die Gruppe. */
function HerkunftBereich({ t, filters, chipState, pick, suche }: Pick<FilterMehrProps, 't' | 'filters' | 'chipState' | 'pick' | 'suche'>) {
  const zaehlung = useContext(HerkunftZaehlungContext)
  const liste = zaehlung ? herkunftListe(zaehlung, filters) : []
  if (!zaehlung || !liste.length) return null
  const label = t('filter.herkunft')
  return (
    <Bereich label={label} info={t('filter.herkunft.info')} suche={suche} texte={liste.map((h) => herkunftName(t, h))}>
      {liste.filter((h) => zeigePille(suche, label, herkunftName(t, h))).map((h) => (
        <HerkunftChip key={h} t={t} land={h} anzahl={zaehlung.get(h)} zustand={chipState('land', h)} onClick={() => pick('land', h)} />
      ))}
    </Bereich>
  )
}

/** Status, FSK und Jahr — die immer sichtbaren Gruppen neben den Anbietern; Release-Art, Sprecher und Herkunft stehen hinter „mehr Filter“. */
function Grundgruppen({
  t,
  meta,
  filters,
  modusVon2,
  chipState,
  pick,
  suche,
  set,
  tRelease,
  kalender,
}: Pick<FilterMehrProps, 't' | 'meta' | 'filters' | 'modusVon2' | 'chipState' | 'pick' | 'suche' | 'set' | 'tRelease' | 'kalender'>) {
  const zaehlung = useContext(FilterZaehlungContext)
  const statusLabel = t('filter.status')
  const statusListe = kalender ? TERMIN_STATUS : STATUS_OPTIONS
  const fskLabel = t('filter.fsk')
  const jahrLabel = t('filter.year')
  const jahre = kalender ? [] : [...meta.years, ...JAHRZEHNTE]
  const filmSerieLabel = t('filter.filmSerie')
  const wertungLabel = t('filter.wertung')
  return (
    <>
      <Bereich label={filmSerieLabel} suche={suche} texte={[tRelease('movie'), t('filter.serie')]}>
        <FilmSerieChips t={t} filters={filters} set={set} labelFilm={tRelease('movie')} />
      </Bereich>

      <Bereich label={statusLabel} suche={suche} texte={statusListe.map((s) => t(STATUS_LABEL_KEY[s]))}>
        {statusListe.filter((s) => zeigePille(suche, statusLabel, t(STATUS_LABEL_KEY[s]))).map((s) => (
          <Chip key={s} zahl={zaehlung?.statuses.get(s) ?? (zaehlung ? 0 : undefined)} {...chipState('statuses', s)} onClick={() => pick('statuses', s)}>
            {t(STATUS_LABEL_KEY[s])}
          </Chip>
        ))}
      </Bereich>

      <Bereich label={wertungLabel} info={t('filter.wertung.info')} suche={suche} texte={wertungTexte(t)}>
        <WertungInhalt t={t} filters={filters} set={set} />
      </Bereich>

      <Bereich label={fskLabel} suche={suche} texte={FSK_OPTIONS.map((f) => t('filter.fskFrom', { n: f }))}>
        {FSK_OPTIONS.filter((f) => zeigePille(suche, fskLabel, t('filter.fskFrom', { n: f }))).map((f) => (
          <Chip key={f} {...chipState('fsk', f)} onClick={() => pick('fsk', f)}>
            {t('filter.fskFrom', { n: f })}
          </Chip>
        ))}
      </Bereich>

      {/* Im Kalender gibt die Woche den Zeitraum vor; ein Jahr widerspräche ihr bei 5 % der Termine (Plan 22.11.2026). */}
      {!kalender && (
      <Bereich label={jahrLabel} klasse="sm:col-span-2" suche={suche} texte={jahre.map(jahrText)} modus={modusVon2('years', filters.years.length)}>
        {jahre.filter((y) => zeigePille(suche, jahrLabel, jahrText(y))).map((y) => (
          <Chip key={y} {...chipState('years', y)} onClick={() => pick('years', y)}>
            {jahrText(y)}
          </Chip>
        ))}
      </Bereich>
      )}
    </>
  )
}

function FilterMehr(props: FilterMehrProps) {
  const { t, suche, genre } = props
  return (
    <>
    <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {genre}
      <ArtSprecherHerkunft {...props} />
      <FilterMehrRest {...props} />
    </div>
    <FilterSuchHinweis t={t} suche={suche} />
    </>
  )
}

/** Release-Art, Sprecher und Herkunft — kleine Gruppen, die im Raster nebeneinander stehen. */
function ArtSprecherHerkunft({ t, filters, set, chipState, pick, tRelease, modusVon2, suche, kalender }: FilterMehrProps) {
  const zaehlung = useContext(FilterZaehlungContext)
  const artenLabel = t('filter.releaseType')
  /* „Film“ steht oben unter „Film / Serie“ und nicht zweimal auf dem Bildschirm. */
  const arten = (Object.keys(RELEASE_TYPES) as ReleaseType[]).filter((a) => a !== 'movie')
  const gewaehlt = filters.releaseTypes.filter((a) => a !== 'movie').length
  return (
    <>
      <Bereich label={artenLabel} suche={suche} texte={arten.map((a) => tRelease(a))} modus={kalender ? undefined : modusVon2('releaseTypes', gewaehlt)}>
        {arten.filter((a) => zeigePille(suche, artenLabel, tRelease(a))).map((type) => (
          <Chip key={type} zahl={zaehlung?.releaseTypes.get(type) ?? (zaehlung ? 0 : undefined)} color={RELEASE_TYPES[type].color} title={tRelease(type, 'hint')} {...chipState('releaseTypes', type)} onClick={() => pick('releaseTypes', type)}>
            {tRelease(type)}
          </Chip>
        ))}
      </Bereich>
      <SprecherBereich t={t} filters={filters} set={set} suche={suche} />
      <HerkunftBereich t={t} filters={filters} chipState={chipState} pick={pick} suche={suche} />
    </>
  )
}

/** Belegstärke, Bezugsquelle und Keywords — der zweite Teil der „mehr Filter"-Fläche. */
function FilterMehrRest(props: FilterMehrProps) {
  const {
    t,
    meta,
    filters,
    showConfidence,
    modusVon2,
    chipState,
    pick,
    set,
    tKeyword,
    showAllProviders,
    setShowAllProviders,
    shownKeywords,
    hiddenKeywordCount,
    setAllKeywords,
    allKeywords,
    matchingKeywords,
    suche,
  } = props
  const bezugsquellen = bezugsquellenOhneAnbieter(meta.providers, [...filters.providers, ...filters.excluded.providers])
  const providerLabel = t('filter.provider', { count: bezugsquellen.length })
  const sichtbareAnbieter = suche
    ? bezugsquellen.filter((p) => zeigePille(suche, providerLabel, p))
    : bezugsquellen.slice(0, showAllProviders ? undefined : 12)
  const confidenceLabel = t('filter.confidence')
  const keywordLabel = t('filter.keywords', { count: meta.keywords.length })
  return (
    <>
      {showConfidence && (
        <Bereich label={confidenceLabel} suche={suche} texte={CONFIDENCE_STUFEN.map((_, i) => confidenceText(t, i))}>
          {CONFIDENCE_STUFEN.map((c, i) => ({ c, text: confidenceText(t, i) }))
            .filter(({ text }) => zeigePille(suche, confidenceLabel, text))
            .map(({ c, text }) => (
              <Chip key={c} active={filters.minConfidence === c} onClick={() => set({ minConfidence: c })}>
                {text}
              </Chip>
            ))}
        </Bereich>
      )}

      {showConfidence && bezugsquellen.length > 0 && (
        <Bereich label={providerLabel} klasse="col-span-full" suche={suche} texte={bezugsquellen} modus={modusVon2('providers', filters.providers.length)}>
          {sichtbareAnbieter.map((name: string) => (
            <Chip key={name} color="var(--ak-gut)" {...chipState('providers', name)} onClick={() => pick('providers', name)}>
              {name}
            </Chip>
          ))}
          {!suche && bezugsquellen.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllProviders((v) => !v)}
              className="cursor-pointer text-xs text-ak-akzent-text underline-offset-2 hover:underline"
            >
              {showAllProviders ? t('filter.showLess') : t('filter.showMore', { count: bezugsquellen.length })}
            </button>
          )}
        </Bereich>
      )}

      <div className="col-span-full">
        <Bereich label={keywordLabel} suche={suche} texte={meta.keywords.map(tKeyword)} modus={modusVon2('keywords', filters.keywords.length)}>
          {shownKeywords.map((k) => (
            <Chip key={k} {...chipState('keywords', k)} onClick={() => pick('keywords', k)}>
              {tKeyword(k)}
            </Chip>
          ))}
          {!suche && hiddenKeywordCount > 0 && (
            <Chip onClick={() => setAllKeywords((v) => !v)}>
              {allKeywords ? t('filter.showLess') : `(…) ${t('filter.showMore', { count: matchingKeywords.length })}`}
            </Chip>
          )}
        </Bereich>
      </div>
    </>
  )
}

/** `FilterDetails` mit eigenem Zustand — Suchfelder, Auswahlmodus und Aufklapper leben hier. */
export function FilterDetailsFeld({
  meta,
  filters,
  onChange,
  showConfidence,
  favoriteCount,
  tvAn,
  setTvAn,
  platformZaehlung,
  genreListe,
  genreZaehlung,
  zwischen,
}: {
  meta: DataMeta
  filters: FilterState
  onChange: (next: FilterState) => void
  showConfidence: boolean
  favoriteCount?: number
  tvAn?: boolean
  setTvAn?: (an: boolean) => void
  platformZaehlung?: Map<PlatformId, number>
  genreListe?: string[]
  genreZaehlung?: Map<string, number>
  zwischen?: ReactNode
}) {
  const werkzeug = useFilterWerkzeug(meta, filters, onChange)
  return (
    <FilterDetails
      {...werkzeug}
      filters={filters}
      meta={meta}
      showConfidence={showConfidence}
      favoriteCount={favoriteCount}
      tvAn={tvAn}
      setTvAn={setTvAn}
      platformZaehlung={platformZaehlung}
      genreListe={genreListe}
      genreZaehlung={genreZaehlung}
      zwischen={zwischen}
    />
  )
}

function useFilterWerkzeug(
  meta: DataMeta,
  filters: FilterState,
  onChange: (next: FilterState) => void,
) {
  const { t, tGenre, tKeyword, tRelease } = useLang()
  const [filterQuery, setFilterQuery] = useState('')
  const [allKeywords, setAllKeywords] = useState(false)
  const [showAllProviders, setShowAllProviders] = useState(false)
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch })
  const modusVon2 = (feld: ModusFeld, anzahl: number) => ({
    anzahl,
    wert: modusVon(filters, feld),
    setzen: (w: 'und' | 'oder') => set({ modus: { ...filters.modus, [feld]: w } }),
  })
  const pick = <K extends ListKey>(key: K, value: FilterState[K][number]) => onChange(zyklusFilter(filters, key, value))
  const chipState = <K extends ListKey>(key: K, value: FilterState[K][number]) => {
    const state = filterMode(filters, key, value)
    return { active: state === 'include', excluded: state === 'exclude' }
  }
  const visibleGenres = meta.genres.slice().sort((a, b) => tGenre(a).localeCompare(tGenre(b), 'de'))
  const suche = bereichsSuche(filterQuery)
  const sortedKeywords = meta.keywords.slice().sort((a, b) => tKeyword(a).localeCompare(tKeyword(b), 'de'))
  /* Die Keywords folgen derselben Suche wie alle Pillen — „stattdessen" kein eigenes Suchfeld
     mehr. */
  const keywordLabel = t('filter.keywords', { count: meta.keywords.length })
  const matchingKeywords = suche ? sortedKeywords.filter((k) => zeigePille(suche, keywordLabel, tKeyword(k))) : sortedKeywords
  // Gewählte und ausgeschlossene Keywords bleiben immer sichtbar, sonst fände man ein Verbot nicht wieder.
  const setKeywords = [...filters.keywords, ...filters.excluded.keywords]
  const previewKeywords = [...setKeywords, ...matchingKeywords.filter((k) => !setKeywords.includes(k)).slice(0, KEYWORD_PREVIEW)]
  const shownKeywords = allKeywords || suche ? matchingKeywords : previewKeywords
  const hiddenKeywordCount = matchingKeywords.length - previewKeywords.length
  return {
    t, tGenre, tKeyword, tRelease, modusVon2, set, pick, chipState, showAllProviders, setShowAllProviders,
    visibleGenres, shownKeywords, hiddenKeywordCount, allKeywords, setAllKeywords, matchingKeywords,
    filterQuery, setFilterQuery,
  }
}
