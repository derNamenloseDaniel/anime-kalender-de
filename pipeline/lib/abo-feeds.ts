/**
 * Welche Plattform-Kalender es gibt: eine Quelle für den Datenbau (`bau/14-ics.ts`), den Seitenbau und den Link-Wächter.
 * Ein Abo lebt monatelang; eine Datei, die nach einer ruhigen Woche verschwindet, wirft manches Kalender-Programm hinaus
 * (N59, 25.12.2026). Darum hat jede bekannte Plattform immer eine Datei, notfalls ohne Termin, dazu jede, die die
 * Abo-Seite anbietet (`meta.platforms`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildIcs } from '../../shared/ics.ts'
import { anbieterName, PLATFORMS, type PlatformId } from '../../shared/types.ts'

export function feedPlattformen(angeboten: readonly PlatformId[]): PlatformId[] {
  const bekannt = (Object.keys(PLATFORMS) as PlatformId[]).filter((p) => p !== 'unbekannt')
  return [...new Set([...bekannt, ...angeboten])]
}

export const plattformFeed = (platform: PlatformId): string => `platform-${platform}.ics`
export const plattformKalender = (platform: PlatformId): string => `Anime-Kalender DE – ${anbieterName(platform)}`

/**
 * Seitenbau: Die ausgelieferten Daten können älter sein als die Regel oben. Was in `<datenOrdner>/feeds/` fehlt, entsteht als
 * leerer Kalender; vorhandene Dateien bleiben unberührt. Muss vor den Inhalts-Kennungen laufen (`tools/vite-kennungen.ts`),
 * sonst nennt `meta.json` für `feeds/` eine andere Kennung als die ausgelieferten Dateien. Liefert die Zahl der neuen Dateien.
 */
export function ergaenzeFeeds(datenOrdner: string): number {
  const meta = join(datenOrdner, 'meta.json')
  const angeboten = existsSync(meta) ? ((JSON.parse(readFileSync(meta, 'utf8')) as { platforms?: PlatformId[] }).platforms ?? []) : []
  const ordner = join(datenOrdner, 'feeds')
  mkdirSync(ordner, { recursive: true })
  const fehlend = feedPlattformen(angeboten).filter((p) => !existsSync(join(ordner, plattformFeed(p))))
  for (const p of fehlend) writeFileSync(join(ordner, plattformFeed(p)), buildIcs([], { abo: true, calendarName: plattformKalender(p) }))
  return fehlend.length
}
