import { useMemo } from 'react'
import type { ReleaseEvent } from '@shared/types.ts'
import type { TagZahlen, WochenErst } from '@shared/wochen-teil.ts'
import type { Dataset } from '../lib/data.ts'
import { istStaffelstart } from '../lib/staffelstart.ts'
import { terminSorte } from '@shared/termin-sorte.ts'
import { addDays, formatDate, nowHhMm, startOfWeek, todayIso, weekdayName } from '@shared/time.ts'
import { fruehesteKommende, kachelAngabe } from '@shared/laeuft-jetzt.ts'
import { useLang } from '../lib/i18n.tsx'
import { useSprungZuHeute } from '../lib/woche-sprung.ts'
import { useZielTag } from '../lib/ziel-tag.ts'
import { buendeleKacheln } from '../lib/buendel.ts'
import { kartenArt } from '../lib/kachel-folgen.ts'
import { eigenstaendigBeiAnbietern, kanalAnbieterVon, kanalStartVon, vereineAnbieter } from '../lib/anbieter-kachel.ts'
import { gesehenLesen, useFremdesGesehen, neuAnKarte } from '../lib/gesehen.ts'
import { PosterKarte } from './kalender/PosterKarte.tsx'
import { StelleHalten, TagPlatz } from './kalender/TagPlatz.tsx'
import { useHoverCover } from './kalender/HoverCover.tsx'
import { TvKasten } from './kalender/TvKasten.tsx'
import { ZweitanbieterZeilen } from './kalender/ZweitanbieterZeilen.tsx'
import { anbieterZeile, zaehlung } from './kalender/Marken.tsx'
import { BereichAuge, type Auge } from './kalender/BereichAuge.tsx'

/** Ohne Uhrzeit hinter alles mit — ziffernbasiert, damit jede Kollation es hinten einsortiert. */
const OHNE_UHRZEIT = '99:99'

export interface Tag {
  date: string
  stream: ReleaseEvent[]
  /** Disc-Termine — eigener Topf (Prototyp 30.09.2026). */
  disc: ReleaseEvent[]
  tv: ReleaseEvent[]
  /** Streaming-Termine mit Zweitanbieter-Marke: zählen in `stream`, stehen aber als Zeile unter dem Raster. */
  zweit: ReleaseEvent[]
  /** Für den Sprung zu heute: Streaming-Termine mit und ohne Uhrzeit. */
  timed: ReleaseEvent[]
  untimed: ReleaseEvent[]
}



function nachZeit(a: ReleaseEvent, b: ReleaseEvent): number {
  return (a.time ?? OHNE_UHRZEIT).localeCompare(b.time ?? OHNE_UHRZEIT) || a.name.localeCompare(b.name, 'de')
}

export function tageDerWoche(events: ReleaseEvent[], monday: string): Tag[] {
  const byDate = new Map<string, ReleaseEvent[]>()
  for (const ev of events) byDate.set(ev.date, [...(byDate.get(ev.date) ?? []), ev])
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i)
    const alle = (byDate.get(date) ?? []).slice().sort(nachZeit)
    const stream = alle.filter((e) => terminSorte(e) === 'stream')
    const imRaster = stream.filter((e) => !e.zweitanbieter)
    return {
      date,
      stream,
      disc: alle.filter((e) => terminSorte(e) === 'disc'),
      tv: alle.filter((e) => terminSorte(e) === 'tv'),
      zweit: stream.filter((e) => e.zweitanbieter),
      timed: imRaster.filter((e) => e.time),
      untimed: imRaster.filter((e) => !e.time),
    }
  })
}

export interface WocheProps {
  data: Dataset
  events: ReleaseEvent[]
  /** Gesetzt, solange `events` nur der Anfang der Woche ist (`shared/wochen-teil.ts`). */
  erst?: WochenErst
  anchorDate: string
  favorites: Set<number>
  hidden: Set<number>
  tvAn: boolean
  /** Blendet der Filter „Im Handel" nicht aus? (Auge am Kopf; Klick schaltet denselben Filter wie der Chip.) */
  discAn: boolean
  augeUmschalten: (bereich: 'tv' | 'disc') => void
  gefiltert: boolean
  onToggleFavorite: (titleId: number) => void
  onToggleHidden: (titleId: number) => void
  onOpen: (slug: string, date: string) => void
}

/**
 * Die Poster-Woche (26.09.2026): je Tag eine Zeile — links der Tag, in der Mitte die Streaming-
 * Termine als Cover, rechts das Fernsehen. Auf dem Handy stehen die Teile untereinander, genau zwei
 * Cover je Zeile.
 */
export function WeekView(p: WocheProps) {
  const { t } = useLang()
  const today = todayIso()
  const monday = startOfWeek(p.anchorDate)
  const days = useMemo(() => tageDerWoche(p.events, monday), [p.events, monday])
  const { erst } = p
  const { landingId, landingRef, now } = useSprungZuHeute({ days, today, monday, sofort: !!erst && today > monday })
  useZielTag(days.map((d) => d.date))
  const total = days.reduce((s, d) => s + d.stream.length + d.tv.length, 0)

  return (
    <StelleHalten laedt={!!erst}>
      <div className="flex flex-col">
        {days.map((tag) =>
          erst?.zahlen[tag.date] ? (
            <TagUnterwegs key={tag.date} date={tag.date} zahlen={erst.zahlen[tag.date]!} p={p} today={today} />
          ) : (
            <TagZeile key={tag.date} tag={tag} p={p} today={today} now={now} landingId={landingId} landingRef={landingRef} />
          ),
        )}
        {total === 0 && !erst && (
          <p className="rounded-2xl border border-dashed border-ak-rand p-8 text-center text-sm text-ak-leise">{t('week.empty')}</p>
        )}
      </div>
    </StelleHalten>
  )
}

/** Der Rahmen eines Tages: Kopf, Karten und, wenn gezeigt, die Spalte „Im Fernsehen“. */
const tagRahmen = (mitTv: boolean, vorbei: boolean): string =>
  [
    'grid grid-cols-1 gap-x-6 gap-y-3 border-t border-ak-linie py-5 lg:py-6',
    mitTv ? 'lg:grid-cols-[110px_minmax(0,1fr)_300px]' : 'lg:grid-cols-[110px_minmax(0,1fr)]',
    vorbei ? 'ak-vorbei' : '',
  ].join(' ')

const RASTER = 'grid grid-cols-2 content-start gap-x-3 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(128px,1fr))] sm:gap-x-3.5 lg:min-h-[250px]'

/** Ein Tag aus `woche-rest.json`, solange die Datei unterwegs ist. Seine Zahl gilt für die Vorgabe; filtert jemand vorher, bleibt sie weg, bis sie stimmt. */
function TagUnterwegs({ date, zahlen, p, today }: { date: string; zahlen: TagZahlen; p: WocheProps; today: string }) {
  const { t } = useLang()
  const heute = date === today
  return (
    <section data-datum={date} data-heute={heute ? '1' : undefined} aria-busy="true" aria-label={`${weekdayName(date)}, ${formatDate(date)}`} className={tagRahmen(p.tvAn, date < today)}>
      <TagKopf date={date} heute={heute} zahl={p.gefiltert || !p.tvAn ? '' : zaehlung(...zahlen, t)} />
      <TagPlatz zahlen={zahlen} raster={RASTER} mitTv={p.tvAn} />
    </section>
  )
}

function TagZeile({
  tag,
  p,
  today,
  now,
  landingId,
  landingRef,
}: {
  tag: Tag
  p: WocheProps
  today: string
  now: string
  landingId?: string
  landingRef: React.RefObject<HTMLDivElement | null>
}) {
  const { t } = useLang()
  const heute = tag.date === today
  const vorbei = tag.date < today
  /* Ausgeschaltet bleibt der Kasten mit dem Auge stehen, solange der Tag Fernsehtermine hat — gezeigt werden dann nur Premieren. */
  const roh = p.data.eventsByDate.get(tag.date) ?? []
  const zeigeTv = p.tvAn || roh.some((e) => e.platform === 'tv')
  /* Steht nur Zweitanbieter da, bliebe vom Raster eine leere Fläche. */
  const rasterLeer = tag.zweit.length > 0 && tag.zweit.length === tag.stream.length && tag.disc.length === 0
  const vorbeiBis = heute ? now : vorbei ? '99:99' : undefined
  return (
    <section
      data-datum={tag.date}
      data-heute={heute ? '1' : undefined}
      aria-label={`${weekdayName(tag.date)}, ${formatDate(tag.date)}`}
      className={tagRahmen(zeigeTv, vorbei)}
    >
      <TagKopf date={tag.date} heute={heute} zahl={zaehlung(tag.stream.length, p.tvAn ? tag.tv.length : 0, tag.disc.length, t)} />
      <div className={['flex min-w-0 flex-col gap-4', rasterLeer && zeigeTv ? 'lg:min-h-[250px]' : ''].join(' ')}>
        {!rasterLeer && <PosterRaster tag={tag} p={p} heute={heute} now={now} landingId={landingId} landingRef={landingRef} />}
        <ZweitanbieterZeilen termine={tag.zweit} data={p.data} hidden={p.hidden} vorbeiBis={vorbeiBis} onOpen={p.onOpen} />
        <DiscKasten termine={tag.disc} data={p.data} hidden={p.hidden} onOpen={p.onOpen} vorhanden={roh.some((e) => e.releaseType === 'disc')} auge={{ an: p.discAn, umschalten: () => p.augeUmschalten('disc') }} />
      </div>
      {zeigeTv && <TvSpalte tag={tag} p={p} vorbeiBis={vorbeiBis} jetzt={heute ? now : undefined} />}
    </section>
  )
}

/** Rechte Spalte: der TV-Kasten rollt in Zeilenhöhe. */
function TvSpalte({ tag, p, vorbeiBis, jetzt }: { tag: Tag; p: WocheProps; vorbeiBis?: string; jetzt?: string }) {
  const kasten = (
    <TvKasten
      termine={tag.tv}
      data={p.data}
      hidden={p.hidden}
      vorbeiBis={vorbeiBis}
      jetzt={jetzt}
      onOpen={(ev) => p.onOpen(ev.releaseSlug, ev.date)}
      auge={{ an: p.tvAn, umschalten: () => p.augeUmschalten('tv') }}
    />
  )
  return (
    <div className="relative min-w-0 lg:min-h-0">
      <div className="lg:absolute lg:inset-0 lg:overflow-y-auto lg:rounded-2xl">{kasten}</div>
    </div>
  )
}

function TagKopf({ date, heute, zahl }: { date: string; heute: boolean; zahl: string }) {
  const { t } = useLang()
  const farbe = heute ? 'text-ak-akzent-text' : 'ak-titel text-ak-text'
  return (
    <div className="flex items-baseline gap-3 lg:flex-col lg:items-start lg:gap-1">
      <h2 className={`text-[13px] font-bold uppercase tracking-[0.12em] ${farbe}`}>
        {weekdayName(date, true)}
        {heute && <span> · {t('week.today')}</span>}
      </h2>
      <span className={`order-first font-display text-3xl leading-none font-bold lg:order-none lg:text-[44px] ${farbe}`}>
        {Number(date.slice(8))}
      </span>
      <span className="ml-auto text-xs text-ak-leise lg:ml-0">{zahl}</span>
    </div>
  )
}

export function PosterRaster({
  tag,
  p,
  heute,
  now,
  landingId,
  landingRef,
}: {
  tag: Tag
  p: WocheProps
  heute: boolean
  now: string
  landingId?: string
  landingRef: React.RefObject<HTMLDivElement | null>
}) {
  const { t } = useLang()
  useFremdesGesehen()
  const gesehen = gesehenLesen()
  const fruehste = heute ? fruehesteKommende(tag.stream, tag.date, now) : undefined
  const gruppen = buendeleKacheln(tag.stream.filter((e) => !e.zweitanbieter), (ev) => istStaffelstart(ev, p.data), (ev) => !!ev.premiere)
  const kacheln = vereineAnbieter(gruppen, eigenstaendigBeiAnbietern, kanalAnbieterVon(p.data.releaseBySlug))
  return (
    <div className={RASTER}>
      {tag.stream.length === 0 && tag.disc.length === 0 && (p.gefiltert || !tag.tv.length) && (
        <p className="col-span-full pt-1 text-sm text-ak-sehr-leise">{t(p.gefiltert ? 'kal.nichtsGefiltert' : 'kal.keinTermin')}</p>
      )}
      {kacheln.map((kachel) => {
        const [ev, ...weitere] = kachel[0]!
        const bis = p.favorites.has(ev.titleId) ? gesehen[ev.titleId] : undefined
        return (
          <PosterKarte
            key={ev.id}
            event={ev}
            title={p.data.titleById.get(ev.titleId)}
            art={kachel.map((b) => kartenArt(b, p.data)).find(Boolean)}
            data={p.data}
            buendel={kachel[0]}
            anbieter={kachel.length > 1 ? kachel : undefined}
            kanalStart={kachel.length === 1 ? kanalStartVon(p.data.titleById, p.data.releaseBySlug)(ev) : undefined}
            favorite={p.favorites.has(ev.titleId)}
            hidden={p.hidden.has(ev.titleId)}
            vorbei={heute && kachel.every((b) => !!b[0]!.time && b[0]!.time < now)}
            zeitAngabe={heute ? kachelAngabe(ev, tag.date, now, fruehste) : undefined}
            neu={neuAnKarte(p.data.events, ev.titleId, bis, [ev, ...weitere], todayIso(), nowHhMm())}
            anker={kachel.flat().some((e) => e.id === landingId) ? (landingRef as React.Ref<HTMLElement>) : undefined}
            onToggleFavorite={ev.titleId > 0 ? () => p.onToggleFavorite(ev.titleId) : undefined}
            onToggleHidden={ev.titleId > 0 ? () => p.onToggleHidden(ev.titleId) : undefined}
            onOpen={() => p.onOpen(ev.releaseSlug, ev.date)}
          />
        )
      })}
    </div>
  )
}

/**
 * **„Im Handel" als kompakte Liste** (30.09.2026, Daniels Wahl) — wie „Im Fernsehen", nur unter dem
 * Raster der Mittelspalte statt in einer eigenen Spalte. Disc-Termine werden damit ruhig, ohne mit
 * dem Fernseh-Kasten um Platz zu kämpfen; der Kopf zählt sie nicht mehr als Streaming-Termine.
 */
function DiscKasten({
  termine,
  data,
  hidden,
  onOpen,
  vorhanden,
  auge,
}: {
  termine: ReleaseEvent[]
  data: Dataset
  hidden: Set<number>
  onOpen: (slug: string, date: string) => void
  /** Hat der Tag Disc-Termine, ungefiltert? Dann bleibt der Kopf samt Auge stehen, auch wenn der Filter alle ausblendet. */
  vorhanden: boolean
  auge: Auge
}) {
  const { t } = useLang()
  if (!termine.length && !vorhanden) return null
  return (
    <div className="flex flex-col gap-0.5 rounded-2xl border border-ak-linie bg-ak-flaeche/40 px-3.5 py-2.5">
      <h3 className="flex items-center gap-2 text-xs font-bold tracking-[0.1em] text-ak-leise uppercase">
        {t('card.inStores')}
        {termine.length > 0 && ` · ${termine.length}`}
        <BereichAuge auge={auge} bereich={t('kal.imHandel')} klasse="text-ak-leise hover:text-ak-text" />
      </h3>
      <DiscListe termine={termine} data={data} hidden={hidden} onOpen={onOpen} />
    </div>
  )
}

/** Die Zeilen „Im Handel": eine Liste für jede Ansicht. */
export function DiscListe({ termine, data, hidden, onOpen }: { termine: ReleaseEvent[]; data: Dataset; hidden: Set<number>; onOpen: (slug: string, date: string) => void }) {
  return (
    <ul className="flex flex-col">
      {termine.map((ev) => (
        <DiscZeile
          key={ev.id}
          ev={ev}
          cover={hidden.has(ev.titleId) ? undefined : data.titleById.get(ev.titleId)?.coverImage}
          versteckt={hidden.has(ev.titleId)}
          onOpen={onOpen}
        />
      ))}
    </ul>
  )
}

/** Eine Zeile „Im Handel"; das Cover erscheint erst, wenn eine Maus auf ihr ruht (Zeile bleibt bildlos, kein Layout-Sprung). */
function DiscZeile({
  ev,
  cover,
  versteckt,
  onOpen,
}: {
  ev: ReleaseEvent
  cover: string | undefined
  versteckt: boolean
  onOpen: (slug: string, date: string) => void
}) {
  const { t } = useLang()
  const { zeiger, vorschau } = useHoverCover(cover)
  return (
    <li {...zeiger}>
      <button
        type="button"
        data-schliesst
        onClick={() => onOpen(ev.releaseSlug, ev.date)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg py-1 text-left text-[13px] transition hover:bg-ak-flaeche-2"
      >
        <span className="min-w-0 flex-1 truncate font-semibold text-ak-text">
          {versteckt ? <span className="text-ak-sehr-leise italic">{ev.name}</span> : ev.name}
        </span>
        <span className="shrink-0 text-xs text-ak-leise">{anbieterZeile(ev, t, undefined, undefined)}</span>
      </button>
      {vorschau}
    </li>
  )
}
