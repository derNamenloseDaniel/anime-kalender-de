/**
 * **Fernsehserie mit Sendetakt, aber ohne Eintrag** (N155, 27.12.2026): „ab dem 28. Dezember 2026 jeweils von Montag bis Freitag um 16:50 Uhr“. Aus einer Serie macht
 * die Übernahme nie einen Termin (`tvSerie`), das Programm von tv.de ist gesperrt, und sieben laufende Serien auf ProSieben MAXX und ProSieben FUN fehlten
 * unbemerkt. Welche die tägliche Prüfung nennt, steht hier; die Ausgabe in `check-tv-zeile-ohne-tag-bestand.ts`. Den Eintrag schreibt ein Mensch.
 */
import { addDays } from '../../shared/time.ts'
import type { Release } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { ALTBESTAND_BIS, MELDEN_TAGE, adresse, glatt } from './anime2you-tv-ohne-tag.ts'

/** Serie mit erstem Sendetag und Takt („jeden Montag“); ein Film nennt keinen Takt und wird von selbst ein Termin. */
export const istTvSerieMitTakt = (v: GespeicherterVorschlag): boolean =>
  v.plattform === 'tv' && Boolean(v.sender && v.datum && v.wochentage) && ['start', 'folgen'].includes(v.art)

/** Ein Eintrag desselben Senders nennt den Artikel oder beginnt am selben Tag zur selben Zeit. */
function eingetragen(v: GespeicherterVorschlag, releases: Release[]): boolean {
  const amSender = releases.filter((r) => r.platform === 'tv' && glatt(r.sender) === glatt(v.sender))
  const nenntArtikel = (r: Release): boolean => (r.sources ?? []).some((u) => adresse(u) === adresse(v.quelle))
  const gleicherBeginn = (r: Release): boolean => Boolean(v.uhrzeit) && r.schedule?.firstEpisodeDate === v.datum && r.schedule?.time === v.uhrzeit
  return amSender.some((r) => nenntArtikel(r) || gleicherBeginn(r))
}

/** Neu gelesene Serien mit Takt, die nicht im Kalender stehen; Altbestand und Meldefrist wie bei den Zeilen ohne Tag. */
export const tvSerienOhneEintrag = (vorschlaege: GespeicherterVorschlag[], releases: Release[], heute: string): GespeicherterVorschlag[] =>
  vorschlaege.filter((v) => istTvSerieMitTakt(v) && v.gelesenAm > ALTBESTAND_BIS && v.veroeffentlicht.slice(0, 10) >= addDays(heute, -MELDEN_TAGE) && !eingetragen(v, releases))

export const serienText = (v: GespeicherterVorschlag): string => `${v.artikelId} „${v.titel}“ (${v.sender} ab ${v.datum}, ${v.wochentage})`
