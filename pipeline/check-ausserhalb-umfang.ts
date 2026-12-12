/**
 * Titel außerhalb des Umfangs (`data/ausserhalb-umfang.yaml`): Anlass 11.12.2026, Sonic the Hedgehog 2 (Realfilm mit CG-Figuren) stand aus dem
 * Anime2You-Artikel 1073600 als „Ton ohne Release“ auf `nicht-zugeordnet.json`. Geprüft wird die echte Datei im Wegwerf-Wurzelordner und der echte
 * Schreiber `schreibeUnzugeordnet` ohne Ausschlussliste als Argument (Verdrahtung: der Aufrufer im Bau übergibt sie auch nicht).
 */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { NichtZugeordnet } from './lib/sammel-unzugeordnet.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ausserhalb-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
copyFileSync(join(import.meta.dirname, '..', 'data', 'ausserhalb-umfang.yaml'), join(wurzel, 'data', 'ausserhalb-umfang.yaml'))

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const meldung = (titel: string, artikel: string, quelle: string, grund?: string): NichtZugeordnet => ({ titel, artikel, tag: '2026-12-31', anbieter: ['netflix'], quelle, ...(grund ? { grund } : {}) })
const A1 = 'https://www.anime2you.de/news/1073600/netflix-anime-neu-im-dezember-2026/'
const A2 = 'https://www.anime2you.de/news/1083454/netflix-grotesqqque-und-mehr/'

async function main(): Promise<void> {
  const { ausserhalbVonHand, ohneAusserhalb } = await import('./lib/ausserhalb-umfang.ts')
  const { schreibeUnzugeordnet } = await import('./lib/sammel-unzugeordnet.ts')

  const hand = ausserhalbVonHand()
  pruefe('die echte Datei nennt beide Sonic-Filme, jeder mit Quelle', ['Sonic the Hedgehog', 'Sonic the Hedgehog 2'].every((t) => hand.some((a) => a.titel === t && a.sources.length > 0)), hand.map((a) => a.titel))

  const liste = [
    meldung('Sonic the Hedgehog 2', A1, 'Sammelartikel'),
    meldung('Sonic the Hedgehog 2', A2, 'Claude-Lesung', 'ohneTitel: Kein Titel im Bestand mit genau diesem Namen (neuer Titel bekommt keinen Termin)'),
    meldung('Sonic the Hedgehog', A2, 'Sammelartikel'),
    meldung('Sonic the Hedgehog 3', A2, 'Sammelartikel'),
    meldung('Sonic Prime – Staffel 4', A1, 'Sammelartikel'),
    meldung('Danganronpa 3 – Future & Despair', 'https://www.anime2you.de/news/1035676/aniverse-august-2026-neuzugaenge/', 'Sammelartikel'),
  ]
  const { bleibt, raus } = ohneAusserhalb(liste, hand)
  pruefe('Glied 1: beide Sonic-Filme fallen heraus, auch die Claude-Lesung (3 Meldungen)', raus.length === 3 && raus.every((e) => /^Sonic the Hedgehog( 2)?$/.test(e.titel)), raus.map((e) => e.titel))
  pruefe('Glied 2: Sonic the Hedgehog 3, Sonic Prime und Danganronpa bleiben', bleibt.map((e) => e.titel).join('|') === 'Sonic the Hedgehog 3|Sonic Prime – Staffel 4|Danganronpa 3 – Future & Despair', bleibt.map((e) => e.titel))

  writeFileSync(join(wurzel, 'data', 'ausserhalb-umfang.yaml'), `- titel: 'Sonic the Hedgehog 3'\n  art: 'Realfilm'\n  sources: []\n- titel: 'Sonic Prime'\n  art: 'Realfilm'\n`)
  pruefe('Datei: Einträge ohne Quelle zählt der Leser nicht', ausserhalbVonHand().length === 0, ausserhalbVonHand())
  copyFileSync(join(import.meta.dirname, '..', 'data', 'ausserhalb-umfang.yaml'), join(wurzel, 'data', 'ausserhalb-umfang.yaml'))

  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    schreibeUnzugeordnet([], [], [], undefined, liste)
  } finally {
    console.log = alt
  }
  const datei = JSON.parse(readFileSync(join(wurzel, 'data', 'proposals', 'nicht-zugeordnet.json'), 'utf8')) as { eintraege: NichtZugeordnet[] }
  pruefe('Schreiber: keine Sonic-Filme in der Datei, die drei anderen darin', datei.eintraege.length === 3 && !datei.eintraege.some((e) => /^Sonic the Hedgehog( 2)?$/.test(e.titel)), datei.eintraege.map((e) => e.titel))
  pruefe('Log: Ausschluss wird gezählt und benannt', zeilen.some((z) => z.includes('3 Meldungen mit deutschem Ton gehören zu Titeln außerhalb des Umfangs') && z.includes('Sonic the Hedgehog 2 | Sonic the Hedgehog')), zeilen)
}

try {
  await main()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (fehler) {
  console.error(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
