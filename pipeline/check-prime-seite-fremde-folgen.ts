/**
 * Prime-Seite, deren Folgen einer anderen Reihe gehören (02.01.2027): die Anlassfälle Dragon Quest/Miraculous und Eureka Seven/Kijin Gentosho
 * mit ihren echten Kennungen, dazu die Fälle, die kein Fund sind, und ein Lauf der echten Bestandswache. Ohne Netz und ohne Bestand.
 *
 *   npx tsx pipeline/check-prime-seite-fremde-folgen.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Zugeordnet } from './lib/prime-ausgabe-falscher-titel.ts'
import { findeFremdeFolgen, type FolgenHerkunft } from './lib/prime-seite-fremde-folgen.ts'

const TITEL = [
  { id: 114099, franchiseId: 107905, episodes: 100 },
  { id: 10011124, franchiseId: 10011124, episodes: 26 },
  { id: 10016892, franchiseId: 10011124, episodes: 26 },
  { id: 237, franchiseId: 237, episodes: 50 },
  { id: 143598, franchiseId: 143598, episodes: 24 },
  { id: -65334, episodes: 26 },
]
const FOLGEN: FolgenHerkunft = {
  'primevideo:B0CBB6VH1G': { titel: 10016892, grund: 'titel' }, // „Illusion“
  'primevideo:B0DPVMQZSB': { titel: 143598, grund: 'titel' },
  'primevideo:B0GERATEN1': { titel: 10016892, grund: 'einziger-kandidat' },
  'primevideo:B0UNBEKANT': { titel: 999999, grund: 'titel' },
  'primevideo:B0OHNETITE': { grund: 'titel' },
  'primevideo:B0CARTOON1': { titel: -65334, grund: 'titel' },
}
const dp = (seite: string): string => `https://www.amazon.de/dp/${seite}`
const meldung = (titleId: number, seite: string | null, asin: string | null, plattform = 'primevideo'): Zugeordnet => ({ [dp(seite ?? 'B0EINSTIEG')]: { titleId, seite, asin, plattform } })
let faelle = 0
const fall = (name: string, z: Zugeordnet, soll: string[]): void => {
  faelle++
  assert.deepEqual(findeFremdeFolgen(TITEL, z, FOLGEN).map((f) => `${f.id} ${f.seite} ${f.gehoertZu}`), soll, name)
}

fall('Dragon Quest an einer Miraculous-Seite', meldung(114099, 'B0C94H534K', 'B0CBB6VH1G'), ['114099 B0C94H534K 10016892'])
fall('Eureka Seven an der Seite von Kijin Gentosho', meldung(237, 'B0F27TQK68', 'B0DPVMQZSB'), ['237 B0F27TQK68 143598'])
fall('beide zusammen, je Titel und Seite einmal', { ...meldung(114099, 'B0C94H534K', 'B0CBB6VH1G'), ...meldung(237, 'B0F27TQK68', 'B0DPVMQZSB'), [`${dp('B0C94H534K')}#1`]: { titleId: 114099, seite: 'B0C94H534K', asin: 'B0CBB6VH1G', plattform: 'primevideo' } }, ['114099 B0C94H534K 10016892', '237 B0F27TQK68 143598'])
fall('ein Cartoon ohne Reihe ist eine andere Reihe', meldung(237, 'B0SEITE001', 'B0CARTOON1'), ['237 B0SEITE001 -65334'])
fall('eine andere Staffel derselben Reihe prüft die Folgenzahl, nicht diese Regel', meldung(10011124, 'B0C94H534K', 'B0CBB6VH1G'), [])
fall('der Titel selbst', meldung(143598, 'B0F27TQK68', 'B0DPVMQZSB'), [])
fall('eine geratene Folge belegt nichts', meldung(114099, 'B0C94H534K', 'B0GERATEN1'), [])
fall('eine Folge ohne Zuordnung belegt nichts', meldung(114099, 'B0C94H534K', 'B0NIRGENDS'), [])
fall('eine Zuordnung ohne Titel belegt nichts', meldung(114099, 'B0C94H534K', 'B0OHNETITE'), [])
fall('ein Titel außerhalb des Bestands hat keine bekannte Reihe', meldung(114099, 'B0C94H534K', 'B0UNBEKANT'), [])
fall('ein unbekannter Auftrag hat keine bekannte Reihe', meldung(888888, 'B0C94H534K', 'B0CBB6VH1G'), [])
fall('ohne gelesene Folge', meldung(114099, 'B0C94H534K', null), [])
fall('ohne gelesene Seite', meldung(114099, null, 'B0CBB6VH1G'), [])
fall('ein anderer Anbieter', meldung(114099, 'B0C94H534K', 'B0CBB6VH1G', 'netflix'), [])

/* Der echte Aufrufer als Prozess: Die Bestandswache liest Cartoons und Titel, warnt, und eine Sperre in belege-entfernt.yaml beendet die Warnung. */
const waechter = fileURLToPath(new URL('./check-zuordnung-fremd-bestand.ts', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'ak-fremde-folgen-'))
const schreibe = (datei: string, inhalt: unknown): void => writeFileSync(join(wurzel, datei), JSON.stringify(inhalt))
const lauf = (gesperrt: unknown[]): string => {
  schreibe(join('data', 'belege-entfernt.yaml'), gesperrt)
  const env = { ...process.env, AK_ROOT: wurzel, BAU_QUARANTAENE: join(wurzel, 'marken.jsonl') }
  return spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), waechter], { cwd: wurzel, env, encoding: 'utf8', timeout: 60_000 }).stdout
}
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  schreibe(join('public', 'data', 'titles.json'), TITEL.filter((t) => t.id > 0))
  schreibe(join('public', 'data', 'cartoons.json'), TITEL.filter((t) => t.id < 0))
  schreibe(join('data', 'dub-confirmed.yaml'), [])
  schreibe(join('data', 'zuordnung-fremd-bekannt.json'), [])
  schreibe(join('data', 'folgen-zuordnung.json'), FOLGEN)
  schreibe(join('data', 'prime-zugeordnet.json'), { ...meldung(114099, 'B0C94H534K', 'B0CBB6VH1G'), ...meldung(237, 'B0SEITE001', 'B0CARTOON1') })
  assert.match(lauf([]), /⚠ WARNUNG Prime-Seiten: 2 Titel führen die Folgen einer anderen Reihe \[114099 B0C94H534K \(gehört zu 10016892\); 237 B0SEITE001 \(gehört zu -65334\)\]: 114099, 237\n/)
  const sperre = (anilistId: number, seite: string): unknown => ({ anilistId, url: dp(seite), grund: 'x', entferntAm: '2027-01-02' })
  assert.doesNotMatch(lauf([sperre(114099, 'B0C94H534K'), sperre(237, 'B0SEITE001')]), /anderen Reihe/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`check-prime-seite-fremde-folgen ✓ (${faelle} Fälle, 2 Läufe der Bestandswache)`)
