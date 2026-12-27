/**
 * **Ein belegter Termin, den nur eine Warnung sperrt, bleibt nicht still liegen** (N151): Widersprechen sich zwei Artikel in der Uhrzeit oder Datum und
 * Wochentag im Zitat, entsteht kein Termin (`unbelastbar`), gezählt nur im Bauprotokoll. Welche davon die tägliche Prüfung nennt, steht hier; die
 * Ausgabe in `check-anime2you-gesperrt-bestand.ts`.
 */
import type { Release } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { unbelastbar } from './anime2you-uebernahme.ts'

const glatt = (s: string | undefined | null): string => (s ?? '').toLowerCase().replace(/[^\p{L}\d]+/gu, '')
const adresse = (url: string): string => url.replace(/\/$/, '')

/** Ein Termin am selben Tag und Weg mit diesem Artikel oder diesem Namen hat den Fund erledigt, gleich welche der beiden Uhrzeiten er nennt. */
const eingetragen = (v: GespeicherterVorschlag, releases: Release[]): boolean =>
  releases.some(
    (r) =>
      r.platform === v.plattform &&
      r.schedule?.firstEpisodeDate === v.datum &&
      (v.plattform !== 'tv' || glatt(r.sender) === glatt(v.sender)) &&
      (glatt(r.name).includes(glatt(v.titel)) || (r.sources ?? []).some((u) => adresse(u) === adresse(v.quelle))),
  )

/** Allein die Warnung hält ihn auf: ohne sie wäre der Vorschlag belastbar. */
const nurWarnungSperrt = (v: GespeicherterVorschlag): boolean => unbelastbar(v) !== undefined && unbelastbar({ ...v, warnungen: [] }) === undefined

/** Gesperrte Vorschläge ab heute, die noch keinen Termin haben. */
export const gesperrteTermine = (vorschlaege: GespeicherterVorschlag[], releases: Release[], heute: string): GespeicherterVorschlag[] =>
  vorschlaege.filter((v) => v.datum !== null && v.datum >= heute && nurWarnungSperrt(v) && !eingetragen(v, releases))

export const gesperrtText = (v: GespeicherterVorschlag): string =>
  `${v.artikelId} „${v.titel}“ (${v.sender ?? v.plattform} ${v.datum}${v.uhrzeit ? ` ${v.uhrzeit}` : ''}: ${v.warnungen.filter((w) => !w.includes('steht nur im Artikeltext')).join('; ')})`
