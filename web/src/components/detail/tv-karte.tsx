import type { CSSProperties, ReactNode } from 'react'
import type { Release } from '@shared/types.ts'
import { formatDate } from '@shared/time.ts'
import { Tooltip } from '../ui.tsx'
import { useLang, type Translate } from '../../lib/i18n.tsx'
import { AnbieterIcon } from '../../lib/anbieter-icon.tsx'
import { liveAdresse } from '../../lib/live-adresse.ts'
import type { TvAngabe } from '../../lib/tv-angabe.ts'
import { kurzerTag, terminGross, type TvTermin } from '../../lib/tv-termin.ts'
import { LiveLink } from './live-link.tsx'
import { MerkenKnopf } from './merken.tsx'
import { PILLE_FLAECHE } from './pille.tsx'
import { TIPPFLAECHE_HOCH } from './tippziel.ts'
import { hostVon, tvQuelle } from './tv-quelle.ts'

export type TvZustand = 'vorher' | 'begonnen' | 'laeuft' | 'vorbei'

/** „läuft“ nur mit bekanntem Programmende; `begonnen` heißt: angefangen, Ende unbekannt. */
export function tvZustand(tv: TvAngabe | undefined): TvZustand {
  if (tv?.vorbei) return 'vorbei'
  if (tv?.laeuft) return 'laeuft'
  return tv?.termin?.begonnen ? 'begonnen' : 'vorher'
}

/** Woher der Termin stammt: die Seite der Sendung im Programm, sonst die Quelle der Ankündigung. */
export function tvBeleg(release: Release, tv: TvAngabe | undefined): { url: string; name: string } | undefined {
  return tv?.programm ? { url: tv.programm, name: hostVon(tv.programm) } : tvQuelle(release)
}

/** Text und Hinweis des Livestream-Knopfs: vor dem Beginn sagt er, dass dort noch etwas anderes läuft. */
export function liveText(release: Release, zustand: TvZustand, termin: TvTermin | undefined, today: string, name: string, t: Translate): { text: string; hinweis: string } {
  const oeffnet = t('tv.oeffnet', { sender: release.sender ?? '', name })
  if (zustand === 'laeuft') return { text: t('tv.liveJetzt'), hinweis: oeffnet }
  if (!termin) return { text: t('tv.livestream'), hinweis: oeffnet }
  const um = termin.zeit && `um ${termin.zeit.replace('≈ ', 'etwa ')}`
  if (zustand === 'begonnen') return { text: t('tv.livestream'), hinweis: `${oeffnet} ${t('tv.beginnWar', { um })}` }
  const wann = [termin.date === today ? 'heute' : `am ${kurzerTag(termin.date)}`, um].filter(Boolean).join(' ')
  return {
    text: termin.zeit ? t('tv.liveAb', { zeit: termin.zeit }) : t('tv.livestream'),
    /* „am 08.01.“ bringt seinen Punkt schon mit. */
    hinweis: `${oeffnet} ${t(release.releaseType === 'movie' ? 'tv.erstFilm' : 'tv.erstFolge', { wann })}${wann.endsWith('.') ? '' : '.'}`,
  }
}

/** Die größte Zeile der Karte. */
function grosseZeile(tv: TvAngabe | undefined, zustand: TvZustand, today: string, t: Translate): string {
  if (zustand === 'laeuft') return t('tv.seit', { zeit: tv!.laeuft!.seit })
  if (!tv?.termin) return ''
  const { date, zeit } = tv.termin
  return zustand === 'vorbei' ? [formatDate(date), zeit && `${zeit} Uhr`].filter(Boolean).join(' · ') : terminGross(tv.termin, today)
}

/** Abstand zum Beginn, dann die Folge. */
function kleineZeile(tv: TvAngabe | undefined, zustand: TvZustand, t: Translate): string {
  if (zustand === 'laeuft') return tv!.laeuft!.text
  const { was, rest } = tv?.termin ?? {}
  const wann = zustand === 'vorbei' ? t('tv.zuletzt') : zustand === 'begonnen' ? t('tv.begonnen') : rest
  return [wann, was].filter(Boolean).join(' · ')
}

/** Ab hier reichen zwei Zeilen nicht sicher: gekürzt, der ganze Text steht im Tooltip (Daniel, 22.09.2026). */
const LANG_AB = 90

/** Wie weit die Sendung laut Programm ist (Daniel, 22.09.2026). */
function Fortschritt({ anteil }: { anteil: number }) {
  return (
    <span aria-hidden className="my-1 block h-[3px] w-full max-w-72 overflow-hidden rounded bg-ak-rand">
      <span className="block h-full rounded bg-ak-gut" style={{ width: `${Math.round(anteil * 100)}%` }} />
    </span>
  )
}

function LaeuftGerade() {
  const { t } = useLang()
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 text-t4 font-semibold text-ak-gut-text">
      <span aria-hidden className="size-2 rounded-full bg-ak-gut" />
      {t('tv.laeuftGerade')}
    </span>
  )
}

/**
 * **Die TV-Karte: der Termin zuerst** (Daniel, 27.12.2026, Black Fox: Knopf und „ProSieben MAXX live“ waren größer als der Termin und ragten
 * aus der halb breiten Pille). Volle Breite; Datum und Uhrzeit sind die größte Schrift, die Quelle steht als Text da, oben rechts bleibt der
 * Kalenderknopf. Der Livestream ist vor dem Beginn ein kleiner Umriss und erst gefüllt, wenn das Programm die Sendung gerade zeigt.
 */
export function TvKarte({ release, name, farbe, today, tv, dazu = '' }: {
  release: Release
  name: ReactNode
  farbe: string | undefined
  today: string
  tv: TvAngabe | undefined
  /** Weitere Angaben des Termins („Synchro offen“, „Vom Anbieter noch nicht bestätigt.“). */
  dazu?: string
}) {
  const { t } = useLang()
  const zustand = tvZustand(tv)
  const beleg = tvBeleg(release, tv)
  const live = zustand === 'vorbei' ? undefined : liveAdresse(release.sender)
  const gross = grosseZeile(tv, zustand, today, t)
  const klein = [kleineZeile(tv, zustand, t), dazu].filter(Boolean).join(' · ')
  return (
    <div data-pille data-tv-karte={zustand} style={farbe ? ({ '--marke': farbe } as CSSProperties) : undefined} className={`relative w-full min-w-0 rounded-xl py-2 pl-3 pr-2 ${PILLE_FLAECHE(Boolean(farbe))}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {/* Neben dem Kalenderknopf auf 360 px bricht „Läuft gerade“ um und steht dann links unter dem Sender. */}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 text-t4 font-semibold">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="flex shrink-0 items-center" style={farbe ? { color: farbe } : undefined}>
                <AnbieterIcon was={release.sender ?? ''} groesse={18} />
              </span>
              {name}
            </span>
            {zustand === 'laeuft' && <LaeuftGerade />}
          </div>
          {gross && <p data-termin-gross className={`text-t2 font-bold tabular-nums ${zustand === 'vorbei' ? 'text-ak-leise' : 'text-ak-tv'}`}>{gross}</p>}
        </div>
        <MerkenKnopf release={release} today={today} zeile />
      </div>
      {tv?.laeuft && <Fortschritt anteil={tv.laeuft.anteil} />}
      <p className="text-t4 text-ak-leise">
        {klein.length > LANG_AB ? <Tooltip text={klein} seite="oben"><span className="line-clamp-2">{klein}</span></Tooltip> : klein}
        {klein && beleg && ' · '}
        {beleg && (
          <a href={beleg.url} target="_blank" rel="noopener" className={`inline-block underline decoration-ak-rand underline-offset-2 hover:text-ak-text ${TIPPFLAECHE_HOCH}`}>
            {t('kal.laut', { quelle: beleg.name })}
          </a>
        )}
      </p>
      {zustand === 'laeuft' && tv!.text && <p className="text-t4 text-ak-leise">{tv!.text}</p>}
      {live && <LiveLink url={live.url} {...liveText(release, zustand, tv?.termin, today, live.name, t)} laeuft={zustand === 'laeuft'} />}
    </div>
  )
}
