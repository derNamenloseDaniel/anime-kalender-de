/** Seiten-Detektiv, Rundgang vom 22.12.2026: Kalender-Abo (ICS) und News gegen den Kalender (DD-42, DD-43). */
import { buildIcs } from '../../shared/ics.ts'
import type { NewsMeldung } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { sichtVon } from './seite-sicht.ts'

/** Ein Eintrag einer Kalenderdatei: Beginn und Zeile, wie die Kalender-App sie zeigt. */
export interface AboEintrag { start: string; zeile: string }

/** Die Einträge einer ICS-Datei je Kennung; gefaltete Zeilen (RFC 5545 §3.1) werden zuerst zusammengesetzt. */
export function aboEintraege(ics: string): Map<string, AboEintrag> {
  const je = new Map<string, AboEintrag>()
  for (const block of ics.replaceAll('\r\n ', '').split('BEGIN:VEVENT\r\n').slice(1)) {
    const felder = new Map(block.split('\r\n').map((z): [string, string] => [z.split(/[:;]/, 1)[0]!, z.slice(z.indexOf(':') + 1)]))
    je.set(felder.get('UID') ?? '', { start: felder.get('DTSTART') ?? '', zeile: felder.get('SUMMARY') ?? '' })
  }
  return je
}

const zeigt = (e: AboEintrag | undefined): string => (e ? `„${e.zeile}“ (${e.start})` : 'nichts')

/**
 * DD-42: Der Sammelfeed (`feeds/all.ics`) zeigt einen Termin anders als der Kalender, gar nicht oder zu viel. Das Soll baut `buildIcs` aus den Terminen des Kalenders.
 * Fehlen darf nur, was der Feed bewusst weglässt: Termine vor dem ältesten Eintrag des Feeds (Rückblick einer Woche, `pipeline/bau/14-ics.ts`).
 */
export function aboGegenKalender(b: Bestand): Regel {
  const ist = aboEintraege(b.aboFeed ?? '')
  const events = sichtVon(b).events
  const alle = aboEintraege(buildIcs(events))
  const abHeute = aboEintraege(buildIcs(events.filter((e) => e.date >= b.heute)))
  const kennungen = new Set([...ist.keys(), ...(b.aboFeed ? abHeute.keys() : [])])
  const treffer: Treffer[] = []
  for (const k of kennungen) {
    const [feed, kalender] = [ist.get(k), alle.get(k)]
    if (feed && kalender && feed.start === kalender.start && feed.zeile === kalender.zeile) continue
    treffer.push({ schluessel: k, text: `${k}: Abo zeigt ${zeigt(feed)}, Kalender ${zeigt(kalender)}` })
  }
  return regel('DD-42', 'Kalender-Abo weicht vom Kalender ab', 'Wer das Abo hat, sieht einen anderen Tag, eine andere Folge oder gar keinen Termin', kennungen.size, treffer)
}

const MIT_TERMIN = new Set<NewsMeldung['art']>(['angekuendigt', 'disc', 'kino'])

/** DD-43: Eine gültige Ankündigung in den News nennt einen anderen Tag als der Termin, auf den sie zeigt. Abgelöste und zurückgezogene Meldungen stehen durchgestrichen da und zählen nicht. */
export function newsGegenKalender(b: Bestand): Regel {
  const jeSlug = new Map(sichtVon(b).releases.map((r) => [r.slug, r]))
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of b.news) for (const m of e.meldungen) {
    const r = m.release ? jeSlug.get(m.release) : undefined
    if (!r || !m.datum || !MIT_TERMIN.has(m.art) || m.ersetzt || m.zurueckgezogen) continue
    geprueft++
    const tag = m.datum.slice(0, 10)
    if (tag !== r.schedule.firstEpisodeDate) treffer.push({ schluessel: `${r.slug}|${tag}`, text: `${e.titel}: News vom ${e.am} nennen ${tag}, der Kalender ${r.schedule.firstEpisodeDate} (${r.slug})`, ort: `/t/${e.slug}/` })
  }
  return regel('DD-43', 'News und Kalender nennen verschiedene Tage', 'Angekündigter Starttag in den News ist überholt, ohne durchgestrichen zu sein', geprueft, treffer)
}
