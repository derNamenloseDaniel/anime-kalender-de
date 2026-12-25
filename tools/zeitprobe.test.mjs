/**
 * Prozesstest der Zeitprobe (`tools/zeitprobe.mjs`) an einem Wegwerf-Repo: Bau, Arbeitslisten und Prüfungen sind Attrappen, die ihre Uhr und die Dateien
 * des Klons lesen. Fälle: Befund ab einem Tag (Exit 1), gewollter Befund (Exit 0), Bau an einem künftigen Tag rot, Bau heute rot (Exit 2), Ersatz-Cache
 * und mitgegebener Cache, eine nur einmal rote Prüfung zählt nicht, das Repo bleibt unberührt. Der Tag im Test ist relativ zum Bau von heute, keine echte Uhrzeit steht als Soll.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { probe } from './zeitprobe.mjs'

const WERKZEUG = path.join(import.meta.dirname, 'zeitprobe.mjs')
const ordner = mkdtempSync(path.join(tmpdir(), 'zeitprobe-test-'))
const repo = path.join(ordner, 'repo')
const temp = path.join(ordner, 'temp')
mkdirSync(temp)
const KENNUNG = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_GLOBAL: path.join(ordner, 'leer'), GIT_CONFIG_NOSYSTEM: '1' }
const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, ...KENNUNG } }).trim()
const schreibe = (pfad, text) => {
  mkdirSync(path.dirname(path.join(repo, pfad)), { recursive: true })
  writeFileSync(path.join(repo, pfad), typeof text === 'string' ? text : JSON.stringify(text))
}

// `tage`: 0 mit der Uhr von heute, 1 an jedem Zeitpunkt danach; den Beginn legt der erste Lauf neben den Klon.
const TAGE = `import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
if (!existsSync('../erster')) writeFileSync('../erster', String(Date.now()))
const tage = Date.now() - Number(readFileSync('../erster', 'utf8')) > 3600000 ? 1 : 0
`
// Der Pfad im Text wäre für den Abhängigkeitsgraphen eine Kante zum echten Bau, darum zusammengesetzt.
const BAU = ['pipeline', 'build.ts'].join('/')
const bau = (zusatz) => schreibe(BAU, `${TAGE}
if (existsSync('public/data/spur') || readFileSync('public/data/stand', 'utf8') !== 'eingecheckt') throw new Error('Spur des vorigen Zeitpunkts')
for (const datei of ['spur', 'stand']) writeFileSync('public/data/' + datei, 'gebaut')
console.log('CACHE ' + readdirSync('data/cache').sort().join(' ') + ' MODUS ' + process.env.BAU_VERGLEICH)
const katalog = 'data/cache/anilist-katalog.json'
if (existsSync(katalog)) console.log('KATALOG ' + JSON.stringify(JSON.parse(readFileSync(katalog)), ['geholtAm', 'eintraege', 'id', 'start']))
const abgerufen = 'data/cache/anilist-by-id.json'
if (existsSync(abgerufen)) console.log('ABGERUFEN ' + Object.values(JSON.parse(readFileSync(abgerufen))).map((m) => m.id + ' ' + m.status).join())
${zusatz}`)
schreibe('.gitignore', 'node_modules\ndata/cache\n')
schreibe('node_modules/tsx/package.json', { name: 'tsx', version: '0.0.0', type: 'module', exports: './leer.mjs' })
schreibe('node_modules/tsx/leer.mjs', '')
schreibe('tools/pruefe.mjs', `${TAGE}
const [name] = process.argv.slice(2)
console.log(name + ' MODUS ' + process.env.BAU_VERGLEICH + ' TAGE ' + (tage > 0))
if (name === 'check:frist' && tage >= 1) { console.log('✖ Titel 900001: Frist seit ' + tage + ' Tagen abgelaufen'); process.exit(1) }
if (name === 'check:wackelt' && !existsSync('../wackelt' + tage)) { writeFileSync('../wackelt' + tage, ''); console.log('✖ Titel 900005: Frist gerissen'); process.exit(1) }
if (name === 'check:immer') { console.log('✖ Titel 900002 fehlt'); process.exit(1) }
`)
schreibe('tools/check-logic-alle.mjs', `const [liste, name] = process.argv.slice(2)
if (Date.now() > 0 && name === 'check:logic') { console.log('[check:logic 1/1] pipeline/check-x.ts\\n✖ Titel 900003\\ncheck:logic: 1 von 1 Prüfungen rot:\\n  - pipeline/check-x.ts'); process.exit(1) }
console.log(liste)
`)
schreibe('pipeline/check-x.ts', "console.log('✖ Titel 900003')\nprocess.exit(1)\n")
const skript = (name) => `node tools/pruefe.mjs ${name}`
const SKRIPTE = ['data:arbeitslisten', 'data:validate', 'check:qualitaet', 'check:cr-termine', 'check:wiedervorlage', 'check:frist', 'check:wackelt', 'check:immer']
schreibe('package.json', { type: 'module', scripts: { ...Object.fromEntries(SKRIPTE.map((s) => [s, skript(s)])), 'check:bestand': 'npm run check:frist && npm run check:wackelt && npm run check:immer && npm run check:bestand-liste' } })
schreibe('public/data/titles.json', [{ id: 900001, titleRomaji: 'A', streams: [] }])
schreibe('public/data/franchises.json', { a: [{ id: 900001, name: 'A', jpStart: '2020-01-01' }] })
schreibe('public/data/ohne-synchro.json', [{ id: 900002, titleRomaji: 'B', jpStart: '2027-02' }])
schreibe('public/data/meta.json', { generatedAt: '2026-12-25T00:00:00.000Z' })
schreibe('data/anisearch-dubs.json', { 900002: 'p' })
schreibe('public/data/stand', 'eingecheckt')
schreibe('data/verweise-entfernt.json', { verweise: [] })
schreibe('tools/zeitprobe-gewollt.json', [])
bau('')
git('init', '-q')
git('add', '-A')
git('commit', '-qm', 'Stand')

const laufe = (...args) => {
  const r = spawnSync(process.execPath, [WERKZEUG, '--repo', repo, '--tage', '1', ...args], { encoding: 'utf8', timeout: 240_000, windowsHide: true, env: { ...process.env, CI: 'true', TMPDIR: temp, TEMP: temp, TMP: temp } })
  return { status: r.status, text: r.stdout + r.stderr }
}
const ablage = path.join(ordner, 'ablage')
const lies = (zeitpunkt, datei) => readFileSync(path.join(ablage, zeitpunkt, datei), 'utf8')

try {
  // Befund allein durch Zeitablauf, mit der ganzen Prüfliste
  const erst = laufe('--mit-logik', '--ablage', ablage)
  assert.equal(erst.status, 1, erst.text)
  assert.match(erst.text, /Zeitprobe: 1 Befunde kommen allein durch Zeitablauf:\n {2}check:frist\n {4}ab \S+ 12:00 UTC \(grün [^)]+\): ✖ Titel 900001: Frist seit 1 Tagen abgelaufen\n$/, erst.text)
  assert.doesNotMatch(erst.text, /90000[235]/, 'was heute schon rot ist und was allein gefahren grün wird, bleibt draußen')
  const zeitpunkte = readdirSync(ablage).sort()
  assert.equal(zeitpunkte.length, 4, 'heute und drei Zeitpunkte morgen')
  assert.match(lies(zeitpunkte[0], 'data-build.log'), /^CACHE anilist-by-id\.json anilist-katalog\.json anilist-media\.json dub-confidence\.json MODUS 1$/m, 'Ersatz-Cache samt Katalog, Bau im Vergleichsmodus')
  const KATALOG = 'KATALOG {"geholtAm":"2026-12-25T00:00:00.000Z","eintraege":[{"id":900001,"start":"2020-01-01"},{"id":900002,"start":"2027-02"}]}'
  for (const z of zeitpunkte) assert.equal(/^KATALOG.*$/m.exec(lies(z, 'data-build.log'))[0], KATALOG, 'der Katalog kommt an jedem Zeitpunkt aus dem Bestand des Klons')
  assert.match(lies(zeitpunkte[0], 'data-build.log'), /^ABGERUFEN 900001 RELEASING,900002 null$/m, 'dazu die geplanten Titel hinter dem Toggle')
  assert.match(lies(zeitpunkte[0], 'check-frist.log'), /check:frist MODUS undefined TAGE false/, 'der Vergleichsmodus gilt nur dem Bau')
  assert.match(lies(zeitpunkte[1], 'data-arbeitslisten.log'), /TAGE true/, 'auch die Arbeitslisten sehen die gestellte Uhr')
  assert.deepEqual(zeitpunkte.map((z) => existsSync(path.join(ablage, z, 'check-logic.log'))), [true, false, false, true], 'check:logic heute und am letzten Zeitpunkt')
  assert.equal(erst.text.match(/check:wackelt: Exit 1, \d+ s/g).length, 2, 'heute und morgen je einmal rot')
  assert.equal(erst.text.match(/pipeline\/check-x\.ts: Exit 1/g).length, 1, 'eine heute schon rote Prüfung läuft später nicht noch einmal')
  assert.match(lies(zeitpunkte[0], 'pipeline-check-x.ts.log'), /900003/)
  assert.equal(erst.text.match(/data:validate: Exit 0/g).length, 4, 'Grünes läuft je Zeitpunkt einmal')
  assert.deepEqual(readdirSync(temp).filter((f) => f.startsWith('zeitprobe-')), [], 'der Klon ist weg')
  assert.equal(git('status', '--porcelain'), '', 'das Repo bleibt unberührt')
  assert.equal(existsSync(path.join(repo, 'node_modules/tsx/leer.mjs')), true, 'node_modules ist nur verlinkt')

  // Derselbe Befund als gewollt, mit eigenem Cache; gelesen wird nur, was die Probe braucht
  schreibe('tools/zeitprobe-gewollt.json', [{ pruefung: 'check:frist', muster: 'Titel 900001', abTagen: 0, grund: 'Wiedervorlage' }])
  mkdirSync(path.join(ordner, 'cache'))
  writeFileSync(path.join(ordner, 'cache/eigen.json'), '{}')
  rmSync(ablage, { recursive: true })
  const zweit = laufe('--punkt', erst.text.match(/morgen: (\S+)/)[1], '--cache', path.join(ordner, 'cache'), '--ablage', ablage)
  assert.equal(zweit.status, 0, zweit.text)
  assert.match(zweit.text, /Zeitprobe: Kein Befund kommt allein durch Zeitablauf\.\nGewollt \(tools\/zeitprobe-gewollt\.json\): 1\n {2}check:frist\n.*\[Wiedervorlage\]\n$/)
  assert.equal(readdirSync(ablage).length, 2)
  assert.match(lies(readdirSync(ablage)[0], 'data-build.log'), /^CACHE eigen\.json MODUS 1$/m)
  assert.doesNotMatch(zweit.text, /check:logic/)

  // Der Cache des Repos hat Vorrang vor dem Ersatz; der Bau bricht erst morgen ab, dahinter läuft an dem Tag nichts mehr
  schreibe(path.join('data', 'cache', 'repo.json'), '{}')
  bau("if (tage >= 1) { console.error('✖ Titel 900004: Bau rot'); process.exit(1) }")
  git('commit', '-qam', 'Bau bricht morgen')
  rmSync(ablage, { recursive: true })
  const dritt = laufe('--punkt', erst.text.match(/morgen: (\S+)/)[1], '--ablage', ablage)
  assert.equal(dritt.status, 1, dritt.text)
  assert.match(dritt.text, /Zeitprobe: 1 Befunde.*\n {2}data:build\n.*✖ Titel 900004: Bau rot\n$/)
  assert.match(lies(readdirSync(ablage)[0], 'data-build.log'), /^CACHE repo\.json/m)
  assert.deepEqual(readdirSync(path.join(ablage, readdirSync(ablage).sort()[1])).sort(), ['data-arbeitslisten.log', 'data-build.log'])

  // Bau schon heute rot, unbekannter Stand, kein Zeitpunkt
  bau("process.kill(process.pid, 'SIGKILL')")
  git('commit', '-qam', 'Bau rot')
  const rot = laufe()
  assert.equal(rot.status, 2, rot.text)
  assert.match(rot.text, /Zeitprobe unbrauchbar: Error: der Bau scheitert schon mit der Uhr von heute \(Ausgaben mit --ablage\)/)
  assert.doesNotMatch(rot.text, /morgen/, 'kein weiterer Zeitpunkt')
  assert.equal(laufe('--basis', 'HEAD~1', '--punkt', erst.text.match(/morgen: (\S+)/)[1]).status, 1, '--basis nimmt den Stand davor')
  assert.equal(laufe('--punkt', '1999').status, 2)
  assert.match(laufe('--punkt', '1999').text, /kein Zeitpunkt passt/)
  const ohneTage = spawnSync(process.execPath, [WERKZEUG, '--punkt', '1999'], { encoding: 'utf8', timeout: 60_000, windowsHide: true })
  assert.match(ohneTage.stderr, /kein Zeitpunkt passt/, 'ohne --tage gilt der ganze Horizont')
  assert.deepEqual(readdirSync(temp).filter((f) => f.startsWith('zeitprobe-')), [], 'auch nach einem Fehler ist der Klon weg')

  // Reihenfolge: heute zuerst, mit der ganzen Liste nur, wenn ein Zeitpunkt sie braucht
  const gefahren = []
  const fahre = async (p) => (gefahren.push(`${p.name} ${p.alles}`), { 'data:build': { status: 0 } })
  const ergebnis = await probe('T', [{ name: 'a', alles: false }, { name: 'b', alles: true }], fahre)
  assert.deepEqual(gefahren, ['heute true', 'a false', 'b true'])
  assert.deepEqual([ergebnis.heute.iso, ergebnis.punkte.length], ['T', 2])
  await probe('T', [{ name: 'a', alles: false }], fahre)
  assert.equal(gefahren[3], 'heute false')
  console.log('zeitprobe: alle Fälle grün')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
