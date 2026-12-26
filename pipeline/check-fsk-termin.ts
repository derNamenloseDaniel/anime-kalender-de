/** Zusicherungen zu `fskAusTerminen` / `uebernehmeFskAusTermin` (`bau/11-2-1-fsk-termin.ts`): die Freigabe am eigenen Termin gilt, wenn alle Termine des Titels mit Freigabe denselben Wert tragen. Aufruf: `npm run check:logic`. */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { fskQuelleFehler } from './bau/11-2-1-fsk-justwatch.ts'
import { adnAlterJeSerie, fskAusAdnSerie, fskAusTerminen, uebernehmeFskAusTermin } from './bau/11-2-1-fsk-termin.ts'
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

// ADN-Serienseite: Altersangabe der Serie (86: EIGHTY-SIX, ADN 16+, kein Termin im Bestand)
const adn = (url: string, platform = 'adn') => ({ platform, url })
const serie = (id: number, format: string, ...streams: { platform: string; url: string }[]): Title => ({ id, format, streams }) as unknown as Title
const seite = 'https://animationdigitalnetwork.com/de/video/'
const alter = new Map([[1423, '16+'], [1500, '12+'], [1600, '10+']])
pruefe('ADN-Serie: Serienseite mit Slug und Staffelangabe gibt die Altersangabe', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423-eighty-six?s=1`)), alter) === 16)
pruefe('ADN-Serie: Serienseite ohne Slug (ONA)', fskAusAdnSerie(serie(1, 'ONA', adn(`${seite}1500?s=1`)), alter) === 12)
pruefe('ADN-Serie: Serienseite mit Schrägstrich und ohne Anhang', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423-eighty-six/`)), alter) === 16 && fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1500`)), alter) === 12)
pruefe('ADN-Serie: ein Folgen-Link erbt nichts', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423-eighty-six/29929-folge-1`)), alter) === undefined && fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1500/12-folge-2`)), alter) === undefined)
pruefe('ADN-Serie: OVA und Special erben nichts', ['OVA', 'SPECIAL', 'MOVIE'].every((f) => fskAusAdnSerie(serie(1, f, adn(`${seite}1423`)), alter) === undefined))
pruefe('ADN-Serie: Adresse eines anderen Anbieters zählt nicht', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423`, 'netflix')), alter) === undefined)
pruefe('ADN-Serie: 10+ ist keine Stufe, unbekannte Serie auch nicht', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1600`)), alter) === undefined && fskAusAdnSerie(serie(1, 'TV', adn(`${seite}9999`)), alter) === undefined)
pruefe('ADN-Serie: zwei Serienseiten mit verschiedener Angabe ergeben nichts, mit gleicher den Wert', fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423`), adn(`${seite}1500`)), alter) === undefined && fskAusAdnSerie(serie(1, 'TV', adn(`${seite}1423`), adn(`${seite}1423?s=2`)), alter) === 16)
pruefe('ADN-Serie: ohne Wege nichts', fskAusAdnSerie({ id: 1, format: 'TV' } as Title, alter) === undefined)

// Verdrahtung am echten Katalog: eine Serie mit 16+ aus data/adn-catalog.json oder data/adn.json
const echt = [...adnAlterJeSerie()].find(([, a]) => a === '16+')![0]
const offen = (id: number) => ({ ...serie(id, 'TV', adn(`${seite}${echt}`)) })
const karteSerie = new Map([offen(900080), offen(900081), offen(900082)].map((x) => [x.id, x]))
uebernehmeFskAusTermin(karteSerie, [r(900081, 12, 'a'), r(900081, 16, 'b'), r(900082, 12)])
pruefe('ADN-Serie: offener Titel bekommt den Wert, gekennzeichnet', karteSerie.get(900080)!.fsk === 16 && karteSerie.get(900080)!.fskQuelle === 'termin')
pruefe('ADN-Serie: widersprüchliche Termine lassen den Titel offen', karteSerie.get(900081)!.fsk === undefined)
pruefe('ADN-Serie: der Termin geht der Serienseite vor', karteSerie.get(900082)!.fsk === 12)
const karteAbschluss = new Map([offen(900090)].map((x) => [x.id, x]))
abschluss(karteAbschluss, [])
pruefe('ADN-Serie: schliesseWegeAb setzt den Wert', karteAbschluss.get(900090)!.fsk === 16)
if (verletzt) process.exit(1)
