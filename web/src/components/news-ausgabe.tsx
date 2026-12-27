import { useContext } from 'react'
import type { NewsEintrag } from '@shared/types.ts'
import { meldungGilt } from '@shared/news-aufmacher.ts'
import { addDays, diffDays, todayIso } from '@shared/time.ts'
import { useLang, type Translate } from '../lib/i18n.tsx'
import { coverBild } from '../lib/cover.ts'
import { bannerKachel } from '../lib/news-bild.ts'
import { ausgabeDatum, buendleTag, erste, nachRang, nachTermin, type NewsBuendel } from '../lib/news-buendel.ts'
import { ARTEN, artDerGruppe, gruppeVon, type NewsGruppe } from '../lib/news-gruppen.ts'
import { gruppenLabel, newsKurz } from '../lib/news-text.ts'
import type { Verlaeufe } from '../lib/news-verlauf.ts'
import { useAbSm } from '../lib/use-breit.ts'
import { schluesselVon } from '../lib/use-news-aufklappen.ts'
import { Marke } from './news-aufmacher.tsx'
import { NewsEintragInhalt } from './news-eintrag.tsx'
import { NewsMeldungsListe } from './news-meldungsliste.tsx'
import { NEWS_PUNKT } from './news-farben.ts'
import { NewsBilderFrei } from './news-kachel.tsx'

/** So viele Einträge eines Bündels stehen offen da: drei (am Rechner eine Zeile), am Handy vor gestern nur einer. */
const OFFEN = 3
const OFFEN_HANDY_FERN = 1
export const offenVorn = (tag: string, gestern: string, breit: boolean): number => (breit || tag >= gestern ? OFFEN : OFFEN_HANDY_FERN)

interface NewsAusgabeProps {
  tag: string
  alle: NewsEintrag[]
  /** Aufgeklappte Einträge. */
  offen: Set<string>
  /** Aufgeklappte Bündel (`<tag>|<bündel>`). */
  buendelOffen: Set<string>
  schalteBuendel: (schluessel: string) => void
  umschalten: (e: NewsEintrag) => void
  oeffne: (titelId: number) => void
  verlaeufe: Verlaeufe
  /** Der Eintrag, der für den Tag steht (`gesichterJeTag`). */
  gesicht?: NewsEintrag
  /** Die gewählte Art. Mit Filter steht alles offen da: Wer eine Art wählt, will ihre Liste. */
  filter?: NewsGruppe | null
}

type ZeilenProps = Pick<NewsAusgabeProps, 'offen' | 'umschalten' | 'oeffne' | 'verlaeufe' | 'filter'> & { t: Translate }

/**
 * Ein Chip je Art, mit Zähler erst ab zwei. `ohne`: die Art, die schon in der Überschrift steht; sie entfällt nur, wenn der Eintrag nichts weiter trägt
 * (ein Chip „Auf Disc“ allein stünde sonst neben dem Fernsehtermin).
 */
const artenVon = (e: NewsEintrag, ohne?: NewsGruppe) => {
  const einzige = e.meldungen.length === 1 && gruppeVon(e.meldungen[0]!) === ohne && !e.meldungen[0]!.zurueckgezogen
  return einzige ? [] : ARTEN.map((a) => [a, e.meldungen.filter((m) => gruppeVon(m) === a).length] as const).filter(([, n]) => n > 0)
}

/** Spalten je Zahl der Einträge (Handy, Tablet, Rechner): Kleine Bündel stehen so nebeneinander, statt je eine Zeile zu füllen. */
const RASTER = ['', 'grid-cols-1', 'grid-cols-1 sm:grid-cols-2', 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3']
const BREITE = ['', '', 'sm:col-span-2', 'sm:col-span-2 lg:col-span-3']

export function NewsZeilen({ liste, ohneChip, offen, umschalten, oeffne, verlaeufe, filter, t }: ZeilenProps & { liste: NewsEintrag[]; ohneChip?: NewsGruppe }) {
  return (
    <ul className={`grid gap-x-5 ${RASTER[Math.min(3, liste.length)]}`}>
      {liste.map((e) => {
        const auf = offen.has(schluesselVon(e))
        return (
          <li key={schluesselVon(e)} className={`min-w-0 border-b border-ak-linie ${auf ? 'col-span-full' : ''}`}>
            <NewsEintragInhalt umschalten={umschalten} e={e} auf={auf} erste={erste(e, filter)} t={t} arten={artenVon(e, ohneChip)} sortiert={nachRang(e)} oeffne={oeffne} verlaeufe={verlaeufe} />
          </li>
        )
      })}
    </ul>
  )
}

/** Ein Bündel: Überschrift aus dem Zusammenhang, die wichtigsten Einträge, der Rest hinter einem Knopf, der sagt, was dort steht. */
function Buendel({ b, auf, schalte, offenZahl, ...zeilen }: ZeilenProps & { b: NewsBuendel; auf: boolean; schalte: () => void; offenZahl: number }) {
  const { t } = zeilen
  /* Ein einzelner Rest wäre mehr Bedienung als Gewinn. */
  const vorn = b.liste.length <= offenZahl + 1 ? b.liste : b.liste.slice(0, offenZahl)
  const rest = b.liste.slice(vorn.length)
  /* Aufgeklappt braucht es die ganze Breite. */
  const breit = rest.length > 0 || b.liste.some((e) => zeilen.offen.has(schluesselVon(e)))
  return (
    <section data-buendel={b.schluessel} className={`min-w-0 ${breit ? 'col-span-full' : BREITE[Math.min(3, vorn.length)]}`}>
      <h3 className="flex items-center gap-2 text-t3 font-bold text-ak-text">
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${b.schluessel === 'weg' ? 'bg-ak-leise' : NEWS_PUNKT[artDerGruppe(b.gruppe)]}`} />
        {b.ueberschrift}
      </h3>
      <NewsZeilen {...zeilen} liste={auf ? [...vorn, ...nachTermin(rest)] : vorn} ohneChip={b.schluessel === 'neuBei' ? undefined : b.gruppe} />
      {rest.length > 0 && (
        <button
          type="button"
          aria-expanded={auf}
          onClick={schalte}
          className="ak-tz-gleich mt-1.5 flex w-full items-center gap-1.5 rounded-lg bg-ak-flaeche-2 px-3 py-1.5 text-left text-t4 text-ak-leise transition hover:bg-ak-flaeche-3"
        >
          <span className="shrink-0 font-bold text-ak-text">{auf ? t('news.b.weniger') : t('news.b.weitere', { n: rest.length })}</span>
          {!auf && <span className="min-w-0 truncate">{rest.slice(0, 6).map((e) => e.titel).join(', ')}</span>}
          <span aria-hidden="true" className={`ml-auto shrink-0 transition-transform ${auf ? '-rotate-90' : 'rotate-90'}`}>
            ›
          </span>
        </button>
      )}
    </section>
  )
}

/** Das Gesicht der Ausgabe: der wichtigste Eintrag des Tages mit seinem Banner. Er steht dafür in keinem Bündel und klappt auf wie eine Zeile. */
function Gesicht({ e, offen, umschalten, oeffne, verlaeufe, t }: ZeilenProps & { e: NewsEintrag }) {
  const frei = useContext(NewsBilderFrei)
  const auf = offen.has(schluesselVon(e))
  /* Nur eine belegte Meldung trägt eine Frist: Ein geschätzter oder ersetzter Termin ist keine Aussage einer Quelle. */
  const belegt = nachRang(e).find(meldungGilt)
  const m = belegt ?? erste(e)
  const kommt = belegt?.datum !== undefined && belegt.datum.length >= 10 && belegt.datum.slice(0, 10) >= todayIso()
  return (
    <div data-gesicht="" className="col-span-full">
      <button
        type="button"
        aria-expanded={e.meldungen.length > 1 ? auf : undefined}
        onClick={() => umschalten(e)}
        className="group relative isolate flex h-44 w-full items-end overflow-hidden rounded-xl bg-ak-logo-grund text-left sm:h-52"
      >
        {frei && <img {...bannerKachel(e.banner!)} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover object-[50%_25%]" />}
        <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-ak-schleier-80 via-ak-schleier-40 to-transparent" />
        <span className="flex w-full min-w-0 items-end gap-3 p-3 text-white sm:p-4">
          {e.cover && frei && <img {...coverBild(e.cover, 64)} alt="" loading="lazy" className="h-24 w-16 shrink-0 rounded-md object-cover" />}
          <span className="flex min-w-0 flex-col gap-1">
            {kommt && <Marke tage={diffDays(todayIso(), m.datum!.slice(0, 10))} t={t} />}
            <span className="line-clamp-2 font-display text-t1 leading-tight font-bold group-hover:underline">{e.titel}</span>
            <span className="truncate text-t4">{[...artenVon(e).map(([a]) => gruppenLabel(a, e.meldungen.filter((x) => gruppeVon(x) === a))), newsKurz(m)].join(' · ')}</span>
          </span>
        </span>
      </button>
      {auf && <NewsMeldungsListe e={e} sortiert={nachRang(e)} oeffne={oeffne} verlaeufe={verlaeufe} />}
    </div>
  )
}

/** **Eine Tagesausgabe**: Datum, das Gesicht des Tages, darunter die Bündel. */
export function NewsAusgabe({ tag, alle, buendelOffen, schalteBuendel, gesicht, ...rest }: NewsAusgabeProps): React.JSX.Element {
  const { t } = useLang()
  const zeilen = { ...rest, t }
  const heute = todayIso()
  const gestern = addDays(heute, -1)
  const datum = ausgabeDatum(tag, heute)
  const wann = tag === heute ? t('news.heute') : tag === gestern ? t('news.gestern') : undefined
  const breit = useAbSm()
  return (
    <section data-ausgabe={tag} className="mb-5 rounded-2xl border border-ak-rand bg-ak-flaeche p-3 sm:p-5">
      <h2 className="mb-3 flex items-baseline justify-between gap-3">
        <span className="font-display text-t2 leading-tight font-bold tracking-[-0.01em] text-ak-text sm:text-t1">
          {wann ?? datum}
        </span>
        <span className="text-right text-t4 text-ak-leise tabular-nums">{wann && `${datum} · `}{t(alle.length === 1 ? 'news.b.eine' : 'news.b.zahl', { n: alle.length })}</span>
      </h2>
      <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {gesicht && <Gesicht e={gesicht} {...zeilen} />}
        {buendleTag(alle.filter((e) => e !== gesicht), rest.filter).map((b) => (
          <Buendel
            key={b.schluessel}
            b={b}
            auf={buendelOffen.has(`${tag}|${b.schluessel}`)}
            schalte={() => schalteBuendel(`${tag}|${b.schluessel}`)}
            offenZahl={rest.filter ? b.liste.length : offenVorn(tag, gestern, breit)}
            {...zeilen}
          />
        ))}
      </div>
    </section>
  )
}
