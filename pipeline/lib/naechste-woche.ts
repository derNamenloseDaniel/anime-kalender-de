/**
 * **Die Woche danach, damit der Kalender auch montags früh aus seiner Startdatei startet** (28.12.2026). `woche-kacheln.json` trägt die Woche des letzten Bestandsbaus.
 * Von Montag 0 Uhr bis zum nächsten Bau mit Deploy passte sie nicht, und jeder Besucher lud die vollen Dateien (692 statt 172 KB bis zur ersten Karte).
 * Der Seitenbau schneidet die Folgewoche deshalb selbst aus den vollen Dateien, mit denselben Funktionen wie der Datenbau, und teilt sie wie die laufende.
 * An jedem Tag, nicht nur sonntags: Steht die Auslieferung einmal länger, trägt der letzte Stand trotzdem in die neue Woche.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { addDays } from '../../shared/time.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { baueWochenDatei, type WochenDatei } from '../../shared/wochen-datei.ts'
import { KACHEL_DATEI, baueKachelDatei } from '../../shared/wochen-kacheln.ts'
import { packeKachel } from '../../shared/wochen-packen.ts'
import { NAECHSTE_WOCHE } from '../../shared/wochen-teil.ts'
import { pruefePackform } from './packform-pruefen.ts'
import { teileWoche, type WochenTeilung } from './wochen-teilen.ts'

/** Schreibt die Teile der Folgewoche in einen übersetzten Datenordner; ohne Kachel-Datei oder ohne die vollen Dateien keine. Kein Blick auf die Uhr: Derselbe Stand ergibt denselben Bau. */
export function ergaenzeNaechsteWoche(datenOrdner: string): WochenTeilung | undefined {
  const pfad = (name: string) => join(datenOrdner, `${name}.json`)
  if (![KACHEL_DATEI, 'titles-core', 'releases', 'events'].every((n) => existsSync(pfad(n)))) return undefined
  const lies = <T>(name: string): T => JSON.parse(readFileSync(pfad(name), 'utf8')) as T
  const montag = addDays(lies<WochenDatei>(KACHEL_DATEI).bis, 1)
  const woche = baueKachelDatei(baueWochenDatei(montag, lies<Title[]>('titles-core'), lies<Release[]>('releases'), lies<ReleaseEvent[]>('events')), `${montag}T00:00`)
  const fehler = pruefePackform(woche, packeKachel(woche))
  if (fehler.length) throw new Error(`Woche ab ${montag}: ${fehler.join('; ')}`)
  const teilung = teileWoche(woche, montag)
  writeFileSync(pfad(NAECHSTE_WOCHE.start), JSON.stringify(teilung.start))
  if (teilung.rest) writeFileSync(pfad(NAECHSTE_WOCHE.rest), JSON.stringify(teilung.rest))
  return teilung
}
