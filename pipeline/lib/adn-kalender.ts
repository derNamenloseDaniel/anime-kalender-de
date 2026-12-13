/**
 * Urteil über einen ADN-Kalenderdurchgang (`fetch-adn.ts`, `kalenderLauf`).
 *
 * Anlass 10.12.2026: Der Kalender meldete seit dem 02.12. „121 Tage geprüft, 0 Folgen mit deutscher Synchro", der Lauf blieb grün,
 * während der Serien-Endpunkt (Archiv `data/adn-raw`) für denselben Zeitraum 29 deutsche Folgen kennt (etwa TOUGEN ANKI Folge 10,
 * 04.12.2026, `languages: ["vostde","vde"]`). Leere des Kalenders ist also nur dann „erreichbar, aber leer", wenn das Archiv nichts
 * Gegenteiliges weiß; sonst ist der Kalender kaputt oder sein Format geändert. Eine Antwort ohne `videos`-Liste zählt nicht als Tag.
 */
import type { AdnVideo } from './adn-folgen.ts'

/** Die Videoliste einer Kalenderantwort — `undefined`, wenn die Form nicht stimmt (kein Objekt oder `videos` keine Liste). */
export function kalenderVideos(body: unknown): AdnVideo[] | undefined {
  if (typeof body !== 'object' || body === null) return undefined
  const videos = (body as { videos?: unknown }).videos
  return Array.isArray(videos) ? (videos as AdnVideo[]) : undefined
}

/** Deutsche Folgen (`vde`) in den Archivdateien mit Erscheinungstag (UTC-Datum) von `von` bis `bis` (jeweils einschließlich). */
export function archivDeutschImFenster(archive: readonly { videos?: readonly AdnVideo[] }[], von: string, bis: string): number {
  let n = 0
  for (const a of archive)
    for (const v of a.videos ?? []) {
      const tag = (v.releaseDate ?? '').slice(0, 10)
      if (v.languages?.includes('vde') && tag >= von && tag <= bis) n++
    }
  return n
}

/** Zählt je Sprachkürzel (`vde`, `vostde`, `vf` …) die Kalendervideos; ein Video ohne `languages` zählt unter „ohne“. Ändert `zaehler`. */
export function sprachenZaehlen(zaehler: Map<string, number>, videos: readonly AdnVideo[]): void {
  for (const v of videos) {
    const kuerzel = v.languages?.length ? v.languages : ['ohne']
    for (const k of kuerzel) zaehler.set(k, (zaehler.get(k) ?? 0) + 1)
  }
}

/** „vf 12, vostf 12“ (nach Anzahl absteigend, gleich nach Kürzel) oder „keine Videos“; zeigt, ob der Kalender die falsche Sprachsicht liefert. */
export function sprachenText(zaehler: ReadonlyMap<string, number>): string {
  if (!zaehler.size) return 'keine Videos'
  return [...zaehler]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .map(([k, n]) => `${k} ${n}`)
    .join(', ')
}

export interface KalenderUrteil {
  /** `true`: lastOk setzen. */
  erfolg: boolean
  /** Meldung für `lastError`, wenn nicht erfolgreich. */
  fehler?: string
}

export function kalenderUrteil(e: { tageOk: number; tageFormfehler: number; serien: number; archivDeutsch: number; sprachen?: string }): KalenderUrteil {
  if (e.tageOk === 0 && e.tageFormfehler > 0) return { erfolg: false, fehler: `Kalenderantwort ohne videos-Liste an ${e.tageFormfehler} Tagen (Format geändert?)` }
  if (e.tageOk === 0) return { erfolg: false, fehler: 'kein einziger Tag abrufbar' }
  if (e.serien > 0) return { erfolg: true }
  if (e.archivDeutsch > 0)
    return { erfolg: false, fehler: `Kalender leer, Archiv kennt ${e.archivDeutsch} deutsche Folgen im Fenster (Kalender kaputt oder Format geändert?)${e.sprachen ? `; Kalender nannte: ${e.sprachen}` : ''}` }
  return { erfolg: true }
}
