/**
 * **Eine Ankündigung aus einem News-Artikel ist ein Anlass, ein Nein neu zu messen** (13.12.2026, Daniel: „einziger grund wäre eine
 * ankündigung aus news artikel, ein neuer eintrag bei justwatch … oder sonstige echte verdächtigungen“).
 *
 * Quelle: die Anime2You-Auswertung (`data/proposals/anime2you-extraktion.json`, 90 Tage Bestand). Ein Vorschlag wird Anlass, wenn er
 * deutsche Synchro bei einem Streaming-Anbieter nennt und Titel und Anbieter eindeutig sind. Übernommen aus dem Auto-Beleg
 * (`synchro-beleg-auswahl.ts`): Zitat bejaht die Synchro (`nenntSynchro`), Anbieter an die Aussage gebunden (`plattformGebunden`), kein
 * TV/Kino/Disc, keine Warnung außer „steht nur im Artikeltext“, nicht „unsicher“, genau ein Katalogtitel gleichen Namens (`ordneTitelZu`).
 * Anders als dort: die Art `ankuendigung` zählt mit (sie ist genau der Anlass), und ein Tag in der Zukunft ist erlaubt (die Ankündigung
 * ist der Anlass, nicht der Start). Abgang, Pause, Rhythmus, Aktion kündigen keinen deutschen Ton an (Prüfer PR 6780: sonst behauptete der
 * Satz im Kasten etwas, das der Artikel nicht sagt). Ob die Ankündigung nach dem Nein kam, entscheidet `neinWiedervorlage`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { NeinAnlass } from '../../shared/nein-wiedervorlage.ts'
import { ANBIETER_NUR_IM_ARTIKEL } from './anime2you-abgleich.ts'
import { nenntSynchro, ordneTitelZu, plattformGebunden, type KatalogTitel } from './synchro-beleg-auswahl.ts'

/** Arten, die deutschen Ton bei einem Anbieter ankündigen oder melden. */
const ARTEN = new Set(['start', 'folgen', 'sprachfassung', 'ankuendigung'])
const KEIN_STREAM = new Set(['tv', 'kino', 'disc'])

/** Der Teil eines gespeicherten Vorschlags, den die Auswahl liest. */
export interface AnkuendigungsVorschlag {
  titel: string
  zitat: string
  sprache: string
  plattform: string | null
  art: string
  warnungen?: string[]
  unsicher?: string | null
  artikel: string
  quelle: string
  veroeffentlicht: string
}

/**
 * Die Anlässe aus den Vorschlägen, je Titel und Anbieter einer je Artikel. Kein Filter nach Anbieter: ein Anlass wirkt nur dort,
 * wo derselbe Titel beim selben Anbieter ein Nein trägt, und ein Anbieter ohne Namen im Zitat oder Artikeltitel ist nie gebunden.
 */
export function ankuendigungsAnlaesse(vorschlaege: AnkuendigungsVorschlag[], katalog: KatalogTitel[]): NeinAnlass[] {
  const raus = new Map<string, NeinAnlass>()
  for (const v of vorschlaege) {
    if (!String(v.sprache ?? '').startsWith('deutsch') || v.unsicher || !v.plattform) continue
    if (!ARTEN.has(v.art) || KEIN_STREAM.has(v.plattform)) continue
    if ((v.warnungen ?? []).some((w) => !ANBIETER_NUR_IM_ARTIKEL.test(w))) continue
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
