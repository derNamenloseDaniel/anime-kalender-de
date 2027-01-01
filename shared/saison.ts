import type { Release, StreamLink, Title } from './types.ts'
import { anbieterBelegtKanal } from './kanal-anbieter.ts'
import { FOLGE, type Saison, type SaisonTag } from './saison-tag.ts'

export { gleicheSaison, saisonVon, type Saison, type SaisonTag } from './saison-tag.ts'

export const SAISON_NAME: Record<Saison, string> = { WINTER: 'Winter', SPRING: 'Frühling', SUMMER: 'Sommer', FALL: 'Herbst' }

/** Die Saison davor (`-1`) oder danach (`+1`). */
export function versetzt(s: SaisonTag, schritt: -1 | 1): SaisonTag {
  const nr = FOLGE.indexOf(s.saison) + schritt
  return nr < 0 ? { jahr: s.jahr - 1, saison: 'FALL' } : nr > 3 ? { jahr: s.jahr + 1, saison: 'WINTER' } : { jahr: s.jahr, saison: FOLGE[nr]! }
}

export const saisonText = (s: SaisonTag): string => `${SAISON_NAME[s.saison]} ${s.jahr}`

/** Erster und letzter Tag der Saison als `JJJJ-MM-TT`. */
export function saisonZeitraum(s: SaisonTag): [string, string] {
  const von = FOLGE.indexOf(s.saison) * 3 + 1
  const tag = (m: number) => String(m).padStart(2, '0')
  return [`${s.jahr}-${tag(von)}-01`, `${s.jahr}-${tag(von + 2)}-31`]
}

/** Fernseh- und Web-Serien — Filme, OVAs und Specials gehören nicht in den Saison-Überblick. */
export const istSerie = (format: string | undefined): boolean => format === 'TV' || format === 'ONA'

/** Der erste Termin je Titel und ob er geschätzt ist. */
export function ersterTermin(releases: Release[] | undefined): { datum: string; geschaetzt: boolean } | undefined {
  const liste = (releases ?? []).flatMap((r) => (r.schedule?.firstEpisodeDate ? [{ datum: r.schedule.firstEpisodeDate, geschaetzt: Boolean(r.schedule.estimated) }] : []))
  return liste.sort((a, b) => a.datum.localeCompare(b.datum))[0]
}

/** Deutsch belegt: Weg mit Tonspur-Beleg, Erstausgabe mit Synchro oder Sprecherliste. Ein nur abgeleiteter Weg (`dubAbgeleitet`: Joyn pauschal, Prime-Kanal erbt) zählt nicht; den Kanal trägt der belegte Anbieter-Weg desselben Titels (`istLautAnbieter`). */
export const hatDeutsch = (t: Pick<Title, 'streams' | 'deErstausgabe' | 'hasVoices'>): boolean =>
  Boolean((t.streams ?? []).some((s) => s.dub === true && !s.dubAbgeleitet) || t.deErstausgabe?.synchro || t.hasVoices)

/** Der erste **deutsche** Termin: ohne belegtes Deutsch zählt kein Termin ohne Sprachangabe (`sprache`: Synchro offen oder nur erwartet) — die Saison sagte sonst „Auf Deutsch“, wo der Kalender „Synchro offen“ sagt. */
export const deutscherTermin = (t: Pick<Title, 'streams' | 'deErstausgabe' | 'hasVoices'>, releases: Release[] | undefined): ReturnType<typeof ersterTermin> =>
  ersterTermin(hatDeutsch(t) ? releases : releases?.filter((r) => !r.sprache))

/** Ein Tonspur-Weg, dessen Deutsch nur abgeleitet ist (Joyn pauschal, Prime-Kanal erbt ohne belegten Anbieter-Weg im Titel): „Deutsch laut Anbieter“. Belegt der Anbieter-Weg sein Ja, zeigt der Kanal „Deutsch“ wie er (`anbieterBelegtKanal`). Pille und Chip fragen hier. Ein Termin belegt die Tonspur nicht; nennt ein Artikel die Sprache, wird er als Handbeleg geführt (`data/dub-confirmed.yaml`), und der Weg trägt kein `dubAbgeleitet` mehr. */
export const istLautAnbieter = (s: Pick<StreamLink, 'dub' | 'dubAbgeleitet'> & Partial<Pick<StreamLink, 'platform' | 'kanal' | 'kanaele' | 'imPrimeAbo'>>, streams: StreamLink[]): boolean =>
  s.dub === true && Boolean(s.dubAbgeleitet) && !(s.dubAbgeleitet === 'kanal-erbt' && anbieterBelegtKanal(s, streams))
