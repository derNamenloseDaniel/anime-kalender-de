/**
 * Test für den Standardweg der lokalen Datenbilanz (`lokaleAblagen` in tools/pr-datenbilanz.mjs, `--lokal` ohne `--basis-ordner/--kopf-ordner`, Auflage Prüfer PR 7430, N-768):
 * startet `bau-vergleich.mjs` (hier eine Attrappe, die ihre Argumente protokolliert und den Exit aus der Umgebung nimmt), wertet Exit 0/1 als Erfolg und alles andere als Abbruch,
 * bildet die Ablagepfade aus rev-parse und `ablageName` (Soll-Literale: `-auf-`, `-delta`, `-ersatz4`, `-katalog<sha1 von „x“, 10 Zeichen>`), liest `--kopf-ref` und den Katalog.
 * Wegwerf-Repo mit vier Commits; die Ablage des Baus liegt unter TMPDIR/bau-vergleich der Wegwerf-Wurzel.
 * Aufruf: node tools/pr-datenbilanz-lokal-weg.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const wurzel = mkdtempSync(join(tmpdir(), 'datenbilanz-weg-test-'))
const zuruck = process.cwd()
const umgebungAlt = { ...process.env }

try {
  const git = (...a) => {
    const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
    return r.stdout.trim()
  }
  git('init', '-q')
  const sha = {}
  for (const name of ['c1', 'c2', 'c3', 'c4']) {
    writeFileSync(join(wurzel, 'datei.txt'), name)
    git('add', 'datei.txt')
    git('commit', '-q', '-m', name)
    sha[name] = git('rev-parse', 'HEAD')
    git('tag', name)
  }
  assert.equal(new Set(Object.values(sha)).size, 4, 'vier verschiedene Commits')

  // Attrappe für bau-vergleich: Argumente ins Protokoll, Exit aus FAKE_EXIT.
  const attrappe = join(wurzel, 'attrappe-bau-vergleich.mjs')
  writeFileSync(attrappe, "import { appendFileSync } from 'node:fs'\nappendFileSync(process.env.FAKE_PROTOKOLL, process.argv.slice(2).join(' ') + '\\n')\nprocess.exit(Number(process.env.FAKE_EXIT))\n")
  const protokoll = join(wurzel, 'aufrufe.txt')
  writeFileSync(protokoll, '')
  writeFileSync(join(wurzel, 'katalog.json'), 'x')

  // Die Ablage von bau-vergleich liegt unter dem Temp-Ordner; er zeigt auf die Wegwerf-Wurzel, die Umgebung des Baus ist leer.
  for (const n of ['REIHEN_QUELLE', 'SITE_URL', 'BAU_QUARANTAENE', 'BAU_VERGLEICH_KATALOG']) delete process.env[n]
  process.env.TMPDIR = wurzel
  process.env.TEMP = wurzel
  process.env.TMP = wurzel
  process.env.FAKE_PROTOKOLL = protokoll
  process.chdir(wurzel)
  const { lokaleAblagen } = await import(pathToFileURL(join(zuruck, 'tools', 'pr-datenbilanz.mjs')).href)
  const ablagen = join(wurzel, 'bau-vergleich')
  const zwoelf = (name) => sha[name].slice(0, 12)
  const aufrufe = () => readFileSync(protokoll, 'utf8').trim().split('\n')

  // Glied 1: Exit 0 (gleich), Basis c1, Kopf ohne --kopf-ref gleich HEAD (c4), ohne Katalog.
  process.env.FAKE_EXIT = '0'
  const a = lokaleAblagen({ 'basis-ref': 'c1' }, attrappe)
  assert.deepEqual(aufrufe(), ['c1 HEAD'], 'bau-vergleich bekommt Basis und HEAD')
  assert.deepEqual(a, {
    basis: join(ablagen, `${zwoelf('c1')}-auf-${zwoelf('c1')}-ersatz4`),
    kopf: join(ablagen, `${zwoelf('c4')}-auf-${zwoelf('c1')}-delta-ersatz4`),
    mitKatalog: false,
  })

  // Glied 2: Exit 1 (verschieden), andere Basis c2, --kopf-ref c3 (nicht HEAD), Katalog aus der Umgebung.
  process.env.FAKE_EXIT = '1'
  process.env.BAU_VERGLEICH_KATALOG = join(wurzel, 'katalog.json')
  process.env.SITE_URL = 'https://x.test'
  const b = lokaleAblagen({ 'basis-ref': 'c2', 'kopf-ref': 'c3' }, attrappe)
  delete process.env.SITE_URL
  assert.deepEqual(aufrufe(), ['c1 HEAD', 'c2 c3'], '--kopf-ref geht an bau-vergleich')
  assert.deepEqual(b, {
    basis: join(ablagen, `${zwoelf('c2')}-auf-${zwoelf('c2')}-ersatz4-katalog11f6ad8ec5-site_url-https_x.test`),
    kopf: join(ablagen, `${zwoelf('c3')}-auf-${zwoelf('c2')}-delta-ersatz4-katalog11f6ad8ec5-site_url-https_x.test`),
    mitKatalog: true,
  })

  // Jeder andere Exit bricht ab, kein Vergleich mit einer Ablage ohne Bau.
  for (const code of ['2', '3', '70']) {
    process.env.FAKE_EXIT = code
    assert.throws(() => lokaleAblagen({ 'basis-ref': 'c1' }, attrappe), new RegExp(`bau-vergleich Exit ${code}: kein Bau, keine Bilanz`), `Exit ${code}`)
  }
  assert.equal(aufrufe().length, 5, 'jeder Versuch hat bau-vergleich gestartet')

  // Ordnerpaar bleibt der kurze Weg: kein Start von bau-vergleich.
  process.env.FAKE_EXIT = '0'
  assert.deepEqual(lokaleAblagen({ 'basis-ordner': 'A', 'kopf-ordner': 'B' }, attrappe), { basis: 'A', kopf: 'B', mitKatalog: true })
  assert.equal(aufrufe().length, 5, 'mit Ordnerpaar läuft bau-vergleich nicht')
  console.log('pr-datenbilanz-lokal-weg.test.mjs: ok')
} finally {
  process.chdir(zuruck)
  for (const n of Object.keys(process.env)) if (!(n in umgebungAlt)) delete process.env[n]
  Object.assign(process.env, umgebungAlt)
  rmSync(wurzel, { recursive: true, force: true })
}
