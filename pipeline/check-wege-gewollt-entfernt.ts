/**
 * Zusicherung: **Jeder Eintrag in `data/wege-gewollt-entfernt.yaml` trägt Titel, Anbieteradresse, Grund, Beleg und Tag** (24.12.2026).
 * Ein Eintrag macht die Delta-Wache an genau diesem Weg grün; ohne Beleg wäre er eine stille Erlaubnis. Geprüft wird die Regel an
 * gebauten Einträgen (je Pflichtfeld ein Fall, in dem nur dieses fehlt) und dann die echte Liste.
 */
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ROOT } from './lib/util.ts'
import { ladeGewollteWege, pruefeGewollteWege } from './lib/wege-gewollt-entfernt.ts'

const fehler: string[] = []
let faelle = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  faelle++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const gut = { anilistId: 900001, url: 'https://www.crunchyroll.com/de/probe', grund: 'Serie eines anderen Titels', beleg: '#7856', entferntAm: '2026-12-23' }
const maengel = (rest: Record<string, unknown>) => pruefeGewollteWege([{ ...gut, ...rest }]).maengel
erwarte('vollständiger Eintrag zählt', pruefeGewollteWege([gut]), { gueltig: [gut], maengel: [] })
erwarte('Beleg als Adresse zählt', maengel({ beleg: 'https://www.anime2you.de/news/1/' }), [])
for (const [feld, wert, text] of [
  ['anilistId', undefined, 'Eintrag 1 (?): anilistId fehlt'],
  ['anilistId', '900001', 'Eintrag 1 (900001): anilistId fehlt'],
  ['url', undefined, 'Eintrag 1 (900001): url fehlt oder gehört keinem Anbieter'],
  ['url', 'https://example.org/x', 'Eintrag 1 (900001): url fehlt oder gehört keinem Anbieter'],
  ['grund', '  ', 'Eintrag 1 (900001): grund fehlt'],
  ['beleg', undefined, 'Eintrag 1 (900001): beleg fehlt (PR „#1234“ oder Adresse)'],
  ['beleg', 'vermutlich gewollt', 'Eintrag 1 (900001): beleg fehlt (PR „#1234“ oder Adresse)'],
  ['entferntAm', '23.12.2026', 'Eintrag 1 (900001): entferntAm fehlt (JJJJ-MM-TT in Anführungszeichen)'],
  ['entferntAm', new Date('2026-12-23'), 'Eintrag 1 (900001): entferntAm fehlt (JJJJ-MM-TT in Anführungszeichen)'],
] as const) erwarte(`${feld} = ${String(wert)}`, maengel({ [feld]: wert }), [text])
erwarte('derselbe Weg zweimal: der zweite ist ein Mangel', pruefeGewollteWege([gut, { ...gut, url: 'https://crunchyroll.com/probe' }]).maengel, ['Eintrag 2 (900001): doppelt'])
erwarte('zwei Seiten desselben Titels sind nicht doppelt', pruefeGewollteWege([gut, { ...gut, url: 'https://www.crunchyroll.com/de/probe-zwei' }]).maengel, [])
erwarte('andere Staffel im Parameter ist nicht doppelt', pruefeGewollteWege([1, 3].map((s) => ({ ...gut, url: `https://animationdigitalnetwork.com/de/video/427?s=${s}` }))).maengel, [])
erwarte('ein kaputter Eintrag nimmt den guten nicht mit', pruefeGewollteWege([null, gut]), { gueltig: [gut], maengel: ['Eintrag 1 (?): kein Eintrag mit Feldern'] })
erwarte('keine Liste: genannt', pruefeGewollteWege({ a: 1 }), { gueltig: [], maengel: ['Datei ist keine Liste'] })

const ordner = mkdtempSync(join(tmpdir(), 'wege-gewollt-'))
try {
  erwarte('fehlende Datei: leere Liste', ladeGewollteWege(join(ordner, 'fehlt.yaml')), { gueltig: [], maengel: [] })
  writeFileSync(join(ordner, 'leer.yaml'), '# nur Kommentar\n')
  erwarte('nur Kommentar: leere Liste', ladeGewollteWege(join(ordner, 'leer.yaml')), { gueltig: [], maengel: [] })
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

const datei = join(ROOT, 'data', 'wege-gewollt-entfernt.yaml')
if (!existsSync(datei)) fehler.push('Die Liste wege-gewollt-entfernt.yaml fehlt')
const liste = ladeGewollteWege(datei)
fehler.push(...liste.maengel.map((m) => `wege-gewollt-entfernt.yaml, ${m}`))
if (!liste.gueltig.length) fehler.push('Aus wege-gewollt-entfernt.yaml kam kein einziger Eintrag')

if (fehler.length) {
  console.error(`FEHL check-wege-gewollt-entfernt:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-wege-gewollt-entfernt: ${faelle} Fälle ok, ${liste.gueltig.length} Einträge mit Grund und Beleg.`)
