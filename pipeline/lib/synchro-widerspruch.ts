import type { Title } from '../../shared/types.ts'
import { spaetesterTag } from './start-tag.ts'

/** Marken, die „deutsche Fassung vorhanden“ heißen: `d` vertont, `c` abgebrochen (trotzdem teilweise vertont). `p` (geplant) belegt noch nichts. */
const DEUTSCH_MARKEN = new Set(['d', 'c'])

export interface SynchroBelege {
  /** aniSearch-Kennung → Marke (`data/anisearch-dub-ids.json`; Schlüssel sind aniSearch-Kennungen, nicht Titel-Kennungen). */
  nachAnisearch: Record<string, string>
  /** Titel-Kennung → Marke (`data/anisearch-dubs.json` samt Brücke, `dubsNachTitel`). */
  nachTitel: Record<string, string>
  /** Titel-Kennungen mit Handbeleg `dub: true`. */
  handJa: ReadonlySet<number>
}

/** Die Belege samt Heute (`shared/time.ts`): Ein Titel, dessen japanischer Start noch aussteht, bleibt hinter dem Toggle (`startAussteht`). */
export type WiderspruchBelege = SynchroBelege & { heute: string }

/**
 * Der japanische Start liegt noch vor uns: Die Ankündigung bleibt hinter dem Toggle „ohne deutsche Synchro“ (Daniel, 15.08.2026, `bau/hinter-toggle.ts`),
 * auch wenn aniSearch schon `d` führt (The One Piece, Netflix 02.2027, 05.12.2026). Eine Regel für die Auslieferungs-Invariante DD-06 und die Bestandswache;
 * `jpStart` trägt der Katalogtitel, `jpStartTag` der aus dem Hauptbestand nachgetragene.
 * Kennt die Quelle nur Monat oder Jahr, steht der Start bis zu deren Ende aus, wie im Bau (`isoDate`): Sonst bräche der Bau am Ersten des Monats an einem Titel
 * ab, den er selbst zurücklegt (213131: „2027-04“). Sagt AniList, dass der Titel läuft oder fertig ist, gilt der Aufschub nicht.
 */
export function startAussteht(t: Pick<Title, 'jpStart' | 'jpStartTag' | 'jpStatus'>, heute: string): boolean {
  const start = t.jpStart ?? t.jpStartTag
  if (!start) return false
  const begonnen = !!t.jpStatus && t.jpStatus !== 'NOT_YET_RELEASED'
  return (begonnen ? start : spaetesterTag(start)) > heute
}

/** Der Grund, warum der Titel Synchro haben müsste, oder `undefined`. */
export function synchroBeleg(t: Pick<Title, 'id' | 'anisearchId'>, b: SynchroBelege): string | undefined {
  const marke = b.nachTitel[String(t.id)] ?? (t.anisearchId ? b.nachAnisearch[String(t.anisearchId)] : undefined)
  if (marke && DEUTSCH_MARKEN.has(marke)) return `aniSearch-Marke „${marke}“`
  if (b.handJa.has(t.id)) return 'Handbeleg dub: true'
  return undefined
}

/** Titel hinter dem Toggle „ohne deutsche Synchro“, für die ein Beleg Synchro sagt (ausgenommen: der Start steht aus). */
export function widerspruechlich(ohneSynchro: Title[], b: WiderspruchBelege): { titel: Title; grund: string }[] {
  return ohneSynchro.flatMap((titel) => {
    if (startAussteht(titel, b.heute)) return []
    const grund = synchroBeleg(titel, b)
    return grund ? [{ titel, grund }] : []
  })
}

export function widerspruchText(t: Title, grund: string): string {
  const name = t.titleDe ?? t.titleEn ?? t.titleRomaji ?? ''
  return `${name} (Titel ${t.id}, aniSearch ${t.anisearchId ?? '-'}) steht in ohne-synchro.json, obwohl ${grund} Synchro belegt. `
    + 'Zu tun: Bindung Titel↔aniSearch in data/ prüfen (fehlende oder doppelte Kennung, MAL-/AniList-Dublette) oder den Handbeleg widerrufen; nicht den Titel ausblenden.'
}
