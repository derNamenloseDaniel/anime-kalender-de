import { bereicheMitFolgen, ergaenzteFolgen } from '@shared/logic.ts'
import type { Release, StreamLink, Title } from '@shared/types.ts'
import type { WegMitHerkunft } from './folgen-spanne.ts'
import { streamsMitKanalBestand } from './prime-kanal.ts'
import { bereicheAusTeilen } from './weg-termine.ts'

/** Ergänzt die belegten Bereiche eines Wegs um den Wochenplan und merkt sich, welche Folgen ergänzt (nicht belegt) sind. */
function wegMitTermin(s: StreamLink, releases: Release[], titelFolgen: number | undefined, jetzt: Date): WegMitHerkunft {
  const neu = ergaenzteFolgen(s.dubRanges, releases, s.platform, jetzt, titelFolgen)
  if (!neu.length || !s.dubRanges) return s
  return { ...s, dubRanges: bereicheMitFolgen(s.dubRanges, neu), ergaenzteFolgen: neu }
}

/**
 * **Belegte Bereiche plus erschienene Folgen des deutschen Wochenplans** (25.09.2026,
 * `bereicheMitTermin`): Sonst zählte das Panel bei einer laufenden Serie nur den Beleg vom
 * Prüftag — „10 von 12" neben „Ep 12/12" in der Woche (Vom Landei zum Schwertheiligen II).
 * Die ergänzten Folgen bleiben am Weg vermerkt (`ergaenzteFolgen`), damit die Pille sie als
 * abgeleitet kennzeichnen kann. Danach übernehmen Prime-Kanal-Wege den weiteren
 * Crunchyroll-Stand (`prime-kanal.ts`).
 */
export function titelMitTerminBereichen(titel: Title | undefined, releases: Release[], jetzt: Date = new Date()): Title | undefined {
  if (!titel?.streams?.length) return titel
  const streams = titel.streams.map((s) => {
    const dubRanges = bereicheAusTeilen(s, releases, jetzt)
    return dubRanges === s.dubRanges ? s : { ...s, dubRanges }
  })
  const mitTermin = releases.some((r) => r.releaseType === 'weekly')
    ? streams.map((s) => wegMitTermin(s, releases, titel.episodes, jetzt))
    : streams
  return { ...titel, streams: streamsMitKanalBestand(mitTermin, releases, jetzt) }
}

/** Die Bereichs-Helfer liegen in `shared/`, damit die Pipeline sie ohne Web-Code nutzt. */
export { deutscheBereicheDerWege, folgeIstDeutsch } from '@shared/folgen-flagge.ts'
