import type { Aufmacher } from '@shared/news-aufmacher.ts'
import { formatDateLong } from '@shared/time.ts'
import { coverBild } from '../lib/cover.ts'
import { aufmacherBild, aufmacherScharf } from '../lib/news-bild.ts'
import { useLang, type Translate } from '../lib/i18n.tsx'
import { anbieterDerMeldung, artLabel } from '../lib/news-text.ts'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'

/** „Heute“, „Morgen“, „noch 23 Tage“; ohne Termin „Jetzt da“. */
export function countdown(tage: number | undefined, t: Translate): string {
  if (tage === undefined) return t('news.c.da')
  return tage === 0 ? t('news.c.heute') : tage === 1 ? t('news.c.morgen') : t('news.c.noch', { n: tage })
}

/** „19. Januar 2027 bei Netflix“, „28. Januar 2027 im Kino“, „bei ADN“. */
export function terminZeile({ m }: Pick<Aufmacher, 'm'>, t: Translate): string {
  const wo = m.art === 'kino' ? t('news.c.imKino') : m.platform === 'tv' && m.anbieter ? t('news.c.bei', { anbieter: m.anbieter }) : t('news.c.bei', { anbieter: anbieterDerMeldung(m) })
  return m.art !== 'neu' && m.datum ? `${formatDateLong(m.datum.slice(0, 10))} ${wo}` : wo
}

interface KachelProps {
  a: Aufmacher
  oeffne: (titelId: number) => void
  t: Translate
}

const ziel = ({ e, m }: Aufmacher): number => m.teilId ?? e.titelId

/** Die Marke auf einem Bild: wie lange es noch dauert. */
export function Marke({ tage, t }: { tage: number | undefined; t: Translate }) {
  return <span className="w-fit rounded-full bg-ak-akzent px-3 py-1 text-t4 font-bold whitespace-nowrap text-ak-auf-akzent tabular-nums">{countdown(tage, t)}</span>
}

/** Der Teil, die Staffel oder die Folgen, wenn die Meldung nicht die ganze Reihe meint: „Shippuden, Folgen 284–348“. */
export const teil = ({ e, m }: Pick<Aufmacher, 'e' | 'm'>): string | undefined => [m.teil !== e.titel && m.teil, m.staffel].filter(Boolean).join(', ') || undefined

/** Festes Seitenverhältnis: Beide Fassungen des Covers liegen genau übereinander. */
const COVER_RECHTS = 'absolute top-0 right-0 -z-10 aspect-[2/3] h-full w-auto max-w-[55%] object-cover'

/**
 * Die große Kachel: das Banner füllt sie, darauf Marke, Name und Termin. Ohne TMDB-Banner steht das Cover rechts auf ruhigem Grund (AniList liefert Banner nur in
 * voller Größe), zuerst leicht, danach liegt das scharfe darüber (`aufmacherScharf`; ein Tausch ließe den Platz kurz leer). Sie ist das größte Bild der Seite: sofort geladen, mit hohem Vorrang, vorgeladen im Kopf (`tools/vite-vorladen-bilder.ts`).
 */
function GrosseKachel({ a, oeffne, t, gezeichnet }: KachelProps & { gezeichnet: boolean }) {
  const { e, m } = a
  const bild = aufmacherBild(e)
  const scharf = gezeichnet ? aufmacherScharf(e) : undefined
  return (
    <button
      type="button"
      data-aufmacher=""
      onClick={() => oeffne(ziel(a))}
      className="group relative isolate flex aspect-[4/3] w-full flex-col justify-end overflow-hidden rounded-2xl bg-ak-logo-grund text-left sm:aspect-[2/1] lg:aspect-auto lg:h-full lg:min-h-[400px]"
    >
      {bild.src && (
        <img
          {...bild}
          alt=""
          fetchPriority="high"
          data-kachel-bild=""
          className={
            e.banner
              ? 'absolute inset-0 -z-10 size-full object-cover object-[50%_25%] transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none'
              : COVER_RECHTS
          }
        />
      )}
      {/* Kommt es nicht an, bleibt das leichte stehen statt eines kaputten Bilds darüber. */}
      {scharf && <img {...scharf} alt="" fetchPriority="high" onError={(x) => { x.currentTarget.hidden = true }} className={COVER_RECHTS} />}
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-ak-schleier-80 via-ak-schleier-40 to-transparent" />
      <span className="flex flex-col gap-2 p-4 text-white sm:p-6">
        <Marke tage={a.tage} t={t} />
        <span className="line-clamp-3 font-display text-[30px] leading-[1.05] font-bold tracking-[-0.02em] text-balance sm:text-[44px]" {...kuerzungsHinweis(e.titel)}>
          {e.titel}
        </span>
        <span className="text-t3 font-medium sm:text-t2">
          {teil(a) ?? artLabel(m)} · {terminZeile(a, t)}
        </span>
      </span>
    </button>
  )
}

/** Die kleinen Kacheln: am Handy drei Poster nebeneinander, am Rechner Zeilen mit Poster links. */
function KleineKachel({ a, oeffne, t, frei }: KachelProps & { frei: boolean }) {
  const { e } = a
  return (
    <li className="min-w-0 lg:flex-1">
      <button
        type="button"
        onClick={() => oeffne(ziel(a))}
        className="group flex size-full flex-col gap-1.5 rounded-2xl text-left lg:flex-row lg:items-stretch lg:gap-4 lg:border lg:border-ak-rand lg:bg-ak-flaeche lg:p-2.5 lg:transition lg:hover:bg-ak-flaeche-2"
      >
        <span className="relative block aspect-[2/3] w-full shrink-0 overflow-hidden rounded-xl bg-ak-flaeche-2 lg:w-[76px] lg:self-center lg:rounded-lg">
          {e.cover && frei && <img {...coverBild(e.cover, 120)} alt="" loading="lazy" className="size-full object-cover" />}
          <span className="absolute inset-x-1.5 bottom-1.5 lg:hidden">
            <span className="block truncate rounded-full bg-ak-akzent px-1.5 py-0.5 text-center text-t5 font-bold text-ak-auf-akzent tabular-nums">{countdown(a.tage, t)}</span>
          </span>
        </span>
        <span className="flex min-w-0 flex-col gap-0.5 lg:justify-center lg:gap-1">
          <span className="hidden text-t4 font-bold text-ak-akzent-text tabular-nums lg:block">{countdown(a.tage, t)}</span>
          <span className="line-clamp-2 text-t4 leading-tight font-bold text-ak-text group-hover:underline lg:font-display lg:text-t2" {...kuerzungsHinweis(e.titel)}>
            {e.titel}
          </span>
          {teil(a) && <span className="line-clamp-1 text-t5 font-medium text-ak-text lg:text-t4">{teil(a)}</span>}
          <span className="line-clamp-2 text-t5 text-ak-leise lg:text-t4">{terminZeile(a, t)}</span>
        </span>
      </button>
    </li>
  )
}

/** **Worauf man sich freuen kann**: eine riesige Kachel, bis zu drei kleinere. Ohne Auswahl nichts. `gezeichnet`: Das große Bild ist zu sehen. */
export function NewsAufmacher({ liste, gezeichnet, frei, oeffne }: { liste: Aufmacher[]; gezeichnet: boolean; frei: boolean; oeffne: (titelId: number) => void }): React.JSX.Element | null {
  const { t } = useLang()
  const [erster, ...weitere] = liste
  if (!erster) return null
  return (
    <div className={`mb-6 grid gap-3 lg:gap-4 ${weitere.length ? 'lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]' : ''}`}>
      <GrosseKachel a={erster} oeffne={oeffne} t={t} gezeichnet={gezeichnet} />
      {weitere.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 lg:flex lg:flex-col">
          {weitere.map((a) => (
            <KleineKachel key={a.e.titelId} a={a} oeffne={oeffne} t={t} frei={frei} />
          ))}
        </ul>
      )}
    </div>
  )
}
