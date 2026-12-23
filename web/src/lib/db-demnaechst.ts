/**
 * „Demnächst“ nach Erscheinungsart (Issue 7902, Variante B): die Regel für den Bereich. Rein, ohne Oberfläche.
 */
import type { Release, Title } from '@shared/types.ts'
import { titelSynchroAngekuendigt } from '@shared/ankuendigung.ts'
import { releaseStatus } from '@shared/logic.ts'

/** `offen`: Termin ohne erkennbaren Ort; `angekuendigt`: Synchro angekündigt, ohne Termin. */
export type Bereich = 'stream' | 'kino' | 'disc' | 'tv' | 'offen' | 'angekuendigt'

/** Feste Reihenfolge der Bereiche; leere fallen weg. */
export const BEREICHE: readonly Bereich[] = ['stream', 'kino', 'disc', 'tv', 'offen', 'angekuendigt']

const startVon = (r: Release): string => r.schedule?.firstEpisodeDate ?? ''

/** Die Erscheinungsart eines Termins. */
export function artVon(r: Pick<Release, 'platform' | 'releaseType'>): Bereich {
  if (r.platform === 'kino') return 'kino'
  if (r.platform === 'tv') return 'tv'
  if (r.platform === 'disc' || r.releaseType === 'disc') return 'disc'
  return 'stream'
}

/** Am selben Tag: Stream vor Kino vor Disc vor Fernsehen. */
const RANG: readonly Bereich[] = ['stream', 'kino', 'disc', 'tv']

/**
 * Die Termine, die sagen, wo der Titel am Tag `ab` erscheint; nennt keiner den Tag (Datum aus der Erstausgabe), die des frühesten kommenden.
 * Ein Stream ohne Datum zählt nicht, so führt Stream ohne Datum plus Disc mit Datum zu „Disc“.
 */
function termineDesTags(releases: Release[], ab: string | undefined, today: string): Release[] {
  const gueltig = releases.filter((r) => startVon(r) && releaseStatus(r, today) !== 'unbekannt')
  const amTag = gueltig.filter((r) => startVon(r) === ab)
  if (amTag.length) return amTag
  const kommend = gueltig.filter((r) => startVon(r) > today).sort((a, b) => startVon(a).localeCompare(startVon(b)))
  return kommend.filter((r) => startVon(r) === startVon(kommend[0]!))
}

/** Wo erscheint der Titel am Tag `ab`? Ohne jeden Termin bleibt der Ort offen. */
export function erscheinungsArt(releases: Release[], ab: string | undefined, today: string): { art: Bereich; auchDisc: boolean } {
  const arten = new Set(termineDesTags(releases, ab, today).map(artVon))
  const art = RANG.find((a) => arten.has(a)) ?? 'offen'
  return { art, auchDisc: art === 'stream' && arten.has('disc') }
}

/** Eine Ankündigung zählt nur mit Quelle, die eine deutsche Fassung nennt (`angekuendigt`, nicht `offen`). */
export function angekuendigtMitQuelle(t: Title): boolean {
  if (!titelSynchroAngekuendigt(t)) return false
  return Boolean(t.synchroAnkuendigung?.quelle) || (t.ankuendigung?.synchro === 'angekuendigt' && t.ankuendigung.quellen.length > 0)
}

/** „07.11.“; liegt der Tag in einem anderen Jahr als heute, „06.01.27“. */
export function datumKurz(ab: string, today: string): string {
  const tag = `${ab.slice(8, 10)}.${ab.slice(5, 7)}.`
  return ab.slice(0, 4) === today.slice(0, 4) ? tag : `${tag}${ab.slice(2, 4)}`
}

/** Das Abzeichen im Cover: groß das Datum oder der Zeitraum (mit „+ Disc“), klein die Staffel; ohne Datum steht die Staffel groß. */
export function abzeichenVon(e: { ab?: string; zeitraum?: string; staffel?: string; auchDisc?: boolean }, today: string): { haupt: string; klein?: string } | undefined {
  const wann = e.ab ? datumKurz(e.ab, today) : e.zeitraum
  if (wann) return { haupt: e.auchDisc ? `${wann} + Disc` : wann, ...(e.staffel && { klein: e.staffel }) }
  return e.staffel ? { haupt: e.staffel } : undefined
}
