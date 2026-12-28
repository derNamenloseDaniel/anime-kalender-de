import type { Release, StreamLink } from '@shared/types.ts'
import { expandEvents, istErschienen, merkbareTermine } from '@shared/logic.ts'
import { seitenKern } from '@shared/adresse-kern.ts'
import type { Nachleger } from './nachleger.ts'

type Weg = Pick<StreamLink, 'platform' | 'url' | 'zugang' | 'kanal'> & { teilBereich?: StreamLink['teilBereich'] }
const klein = (k: string | undefined): string => (k ?? '').toLowerCase()

/**
 * **Welche Termine zu genau diesem Weg gehören** (Daniel, 22.12.2026, Berserk: Kalenderknopf und Aniverse-Hinweis standen auch an den Kauf-Pillen).
 * Derselbe Anbieter genügt nicht. Es zählt derselbe Kanal oder dieselbe Seite; ein Kanal-Termin gehört nie zu einem Kauf-Weg.
 */
export function termineDesWegs(s: Weg, releases: Release[]): Release[] {
  return releases.filter((r) => {
    if (r.platform !== s.platform || r.releaseType === 'disc' || !imTeil(s.teilBereich, r.schedule?.firstEpisodeNumber)) return false
    const dieselbeSeite = Boolean(s.url && r.platformUrl) && seitenKern(s.url) === seitenKern(r.platformUrl!)
    if (s.zugang === 'kauf') return dieselbeSeite && !r.kanal
    return klein(r.kanal) === klein(s.kanal) || (dieselbeSeite && !s.kanal)
  })
}

/**
 * Termine, die eine eigene Angabe brauchen: der Titel hat keinen Weg bei dem Anbieter, oder der Termin gehört zu keinem davon und steht noch aus
 * (Peter Pan läuft im Prime-Abo und kommt am 24.12. in den Aniverse-Kanal). Ein nur **gemeldeter** Kanal bleibt auch nach dem Starttag:
 * Der Kalender nennt ihn „laut …“, ein Weg dazu ist nicht bestätigt (26.12.2026).
 */
export function termineOhneWeg(termine: Release[], streams: StreamLink[], today: string): Release[] {
  return termine.filter((r) => {
    const wege = streams.filter((s) => s.platform === r.platform)
    const nurGemeldet = Boolean(r.kanal && r.gemeldet && !r.widerlegt)
    return !wege.length || (!wege.some((s) => termineDesWegs(s, [r]).length) && (nurGemeldet || merkbareTermine(r, today).length > 0))
  })
}

/** Der Termin für den Kalenderknopf: der erste, an dem noch etwas aussteht; ohne ihn steht kein Knopf. */
export function terminZumMerken(s: Weg, releases: Release[], today: string): Release | undefined {
  return termineDesWegs(s, releases).find((r) => merkbareTermine(r, today).length > 0)
}

/** Gehört ein Termin ab Folge `von` zu diesem Teilweg? Ohne Teilweg oder ohne Nummer immer (The Mighty Nein: „Fg. 9–16 ab 24.03.“ stand auch an Staffel 1). */
export const imTeil = (teil: StreamLink['teilBereich'], von: number | undefined): boolean => !teil || von === undefined || (von >= teil.von && von <= teil.bis)

const bereich = (r: Release): { from: number; to: number } => {
  const from = r.schedule?.firstEpisodeNumber ?? 1
  return { from, to: from + (r.schedule?.episodeCount ?? 1) - 1 }
}

/** Ein angekündigter Teil des Titels, der auf einmal kommt („Folgen 14–25 ab 24.12.“); ein ganzer Titel (ab Folge 1) ist kein Teil. */
export function kuenftigerTeil(s: Weg, releases: Release[], today: string): { termin: Release; teil: Nachleger } | undefined {
  const termin = termineDesWegs(s, releases)
    .filter((r) => r.releaseType === 'batch' && bereich(r).from > (s.teilBereich?.von ?? 1) && r.schedule!.episodeCount && r.schedule!.firstEpisodeDate! > today)
    .sort((a, b) => a.schedule!.firstEpisodeDate!.localeCompare(b.schedule!.firstEpisodeDate!))[0]
  if (!termin) return undefined
  const { from, to } = bereich(termin)
  const tagGeschaetzt = Boolean(termin.schedule!.estimated)
  return { termin, teil: { platform: termin.platform, von: from, bis: to, date: termin.schedule!.firstEpisodeDate!, geschaetzt: tagGeschaetzt, tagGeschaetzt } }
}

/**
 * Steht ein Teil noch aus, gilt für einen Weg ohne belegte Bereiche nur, was schon erschienen ist — nicht die Folgenzahl des Titels
 * (Berserk bei Aniverse: 13 statt 25). Kommt der letzte Teil, fällt die Einschränkung am selben Tag weg.
 */
export function bereicheAusTeilen(s: Weg & Pick<StreamLink, 'dub' | 'dubRanges'>, releases: Release[], jetzt: Date): StreamLink['dubRanges'] {
  if (s.dubRanges || s.dub !== true) return s.dubRanges
  const teile = termineDesWegs(s, releases)
  if (!teile.length || teile.some((r) => r.releaseType !== 'batch' || !r.schedule?.episodeCount)) return undefined
  const da = teile.filter((r) => expandEvents(r).some((e) => istErschienen(e, jetzt)))
  if (!da.length || da.length === teile.length) return undefined
  return da.map((r) => ({ ...bereich(r), dub: true })).sort((a, b) => a.from - b.from)
}
