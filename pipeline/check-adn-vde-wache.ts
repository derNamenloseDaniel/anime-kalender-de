/**
 * Zusicherungen für den vde-Wächter am ADN-Archiv (Anlass 29.11.2026: Rohabzug ohne ein einziges `vde`
 * für Serie 561, Sailor Moon R verlor kurz sein ADN-Urteil, der nächste Abzug heilte es).
 *
 * Der Ausschnitt `pipeline/fixtures/adn-vde-wache-ausschnitt.json` sind fünf echte Folgen aus
 * `data/adn-raw/561.json.gz`; `nachher` ist derselbe Abzug ohne `vde` und ohne französische Kürzel,
 * die der Sprachriegel schon kennt.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { schreibeArchiv, verworfen } from './lib/adn-sprachriegel.ts'
import { verliertVde } from './lib/adn-vde-wache.ts'

type Video = { id: number; shortNumber: string; languages: string[] }
const ausschnitt = JSON.parse(readFileSync(new URL('./fixtures/adn-vde-wache-ausschnitt.json', import.meta.url), 'utf8')) as {
  vorher: Video[]
  nachher: Video[]
}

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) {
    console.log(`  ✓ ${name}`)
    return
  }
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const legeAb = (dir: string, id: number, videos: Video[]) =>
  writeFileSync(join(dir, `${id}.json.gz`), gzipSync(JSON.stringify({ showId: id, videos }), { level: 9 }))
const lies = (dir: string, id: number) => JSON.parse(gunzipSync(readFileSync(join(dir, `${id}.json.gz`))).toString()).videos as Video[]
const anzahlVde = (videos: Video[]) => videos.filter((v) => v.languages.includes('vde')).length

console.log('ADN-vde-Wächter: ein Abzug ohne jedes vde überschreibt kein Archiv mit vde\n')

pruefe('Fall 561: vorher trägt vde', anzahlVde(ausschnitt.vorher) === 3, anzahlVde(ausschnitt.vorher))
pruefe('Fall 561: nachher trägt keines, aber auch nichts Französisches', anzahlVde(ausschnitt.nachher) === 0 && !JSON.stringify(ausschnitt.nachher).includes('vostf'))
pruefe('vde weg, Folgen da → Verlust', verliertVde(ausschnitt.vorher, ausschnitt.nachher))
pruefe('vde bleibt → kein Verlust', !verliertVde(ausschnitt.vorher, ausschnitt.vorher))
pruefe('weniger vde, aber noch eines → kein Verlust', !verliertVde(ausschnitt.vorher, ausschnitt.vorher.slice(0, 1)))
pruefe('Archiv ohne vde, Abzug ohne vde → kein Verlust (es gab nichts zu verlieren)', !verliertVde(ausschnitt.nachher, ausschnitt.nachher))
pruefe('leerer Abzug → kein Verlust (eigener Weg: keine Auskunft)', !verliertVde(ausschnitt.vorher, []))
pruefe('kein altes Archiv → kein Verlust', !verliertVde(undefined, ausschnitt.nachher))

const dir = mkdtempSync(join(tmpdir(), 'adn-vde-wache-'))
try {
  legeAb(dir, 561, ausschnitt.vorher)
  verworfen.length = 0
  const ok = schreibeArchiv(dir, 561, ausschnitt.nachher)
  pruefe('schreibeArchiv: Abzug ohne vde wird nicht abgelegt', ok === false, ok)
  pruefe('schreibeArchiv: das alte Archiv bleibt mit seinen vde', anzahlVde(lies(dir, 561)) === 3, anzahlVde(lies(dir, 561)))
  pruefe('schreibeArchiv: der Verlust zählt in der Bilanz des Laufs', verworfen.length === 1 && verworfen[0] === 561, verworfen)

  const heil = ausschnitt.vorher.map((v) => ({ ...v, languages: [...v.languages, 'extra'] }))
  pruefe('schreibeArchiv: ein Abzug mit vde wird abgelegt', schreibeArchiv(dir, 561, heil) === true && lies(dir, 561)[0].languages.includes('extra'))
} finally {
  rmSync(dir, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-adn-vde-wache: alle Zusicherungen erfüllt')
