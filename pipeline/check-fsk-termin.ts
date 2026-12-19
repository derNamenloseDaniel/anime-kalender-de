/** Zusicherungen zu `fskAusTerminen` / `uebernehmeFskAusTermin` (`bau/11-2-1-fsk-termin.ts`): die Freigabe am eigenen Termin gilt, wenn alle Termine des Titels mit Freigabe denselben Wert tragen. Aufruf: `npm run check:logic`. */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { fskQuelleFehler } from './bau/11-2-1-fsk-justwatch.ts'
import { fskAusTerminen, uebernehmeFskAusTermin } from './bau/11-2-1-fsk-termin.ts'
import { schliesseWegeAb } from './bau/11-wege-abschluss.ts'
import { suchadressenInTemp } from './lib/suchadressen-temp.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (!ok) verletzt++
  console.log(`  ${ok ? '✓' : '✖'} ${name}`)
}
const t = (id: number, fsk?: number, fskQuelle?: Title['fskQuelle']): Title => ({ id, format: 'TV', fsk, fskQuelle }) as unknown as Title
const r = (titleId: number, fsk?: number, slug = `t${titleId}-${fsk}`): Release => ({ titleId, fsk, slug }) as unknown as Release

// Soll-Literale aus dem Befund (Assassination Classroom II: ein ADN-Termin mit 12)
pruefe('Termin-FSK: ein Termin mit Freigabe ergibt den Wert', fskAusTerminen(1, [r(1, 12)]) === 12)
pruefe('Termin-FSK: zwei Termine mit gleichem Wert ergeben den Wert', fskAusTerminen(1, [r(1, 16, 'a'), r(1, 16, 'b')]) === 16)
pruefe('Termin-FSK: Widerspruch zwischen Terminen ergibt nichts', fskAusTerminen(1, [r(1, 12), r(1, 16)]) === undefined)
pruefe('Termin-FSK: Termine ohne Freigabe zählen nicht mit, auch nicht als Widerspruch', fskAusTerminen(1, [r(1, 12, 'a'), r(1, undefined, 'b')]) === 12)
pruefe('Termin-FSK: Termin eines anderen Titels ist kein Beleg', fskAusTerminen(1, [r(2, 12)]) === undefined)
pruefe('Termin-FSK: kein Termin mit Freigabe ergibt nichts', fskAusTerminen(1, [r(1)]) === undefined && fskAusTerminen(1, []) === undefined)

const karte = new Map([t(900110), t(900111), t(900112), t(900113, 6), t(900114), t(900115, 16, 'justwatch')].map((x) => [x.id, x]))
uebernehmeFskAusTermin(karte, [r(900110, 12), r(900111, 12, 'a'), r(900111, 16, 'b'), r(900112), r(900113, 18), r(900114, 18, 'a'), r(900114, 18, 'b'), r(900115, 12)])
pruefe('Termin-FSK: offener Titel mit einer Freigabe am Termin bekommt sie, gekennzeichnet', karte.get(900110)!.fsk === 12 && karte.get(900110)!.fskQuelle === 'termin')
pruefe('Termin-FSK: Widerspruch lässt den Titel offen', karte.get(900111)!.fsk === undefined && karte.get(900111)!.fskQuelle === undefined)
pruefe('Termin-FSK: Titel ohne Freigabe am Termin bleibt offen', karte.get(900112)!.fsk === undefined)
pruefe('Termin-FSK: vorhandene Freigabe bleibt, auch gegen einen Termin mit anderem Wert', karte.get(900113)!.fsk === 6 && karte.get(900113)!.fskQuelle === undefined)
pruefe('Termin-FSK: mehrere gleiche Termine ergeben den Wert', karte.get(900114)!.fsk === 18 && karte.get(900114)!.fskQuelle === 'termin')
pruefe('Termin-FSK: ein Anbieterwert (JustWatch) wird nicht überschrieben', karte.get(900115)!.fsk === 16 && karte.get(900115)!.fskQuelle === 'justwatch')
pruefe('Termin-FSK: Zusicherung erkennt eine ungültige Stufe', fskQuelleFehler([t(20, 14, 'termin')], () => undefined).length === 1)

// TMDB-Freigabe (hier verworfen, z. B. geteilte Kennung) lässt den Titel offen für die Handzeile
const tmdbId = Number(Object.entries(JSON.parse(readFileSync('data/tmdb-titles.json', 'utf8')) as Record<string, { fsk?: number }>).find(([, v]) => v.fsk !== undefined)![0])
const mitTmdb = new Map([t(tmdbId)].map((x) => [x.id, x]))
uebernehmeFskAusTermin(mitTmdb, [r(tmdbId, 12)])
pruefe('Termin-FSK: Titel mit TMDB-Freigabe bekommt keinen Wert vom Termin', mitTmdb.get(tmdbId)!.fskQuelle === undefined)

suchadressenInTemp() // der Abschluss schreibt Listen; nie in getrackte Dateien
// Verdrahtung: der echte Abschluss der Wege setzt den Wert (rot, sobald der Aufruf dort fehlt)
const abschluss = (titles: Map<number, Title>, releases: Release[]) => schliesseWegeAb({
  titles,
  anisearch: {},
  releases,
  zugangJeAdresse: new Map(),
  tmdbMehrdeutig: new Set(),
  toteAdressen: new Set(),
  linkBefunde: {},
  verweiseEntfernt: [],
  crAdresseZu: () => undefined,
  beantworteteSuchen: new Set(),
  suchOffen: [],
  alleChecks: [],
  lautPruefungTot: () => false,
  checksJePlattform: new Map(),
  belegFuer: () => undefined,
})
const bau = new Map([t(900060), t(900061), t(900062, 12)].map((x) => [x.id, { ...x, streams: [] } as unknown as Title]))
abschluss(bau, [r(900060, 12), r(900061, 12, 'a'), r(900061, 16, 'b')])
pruefe('Termin-FSK: schliesseWegeAb setzt den Wert samt Kennzeichnung', bau.get(900060)!.fsk === 12 && bau.get(900060)!.fskQuelle === 'termin')
pruefe('Termin-FSK: im Abschluss bleibt der Titel mit widersprüchlichen Terminen offen, die Freigabe bleibt unberührt', bau.get(900061)!.fsk === undefined && bau.get(900062)!.fskQuelle === undefined)
// Ein Titel mit Termin-FSK 12 und einem Teil der Reihe mit 16: der Termin gilt (Ansatsu Kyoushitsu 2nd Season, ADN 12)
const reihe = new Map([{ ...t(900070, 16), franchiseId: 1 }, { ...t(900071), franchiseId: 1 }].map((x) => [x.id, { ...x, streams: [] } as unknown as Title]))
abschluss(reihe, [r(900071, 12)])
pruefe('Termin-FSK: der Termin geht der Reihe vor', reihe.get(900071)!.fsk === 12 && reihe.get(900071)!.fskQuelle === 'termin')
if (verletzt) process.exit(1)
