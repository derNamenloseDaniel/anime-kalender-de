/**
 * Test für die Flag-Wache der Werkzeuge, die Quelldateien verändern (N-175): `--help`/`-h` zeigt nur die Nutzung (Exit 0),
 * ein unbekanntes Flag endet mit Exit 2, beides ohne eine Datei anzufassen. Befund N-170: `diff-mutanten.mjs --help` startete
 * einen vollen Mutationslauf und mutierte dabei echte Quelldateien.
 * Aufruf: node tools/werkzeug-flags.test.mjs [werkzeug-ordner]   (Ordner: Stand der Werkzeuge, Vorgabe tools/ neben dieser Datei;
 * für den Basisbeleg ein Auszug von origin/zug). Alles läuft in einem Wegwerf-Repo unter os.tmpdir(), nie im Arbeitsbaum.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const repo = resolve(hier, '..')
const quelle = resolve(process.argv[2] ?? hier)

const wurzel = mkdtempSync(join(tmpdir(), 'werkzeug-flags-'))
const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })

try {
  // Wegwerf-Repo: Werkzeuge kopieren, eine kleine Datei mit Test, die ein Mutationslauf wirklich verändern würde.
  mkdirSync(join(wurzel, 'tools'))
  for (const n of readdirSync(quelle)) {
    if (/^(mutation|diff-mutanten|flags-pruefen|handbelege-doppel-entfernen\.mjs)/.test(n) && !n.endsWith('.test.mjs')) cpSync(join(quelle, n), join(wurzel, 'tools', n), { recursive: true })
  }
  symlinkSync(join(repo, 'node_modules'), join(wurzel, 'node_modules'), 'junction')
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), '- anilistId: 900001\n  platform: netflix\n\n- anilistId: 900001\n  platform: netflix\n')
  writeFileSync(join(wurzel, 'tools', 'probe.mjs'), 'export const f = (x) => x + 1\n')
  writeFileSync(join(wurzel, 'tools', 'probe.test.mjs'), "import { f } from './probe.mjs'\nif (f(1) !== 2) process.exit(1)\n")
  writeFileSync(join(wurzel, '.gitignore'), 'node_modules\n')
  git('init', '-q', '-b', 'main')
  git('add', '-A')
  git('commit', '-q', '-m', 'basis')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  writeFileSync(join(wurzel, 'tools', 'probe.mjs'), 'export const f = (x) => x + 1 // geändert\nexport const g = (x) => x * 2\n')
  git('commit', '-q', '-a', '-m', 'aenderung')
  const stand = () => git('status', '--porcelain').stdout
  const inhalt = (p) => readFileSync(join(wurzel, p), 'utf8')
  const vorher = { probe: inhalt('tools/probe.mjs'), belege: inhalt('data/dub-confirmed.yaml') }

  // Werkzeug, Flag, erwarteter Exit, Text, der in der Ausgabe stehen muss
  const werkzeuge = ['diff-mutanten.mjs', 'mutationslaeufer.mjs', 'mutationsanker.mjs', 'handbelege-doppel-entfernen.mjs']
  const faelle = [['--help', 0, 'Aufruf'], ['-h', 0, 'Aufruf'], ['--quatsch', 2, 'unbekannt'], ['-x', 2, 'unbekannt'], ['--help', 0, 'Aufruf', '--quatsch']]
  for (const w of werkzeuge) {
    assert.ok(existsSync(join(wurzel, 'tools', w)), `${w} fehlt im Auszug`)
    for (const [flag, exit, text, davor] of faelle) {
      const args = davor ? [davor, flag] : [flag]
      const r = spawnSync(process.execPath, [join('tools', w), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] })
      const aus = `${r.stdout}${r.stderr}`
      const was = `${w} ${args.join(' ')}`
      assert.equal(r.status, exit, `${was}: Exit ${r.status} statt ${exit}\n${aus.slice(0, 400)}`)
      assert.ok(aus.includes(text), `${was}: Ausgabe ohne „${text}“\n${aus.slice(0, 400)}`)
      assert.ok(!/Mutanten,|Mutationsanker \(|geschrieben/.test(aus.replace('(trocken — nichts geschrieben)', '')), `${was}: es lief mehr als die Nutzung\n${aus.slice(0, 400)}`)
      assert.equal(stand(), '', `${was}: Arbeitsbaum verändert\n${stand()}`)
      assert.equal(inhalt('tools/probe.mjs'), vorher.probe, `${was}: probe.mjs verändert`)
      assert.equal(inhalt('data/dub-confirmed.yaml'), vorher.belege, `${was}: Belege verändert`)
      console.log(`  ✓ ${was}`)
    }
  }

  // Bekannte Flags samt Werten bleiben erlaubt (keine Fehlalarme): negative Zahl als Wert, Flag-Wert mit Strich.
  const w = join('tools', 'mutationsanker.mjs')
  const r = spawnSync(process.execPath, [w, '--schieben', 'tools/probe.mjs', '1', '-1'], { cwd: wurzel, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] })
  assert.ok(!/unbekannt/.test(`${r.stdout}${r.stderr}`), `--schieben mit negativer Zahl fälschlich abgelehnt: ${r.stdout}${r.stderr}`)
  assert.equal(stand(), '', 'Schieben ohne Listen darf nichts ändern')
  console.log('  ✓ mutationsanker --schieben … -1 bleibt erlaubt')
  const t = spawnSync(process.execPath, [join('tools', 'handbelege-doppel-entfernen.mjs'), '--trocken'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] })
  assert.equal(t.status, 0, `--trocken muss laufen: ${t.stdout}${t.stderr}`)
  assert.equal(stand(), '', '--trocken schreibt nichts')
  console.log('  ✓ handbelege-doppel-entfernen --trocken bleibt erlaubt')
} finally {
  rmSync(join(wurzel, 'node_modules'), { force: true })
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('werkzeug-flags: ok')
