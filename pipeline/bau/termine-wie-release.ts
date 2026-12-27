import type { Release, ReleaseEvent } from '../../shared/types.ts'

/**
 * **Ein Termin trägt die Plattform seines Release** (27.12.2026, Gunslinger Girl Il Teatrino 3231, Peter Pan 1638). Die Termine entstehen in
 * Phase 10 als Kopie; der Abschluss (Phase 11) stellt danach Releases ohne eigene Webseite auf Prime um (`aniverse-wird-kanal.ts`). Der Kalender
 * zeigte deshalb Aniverse, das Panel Prime. Ändert die Termine an Ort und Stelle und gibt ihre Kennungen zurück; die Kennung selbst bleibt.
 */
export function richteTermineNachRelease(events: ReleaseEvent[], releases: Release[]): string[] {
  const plattform = new Map(releases.map((r) => [r.slug, r.platform]))
  const gerichtet: string[] = []
  for (const e of events) {
    const soll = plattform.get(e.releaseSlug)
    if (!soll || soll === e.platform) continue
    e.platform = soll
    gerichtet.push(e.id)
  }
  return gerichtet
}
