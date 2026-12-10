/** Test zu `tools/amazon-gti-trocken.ts`: Aufruf `node tools/amazon-gti-trocken.test.mjs`. Wegwerf-Wurzel unter tmpdir mit eigenen `data/` und `public/data/`; das Werkzeug liest dort, schreibt nichts. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'amazon-gti-trocken.ts')
const TSX = import.meta.resolve('tsx')
const gti = (n) => `amzn1.dv.gti.${String(n).padStart(8, '0')}-0000-0000-0000-000000000000`
const uuid = (n) => gti(n).slice(13)
const url = (n, trenner = '?') => `https://www.amazon.de/gp/video/detail/X${trenner}gti=${gti(n)}`
const prime = (u, dub) => ({ platform: 'primevideo', url: u, dub })

const titel = [
  { id: 1, streams: [prime('https://p.test/1', false)] },
  { id: 2, titleDe: 'Zwei', streams: [prime('https://p.test/2a', true), prime('https://p.test/2b', false)] },
  { id: 3, titleEn: 'Three', streams: [prime('https://p.test/3', true)] },
  { id: 4, titleDe: 'Vier', streams: [prime('https://p.test/4', true)] },
  { id: 5, titleDe: 'Fünf', streams: [{ platform: 'netflix', url: 'https://n.test/5', dub: true }] },
  { id: 6, titleDe: 'Sechs' },
  { id: 7, titleDe: 'Sieben', streams: [prime('https://p.test/7', false)] },
]
const jw = {
  1: { angebote: [{ anbieter: 'Aniverse', url: url(1) }] },
  2: { angebote: [{ anbieter: 'Aniverse', art: 'FLATRATE', audio: ['de'], url: url(2) }] },
  3: { angebote: [{ anbieter: 'Aniverse', art: 'FLATRATE', audio: ['de'], url: 'https://www.amazon.de/gp/video/detail/Y' }] },
  5: { angebote: [{ anbieter: 'Aniverse', url: url(5) }] },
  7: { angebote: [{ anbieter: 'Aniverse', url: 'https://x.test/?gti=kaputt' }] },
}
// 17 Titel mit eindeutiger Wahl (Ids 100–116) und 17 ohne (200–216, nur japanischer Ton bei dub=true).
for (let n = 100; n <= 116; n++) {
  titel.push({ id: n, titleDe: `G${n}`, titleEn: `E${n}`, streams: [prime(`https://p.test/${n}`, true)] })
  jw[n] = { angebote: n === 100
    ? [{ anbieter: 'Prime', art: 'BUY', audio: ['de'], url: url(n) }, { anbieter: 'Aniverse', art: 'FLATRATE', audio: ['de', 'ja'], url: url(n, '&') }]
    : [{ anbieter: 'Aniverse', art: 'FLATRATE', audio: ['de'], url: url(n) }] }
}
for (let n = 200; n <= 216; n++) {
  titel.push({ id: n, titleEn: `O${n}`, streams: [prime(`https://p.test/${n}`, true)] })
  jw[n] = { angebote: [{ anbieter: 'Aniverse', art: 'FLATRATE', audio: ['ja'], url: url(n) }] }
}
// Wege: 1+2+1+1+1 (Id 1–4, 7) + 17 + 17 = 40; gewählt: Id 1 + 17 = 18; ohne Wahl: Id 2 (zwei Wege, mehrere Prime-Verweise), Id 7 (kaputte gti), 17 = 20.

const wurzel = mkdtempSync(join(tmpdir(), 'amazon-gti-trocken-'))
function lege(titelDatei) {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(jw))
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titelDatei))
}
const lauf = (...args) => spawnSync(process.execPath, ['--import', TSX, WERKZEUG, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 120_000, windowsHide: true })
let faelle = 0
const ok = (name) => {
  faelle += 1
  console.log(`  ✓ ${name}`)
}

try {
  lege({ titles: titel })
  const kopf = '40 Prime-Wege, 18 bekämen eine gti-Adresse, 20 mit JustWatch-Angebot ohne eindeutige Wahl'
  const zeilenSoll = [
    `  1 1 | https://p.test/1 → ${uuid(1)} | Aniverse/ | Ton ? | dub=false`,
    `  100 G100 | https://p.test/100 → ${uuid(100)} | Prime/BUY, Aniverse/FLATRATE | Ton de+ja | dub=true`,
    ...Array.from({ length: 16 }, (_, i) => 101 + i).map((n) => `  ${n} G${n} | https://p.test/${n} → ${uuid(n)} | Aniverse/FLATRATE | Ton de | dub=true`),
  ]
  const ohneSoll = [
    '  2 Zwei (2 Prime-Wege, dub=true)',
    '  2 Zwei (2 Prime-Wege, dub=false)',
    '  7 Sieben (1 Prime-Wege, dub=false)',
    ...Array.from({ length: 17 }, (_, i) => 200 + i).map((n) => `  ${n} O${n} (1 Prime-Wege, dub=true)`),
  ]
  const r = lauf()
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, [kopf, ...zeilenSoll.slice(0, 15), 'ohne Wahl:', ...ohneSoll.slice(0, 15), ''].join('\n'))
  ok('Standardlauf: Zahlen, je Liste die ersten 15 Zeilen')

  const alle = lauf('--alle')
  assert.equal(alle.status, 0, alle.stderr)
  assert.equal(alle.stdout, [kopf, ...zeilenSoll, 'ohne Wahl:', ...ohneSoll, ''].join('\n'))
  ok('--alle: beide Listen vollständig (18 Wahlen, 20 ohne Wahl)')

  // Kein Schreiben: die Wurzel enthält danach nur die beiden Eingabedateien.
  assert.deepEqual(readdirSync(join(wurzel, 'data')), ['justwatch-audio.json'])
  assert.deepEqual(readdirSync(join(wurzel, 'public', 'data')), ['titles.json'])
  ok('schreibt nichts in den Bestand')

  lege(titel)
  const nackt = lauf()
  assert.equal(nackt.status, 0, nackt.stderr)
  assert.equal(nackt.stdout.split('\n')[0], kopf)
  ok('titles.json als bloße Liste (ohne Schlüssel titles) wird gelesen')

  rmSync(join(wurzel, 'data', 'justwatch-audio.json'))
  const weg = lauf()
  assert.notEqual(weg.status, 0)
  assert.match(weg.stderr, /justwatch-audio\.json/)
  assert.ok(existsSync(join(wurzel, 'public', 'data', 'titles.json')))
  ok('fehlende JustWatch-Datei: Fehler mit Dateiname')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`amazon-gti-trocken.test: ${faelle} Gruppen ok`)
