/**
 * **TV-Zeile mit Sender und Uhrzeit, aber ohne Tag, bleibt nicht still liegen** (N135): Sie wird nie ein Termin (`unbelastbar: kein Tag im Zitat`), und
 * die Lesung meldete das niemandem. Welche Zeilen die tägliche Prüfung nennt, steht hier; die Ausgabe in `check-tv-zeile-ohne-tag-bestand.ts`.
 */
import { addDays } from '../../shared/time.ts'
import type { Release } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'

/** Was bis zu diesem Tag gelesen war, ist Altbestand: am 27.12.2026 einmal gezählt und durchgesehen, nicht täglich neu gemeldet. */
export const ALTBESTAND_BIS = '2026-12-27'
/** So lange nach der Meldung wird die Zeile genannt; danach ist die Sendung vorbei. */
export const MELDEN_TAGE = 30

export const glatt = (s: string | undefined | null): string => (s ?? '').toLowerCase().replace(/[^\p{L}\d]+/gu, '')
export const adresse = (url: string): string => url.replace(/\/$/, '')

/** Eine Programmzeile ohne Tag. Mit `wochentage` ist sie ein Wochenplatz (TV-Guide), dem kein Tag fehlt. */
export const istTvZeileOhneTag = (v: GespeicherterVorschlag): boolean =>
  v.plattform === 'tv' && Boolean(v.sender && v.uhrzeit) && !v.datum && !v.wochentage && (v.art === 'start' || v.art === 'folgen')

/** Ein Eintrag mit diesem Artikel, Sender und dieser Uhrzeit hat den Fund erledigt (Handeintrag). */
const nachgetragen = (v: GespeicherterVorschlag, releases: Release[]): boolean =>
  releases.some((r) => r.platform === 'tv' && r.schedule?.time === v.uhrzeit && glatt(r.sender) === glatt(v.sender) && (r.sources ?? []).some((u) => adresse(u) === adresse(v.quelle)))

export function tvZeilenOhneTag(vorschlaege: GespeicherterVorschlag[], releases: Release[], heute: string): { neu: GespeicherterVorschlag[]; alt: number } {
  const alle = vorschlaege.filter(istTvZeileOhneTag)
  const neu = alle.filter((v) => v.gelesenAm > ALTBESTAND_BIS && v.veroeffentlicht.slice(0, 10) >= addDays(heute, -MELDEN_TAGE) && !nachgetragen(v, releases))
  return { neu, alt: alle.filter((v) => v.gelesenAm <= ALTBESTAND_BIS).length }
}

export const fundText = (v: GespeicherterVorschlag): string => `${v.artikelId} „${v.titel}“ (${v.sender} ${v.uhrzeit})`
