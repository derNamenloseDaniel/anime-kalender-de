/**
 * Titel mit nur dem aniSearch-Artikel als Weg bekommen zusätzlich die Amazon-Produktseite der EAN derselben Ausgabe, wenn
 * `data/disc-asin.json` ihre ASIN kennt; nie eine Suche (17.12.2026).
 * Läuft den echten Abschluss `schliesseWegeAb` (11-wege-abschluss) gegen einen Wegwerf-Ordner (`AK_ROOT`); Ausgaben und Artikel sind Kulisse.
 * Ohne den Aufruf im Abschluss — oder vor `bereinigeWege` — bleibt der Händler-Weg weg: dann wird dieser Test rot.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-haendler-weg-'))
process.env.AK_ROOT = wurzel
const { suchadressenInTemp } = await import('./lib/suchadressen-temp.ts')
const { setzeMarkenFuerPruefung } = await import('./lib/anisearch-marke.ts')
suchadressenInTemp()

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const A1 = 'https://www.anisearch.de/article/111,erste'
const A2 = 'https://www.anisearch.de/article/222,zweite'
const A4 = 'https://www.anisearch.de/article/444,nur-japanisch'
const A5 = 'https://www.anisearch.de/article/555,ohne-audio'
const A3 = 'https://www.anisearch.de/article/333,dritte'
const A6 = 'https://www.anisearch.de/article/666,serie-mit-bonus'
const aus = (datum: string, url: string, kurz: string) => ({ datum, url, format: 'Blu-ray', kurz, edition: kurz })
const ausgaben = {
  // mehrere Ausgaben: der Weg gilt der ersten (wie der aniSearch-Link), nicht der zweiten
  '900601': [aus('2020-01-10', A1, 'Box 1'), aus('2021-02-11', A2, 'Box 2')],
  '900602': [aus('2020-01-10', A1, 'Box 1')],
  '900603': [aus('2020-01-10', A1, 'Box 1')],
  '900604': [aus('2020-01-10', A1, 'Box 1')],
  '900605': [aus('2020-01-10', A3, 'Ohne')],
  '900606': [aus('2020-01-10', A1, 'Box 1')],
  '900607': [aus('2020-01-10', A1, 'Box 1'), aus('2020-01-10', A2, 'Box 2')],
  '900609': [aus('2020-01-10', A4, 'Box 3'), aus('2021-02-11', A2, 'Box 2')],
  '900610': [aus('2020-01-10', A4, 'Box 3')],
  '900611': [aus('2020-01-10', A5, 'Box 4')],
  '900612': [aus('2020-01-10', A6, 'Box 5')],
  '900613': [aus('2020-01-10', A6, 'Box 5')],
  '900614': [aus('2020-01-10', A6, 'Box 5')],
  '900616': [aus('2020-01-10', A6, 'Box 5')],
  '900617': [aus('2020-01-10', A6, 'Box 5')],
}
const de = ['Deutsch (Dolby Digital 5.1)', 'Japanisch (Dolby Digital 5.1)']
const artikel = {
  '111': { ean: '4020628530846', publisher: 'Crunchyroll', umfang: 'Box', audio: de },
  '222': { ean: '7630017528209', publisher: 'Kazé', umfang: 'Box', audio: de },
  '333': { publisher: 'Kazé', umfang: 'Box', audio: de },
  '444': { ean: '1111111111116', publisher: 'Kazé', umfang: 'Box', audio: ['Japanisch (Dolby Digital 2.0)', 'Englisch (Dolby Digital 2.0)'] },
  '555': { ean: '2222222222222', publisher: 'Kazé', umfang: 'Box' },
  // Serie 778 mit Bonus 777: das Sprachfeld gilt der Serie
  '666': { ean: '3333333333338', publisher: 'Kazé', umfang: 'Box', audio: de, enthalten: [{ anisearchId: 777, typ: 'Bonus' }, { anisearchId: 778, typ: 'TV-Serie' }, { anisearchId: 779, typ: 'OVA' }] },
}
const ani = { name: 'aniSearch', url: A1, kind: 'buy' as const, zugang: 'kauf' as const }
const amazon = { name: 'Amazon', url: 'https://www.amazon.de/dp/B0HGB36K4K', kind: 'buy' as const, zugang: 'kauf' as const }
const P = (asin: string) => `https://www.amazon.de/dp/${asin}`
const ASIN = { '4020628530846': 'B0EAN00001', '7630017528209': 'B0EAN00002', '3333333333338': 'B0EAN00003' }
const titel = (id: number, extra: object = {}) => ({ id, streams: [], keywords: [], genres: [], watchLinks: [{ ...ani }], ...extra })

try {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), JSON.stringify(ausgaben))
  writeFileSync(join(wurzel, 'data', 'anisearch-artikel.json'), JSON.stringify(artikel))
  writeFileSync(join(wurzel, 'data', 'disc-asin.json'), JSON.stringify({ zuordnung: ASIN }))
  // Handdateien, die der Abschluss ohne Rückfallwert liest: leer genügt.
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
  // Die Marke eines Titels (`deutschMarke`) liest die Brücke samt Handdatei der aniSearch-Kennungen.
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  const t = [
    titel(900601),
    titel(900602, { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1', dub: true, zugang: 'abo' }] }),
    titel(900603, { watchLinks: [{ ...ani }, { ...amazon }] }),
    titel(900604, { watchLinks: [{ ...amazon }] }),
    titel(900605),
    titel(900606, { watchLinks: [] }),
    titel(900607),
    titel(900608),
    titel(900609),
    titel(900610),
    titel(900611),
    titel(900612, { anisearchId: 777 }),
    titel(900613, { anisearchId: 778 }),
    // Bonus neben der Serie, aber aniSearch führt ihn selbst als deutsch (Tachikoma no Hibi: Dub-Liste `d`, `dubbed`)
    titel(900614, { anisearchId: 777, deErstausgabe: { synchro: true } }),
    // Dub-Liste: `c` (abgebrochen) zählt als eigene Marke, `p` (geplant) nicht
    titel(900616, { anisearchId: 777 }),
    titel(900617, { anisearchId: 777 }),
  ]
  setzeMarkenFuerPruefung({ 900616: 'c', 900617: 'p' })
  schliesseWegeAb({
    titles: new Map(t.map((x) => [x.id, x as never])),
    anisearch: {},
    releases: [],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    // belegtes Nein für eine Amazon-Suche (wie im echten Bestand): `bereinigeWege` streicht jede Amazon-Suche, wenn der Weg davor steht
    verweiseEntfernt: [{ url: 'https://www.amazon.de/s?k=etwas&i=instant-video' } as never],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  })
  const ws = (id: number) => (t.find((x) => x.id === id)!.watchLinks as { name: string; url: string; kind: string; zugang?: string }[])
  const ean = (id: number) => ws(id).filter((w) => w.url.startsWith('https://www.amazon.de/dp/B0EAN'))

  console.log('\nBau (schliesseWegeAb):')
  pruefe('nur aniSearch, EAN der ersten Ausgabe: Amazon-Produktseite dahinter', ws(900601).length === 2 && ws(900601)[1]!.url === P('B0EAN00001'), ws(900601))
  pruefe('Weg ist ein Kaufweg „Amazon“ mit Zugangsart kauf', ws(900601)[1]!.name === 'Amazon' && ws(900601)[1]!.kind === 'buy' && ws(900601)[1]!.zugang === 'kauf', ws(900601)[1])
  pruefe('aniSearch-Weg bleibt unverändert vorn', ws(900601)[0]!.url === A1, ws(900601)[0])
  pruefe('mit Stream: kein EAN-Weg', ean(900602).length === 0, ws(900602))
  pruefe('mit Amazon-Handlink neben aniSearch: unverändert', ws(900603).length === 2 && ean(900603).length === 0, ws(900603))
  pruefe('Amazon-Handlink + später angelegter aniSearch-Weg: kein EAN-Weg daneben', ws(900604).length === 2 && ean(900604).length === 0, ws(900604))
  pruefe('Artikel ohne EAN: kein Weg', ean(900605).length === 0, ws(900605))
  pruefe('Titel ohne Wege (hier: nur Disc-Weg aus Phase 11-1) bekommt die Produktseite der ersten Ausgabe', ws(900606).length === 2 && ws(900606)[1]!.url === P('B0EAN00001'), ws(900606))
  pruefe('zwei Ausgaben am selben Tag, verschieden: keine eindeutige EAN, kein Weg', ean(900607).length === 0, ws(900607))
  pruefe('erste Ausgabe nur Japanisch/Englisch, zweite Deutsch: EAN der deutschen', ean(900609).length === 1 && ean(900609)[0]!.url === P('B0EAN00002'), ws(900609))
  pruefe('Artikel nur Japanisch/Englisch: kein Weg', ean(900610).length === 0, ws(900610))
  pruefe('Artikel ohne Audio-Feld: kein Weg', ean(900611).length === 0, ws(900611))
  pruefe('nur Bonus neben einer Serie auf der Ausgabe: kein Weg (Tonspur gilt der Serie)', ean(900612).length === 0, ws(900612))
  pruefe('dieselbe Ausgabe, der Titel ist die Serie: EAN-Weg', ean(900613).length === 1, ws(900613))
  pruefe('Bonus neben der Serie mit eigener deutscher Marke: EAN-Weg', ean(900614).length === 1, ws(900614))
  pruefe('Bonus neben der Serie, Dub-Liste `c`: EAN-Weg', ean(900616).length === 1, ws(900616))
  pruefe('Bonus neben der Serie, Dub-Liste `p` (geplant): kein Weg', ean(900617).length === 0, ws(900617))
  pruefe('Titel ohne Ausgabeliste (aniSearch von anderswo): kein EAN-Weg', ws(900608).length === 1 && ean(900608).length === 0, ws(900608))
  pruefe('kein Weg ist eine Amazon-Suche', t.every((x) => ws(x.id).every((w) => !/amazon\.de\/s\?/.test(w.url))), t.map((x) => ws(x.id)))

  console.log('\nZählung (ergaenzeEanHaendlerWege):')
  const { ergaenzeEanHaendlerWege } = await import('./lib/disc-haendler-weg.ts')
  const { discIndexLaden } = await import('./lib/disc-ean.ts')
  const frisch = [titel(900601), titel(900605), titel(900608), titel(900602, { streams: [{ platform: 'netflix' }] }), titel(900602, { watchLinks: [] }), titel(900612, { anisearchId: 777 })]
  const anzahl = ergaenzeEanHaendlerWege(frisch as never, discIndexLaden())
  pruefe('zählt genau die Titel, die den Weg bekamen (1 von 6) und nennt den Bonus-Titel ohne Marke', anzahl.gesetzt === 1 && anzahl.nebenbei.join() === '900612' && anzahl.ohneAsin.length === 0, anzahl)
  const ohne = ergaenzeEanHaendlerWege([titel(900601), titel(900605)] as never, { ...discIndexLaden(), asin: {} })
  pruefe('EAN ohne bekannte ASIN: kein Weg, Titel mit EAN auf der Restliste', ohne.gesetzt === 0 && ohne.ohneAsin.length === 1 && ohne.ohneAsin[0]!.id === 900601 && ohne.ohneAsin[0]!.ean === '4020628530846', ohne)

  console.log('\nDisc-Beleg am Titel (discBonusAnwenden):')
  const { discBonusAnwenden } = await import('./lib/disc-bonus.ts')
  const bonusTitel = titel(900612, { anisearchId: 777 })
  const ovaTitel = titel(900615, { anisearchId: 779 })
  const beleg = discBonusAnwenden(new Map([[900612, bonusTitel], [900615, ovaTitel]]) as never)
  pruefe('OVA neben dem Bonus erbt die Tonspur (Beleg gesetzt), der Bonus nicht und steht in `nebenbei`', beleg.belegt === 1 && beleg.nebenbei.join() === '900612' && !('deErstausgabe' in bonusTitel) && 'deErstausgabe' in ovaTitel, beleg)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`\nDisc-Händler-Weg aus EAN: ${gesamt - verletzt} von ${gesamt} Fälle grün`)
if (verletzt) process.exit(1)
