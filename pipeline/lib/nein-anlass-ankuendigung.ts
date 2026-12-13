/**
 * **Eine Ankündigung aus einem News-Artikel ist ein Anlass, ein Nein neu zu messen** (13.12.2026, Daniel: „einziger grund wäre eine
 * ankündigung aus news artikel, ein neuer eintrag bei justwatch … oder sonstige echte verdächtigungen“).
 *
 * Quelle: die Anime2You-Auswertung (`data/proposals/anime2you-extraktion.json`, 90 Tage Bestand). Ein Vorschlag wird Anlass, wenn er
 * deutsche Synchro bei einem Streaming-Anbieter nennt und Titel und Anbieter eindeutig sind — dieselben strengen Stufen wie der
 * Auto-Beleg (`synchro-beleg-auswahl.ts`): Zitat bejaht die Synchro (`nenntSynchro`), Anbieter an die Aussage gebunden
 * (`plattformGebunden`), genau ein Katalogtitel gleichen Namens (`ordneTitelZu`), nicht „unsicher“. Ein Tag in der Zukunft ist hier erlaubt:
 * die Ankündigung selbst ist der Anlass, nicht der Start. Ob sie nach dem Nein kam, entscheidet `neinWiedervorlage`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { NeinAnlass } from '../../shared/nein-wiedervorlage.ts'
import { nenntSynchro, ordneTitelZu, plattformGebunden, type KatalogTitel } from './synchro-beleg-auswahl.ts'

/** Der Teil eines gespeicherten Vorschlags, den die Auswahl liest. */
export interface AnkuendigungsVorschlag {
  titel: string
  zitat: string
  sprache: string
  plattform: string | null
  unsicher?: string | null
  artikel: string
  quelle: string
  veroeffentlicht: string
}

/** Anbieter mit Nein-Belegen aus der Erweiterung oder dem Abruf; Disc, TV und Kino tragen kein Nein, das hier neu zu messen wäre. */
const ANBIETER = new Set(['primevideo', 'netflix', 'disneyplus', 'crunchyroll', 'adn'])

/** Die Anlässe aus den Vorschlägen, je Titel und Anbieter einer je Artikel. */
export function ankuendigungsAnlaesse(vorschlaege: AnkuendigungsVorschlag[], katalog: KatalogTitel[]): NeinAnlass[] {
  const raus = new Map<string, NeinAnlass>()
  for (const v of vorschlaege) {
    if (!String(v.sprache ?? '').startsWith('deutsch') || v.unsicher || !v.plattform || !ANBIETER.has(v.plattform)) continue
    if (!nenntSynchro(v.zitat) || !plattformGebunden({ plattform: v.plattform as never, zitat: v.zitat, artikel: v.artikel })) continue
    const t = ordneTitelZu(v.titel, katalog, v.plattform)
    if (typeof t === 'string') continue
    const am = String(v.veroeffentlicht ?? '').slice(0, 10)
    if (!am) continue
    raus.set(`${t.id}|${v.plattform}|${v.quelle}`, { titleId: t.id, platform: v.plattform, am, quelle: 'Anime2You', url: v.quelle })
  }
  return [...raus.values()]
}

const lies = <T>(pfad: string, leer: T): T => (existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as T) : leer)

/** Die Anlässe aus den Dateien unter `wurzel` (Katalog: `titles.json` und `ohne-synchro.json`, wie die Auswertung selbst). */
export function ladeAnkuendigungsAnlaesse(wurzel: string): NeinAnlass[] {
  const bestand = lies<{ vorschlaege?: AnkuendigungsVorschlag[] }>(resolve(wurzel, 'data/proposals/anime2you-extraktion.json'), {})
  if (!bestand.vorschlaege?.length) return []
  const katalog = [
    ...lies<KatalogTitel[]>(resolve(wurzel, 'public/data/titles.json'), []),
    ...lies<KatalogTitel[]>(resolve(wurzel, 'public/data/ohne-synchro.json'), []),
  ]
  return ankuendigungsAnlaesse(bestand.vorschlaege, katalog)
}
