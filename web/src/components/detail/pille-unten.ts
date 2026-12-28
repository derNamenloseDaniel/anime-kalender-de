import type { Release, StreamLink, Title } from '@shared/types.ts'
import { formatDate } from '@shared/time.ts'
import type { Translate } from '../../lib/i18n.tsx'
import { seitDatumFuerPille, termineDerFolgen } from './chips-regeln.ts'
import { streamStatus } from './legende-zeilen.ts'
import { abBlasenAngabe, seitAbText } from './seit-datum.ts'
import type { AbAngabe } from './pille.tsx'
import { teilAngaben } from './wege-falten.ts'

/** Nennt die Folgenangabe („Fg. 1 ab 05.11.“, Joyn) den künftigen Tag schon, entfällt das „ab 05.11.2026“: die Folgenangabe ist die genauere Aussage. Sie trägt kein Jahr; nur ein Datum nach `today` kann ihr Starttag sein (Jahreswechsel). */
export function seitOhneDoppelung(datum: string | undefined, folgenAngabe: string, today: string): string | undefined {
  return datum && datum > today && folgenAngabe.includes(`ab ${formatDate(datum).slice(0, 6)}`) ? undefined : datum
}

export type PilleEingabe = {
  title: Title
  s: StreamLink
  releases: Release[]
  folgenAngabe: string
  today: string
  t: Translate
  staffelAngabe?: string
  /** Text des Abzeichens „Fg. 4 ab 28.11.“ (`pille-naechste-folge.tsx`): nennt es den Tag, entfällt das „ab …“ der Zeile. */
  abzeichen?: string
}

/** Seit wann der Anbieter den Weg führt (belegter Termin), sofern weder Kasten noch Folgenangabe den Tag schon nennen. */
function seitDerPille({ title, s, releases, folgenAngabe, today, staffelAngabe, abzeichen }: PilleEingabe): string | undefined {
  const seitReleases = termineDerFolgen(s.dubRanges, staffelAngabe ? releases.filter((r) => (r.schedule?.firstEpisodeNumber ?? 1) <= 1) : releases, title.episodes)
  return seitOhneDoppelung(seitDatumFuerPille(title, s.platform, seitReleases, s.kanal), `${staffelAngabe ?? folgenAngabe} ${(abzeichen ?? '').replace('≈ ', '')}`, today)
}

/** Ein Weg ohne deutsche Fassung mit künftigem Beginn trägt „ab …“ als Abzeichen oben rechts statt in der Zeile (`AbBlase`). Termine nur im Originalton liefern kein Datum (`seitDatumVon`), darum ändert der Termine-Parameter von `streamStatus` hier die Ausgabe nie. */
export function pilleAb(e: PilleEingabe): AbAngabe | undefined {
  return streamStatus(e.title, e.s, e.releases) === 'offen' ? abBlasenAngabe(seitDerPille(e), e.today, e.t) : undefined
}

/**
 * Die zweite Zeile einer Stream-Pille: Folgen, Stand der JustWatch-Angabe, Teilbereich, seit wann der Anbieter es führt; leer, wenn nichts davon gilt.
 * Mit `staffelAngabe` zählt die Zeile in Staffeln; ein Termin, der mitten im Titel beginnt (Horizonte Staffel 4 ab Folge 137), ist dann kein
 * „seit“ des ganzen Wegs — er steht schon als „Staffel 4 Fg. 1“ da.
 */
export function pilleUnten(e: PilleEingabe): string | undefined {
  const { title, s, releases, folgenAngabe, today, t, staffelAngabe } = e
  return (
    [
      staffelAngabe ?? folgenAngabe,
      streamStatus(title, s, releases) === 'justwatch' ? t('detail.standJw', { datum: formatDate(s.dubStand!) }) : '',
      s.teilBereich ? teilAngaben(title, s.teilBereich, t, folgenAngabe).unten : '',
      pilleAb(e) ? '' : seitAbText(seitDerPille(e), today, t),
    ]
      .filter(Boolean)
      /* Beginnt eine spätere Angabe schon damit („Staffel 1“, „Staffel 1 · Flg. 1–8“), steht sie nicht zweimal. */
      .filter((x, i, alle) => !alle.slice(i + 1).some((y) => y!.startsWith(`${x} `)))
      .join(' · ') || undefined
  )
}

/** Zweite Zeile und Abzeichen einer Stream-Pille in einem Aufruf (`anbieterPillen`). */
export function pillenAngaben(e: PilleEingabe): { unten: string | undefined; ab: AbAngabe | undefined } {
  return { unten: pilleUnten(e), ab: pilleAb(e) }
}
