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

import { flagWache, pruefeFlags } from './flags-pruefen.mjs'
import { flagWache as laeuferWache } from './mutationslaeufer.mjs'

// Kopiermuster der Kulisse in fester Form: tools/kopierlisten-importgraph.test.mjs prüft, dass die Importe der kopierten Werkzeuge darin vorkommen.
const KOPIE_MUSTER = /^(mutation|mutantenname-|ratsche-basis|pr-basis|zug-aktiv|kind-mit-limit|diff-mutanten|flags-pruefen|handbelege-doppel-entfernen\.mjs)/
const hier = dirname(fileURLToPath(import.meta.url))
const repo = resolve(hier, '..')
const quelle = resolve(process.argv[2] ?? hier)

// Reine Regel: Werte bekannter Flags werden übersprungen, Hilfe gewinnt, negative Zahlen sind kein Flag.
const bk = { '--test': 1, '--liste': 0 }
assert.deepEqual(pruefeFlags([], bk), { art: 'ok' })
assert.deepEqual(pruefeFlags(['--liste', '--test', '-x'], bk), { art: 'ok' }, 'Wert eines bekannten Flags ist kein Flag')
assert.deepEqual(pruefeFlags(['datei.json', '-1'], bk), { art: 'ok' }, 'negative Zahl ist kein Flag')
assert.deepEqual(pruefeFlags(['--liste', '--quatsch', '--zwei'], bk), { art: 'unbekannt', flag: '--quatsch' }, 'das erste unbekannte Flag wird genannt')
assert.deepEqual(pruefeFlags(['-x'], bk), { art: 'unbekannt', flag: '-x' })
assert.deepEqual(pruefeFlags(['--'], bk), { art: 'unbekannt', flag: '--' })
assert.deepEqual(pruefeFlags(['--quatsch', '-h'], bk), { art: 'hilfe' })
assert.deepEqual(pruefeFlags(['--help'], {}), { art: 'hilfe' })
assert.equal(flagWache(['--liste'], { name: 'x', nutzung: 'x', bekannt: bk }), null)

// N-722: Wert fehlt am Ende, Wert ist der nächste Schalter, Zahl-Flag mit Nicht-Zahl; gültige Gegenstücke (je Rolle zwei Glieder).
const zk = ['--timeout']
assert.deepEqual(pruefeFlags(['--test'], bk), { art: 'wertfehlt', flag: '--test', wert: undefined }, 'Wert fehlt am Ende')
assert.deepEqual(pruefeFlags(['m.json', '--liste', '--test'], bk), { art: 'wertfehlt', flag: '--test', wert: undefined }, 'Wert fehlt hinter anderem Flag')
assert.deepEqual(pruefeFlags(['--test', '--liste'], bk), { art: 'wertfehlt', flag: '--test', wert: '--liste' }, 'Wert ist der nächste Schalter')
assert.deepEqual(pruefeFlags(['--test', '--help'], bk), { art: 'wertfehlt', flag: '--test', wert: '--help' }, 'Wert ist --help: Fehler statt Hilfe')
assert.deepEqual(pruefeFlags(['--test', '--liste', '--liste', '--test', 'x'], bk), { art: 'wertfehlt', flag: '--test', wert: '--liste' }, 'der erste Wertfehler bleibt, auch wenn danach alles gültig ist')
assert.deepEqual(pruefeFlags(['--test', 'a', '--liste'], bk), { art: 'ok' }, 'gültig: Wert da, Schalter dahinter')
assert.deepEqual(pruefeFlags(['--test', '-x'], bk), { art: 'ok' }, 'gültig: Wert mit einem Strich')
assert.deepEqual(pruefeFlags(['--timeout', 'abc'], { '--timeout': 1 }, zk), { art: 'keinezahl', flag: '--timeout', wert: 'abc' }, 'Nicht-Zahl')
assert.deepEqual(pruefeFlags(['--timeout', ''], { '--timeout': 1 }, zk), { art: 'keinezahl', flag: '--timeout', wert: '' }, 'leerer Wert ist keine Zahl')
assert.deepEqual(pruefeFlags(['--timeout', '20'], { '--timeout': 1 }, zk), { art: 'ok' }, 'gültig: ganze Zahl')
assert.deepEqual(pruefeFlags(['--timeout', '2.5', '--test', 'x'], { '--timeout': 1, '--test': 1 }, zk), { art: 'ok' }, 'gültig: Dezimalzahl')
assert.deepEqual(pruefeFlags(['--timeout', 'abc'], { '--timeout': 1 }), { art: 'ok' }, 'ohne Zahl-Liste bleibt jeder Wert erlaubt')
assert.deepEqual(pruefeFlags(['--quatsch', '--test'], bk), { art: 'unbekannt', flag: '--quatsch' }, 'unbekanntes Flag vor Wertfehler')
assert.deepEqual(pruefeFlags(['--schieben', 'd', '1'], { '--schieben': 3 }), { art: 'wertfehlt', flag: '--schieben', wert: undefined }, 'Wert 3 von 3 fehlt')
assert.deepEqual(pruefeFlags(['--schieben', 'd', '1', '-1'], { '--schieben': 3 }), { art: 'ok' }, 'drei Werte, einer negativ')
// Schalter zwischen Flag und Werten (Befund Lauf 50468034667: `--schieben --mit-neuen <datei> 3 2` lief rot); nur die deklarierten Schalter, die Werte bleiben gezählt.
const sk = { '--schieben': 3, '--mit-neuen': 0 }
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '2'], sk, [], ['--mit-neuen']), { art: 'ok' }, 'gültig: deklarierter Schalter zwischen Flag und Werten')
assert.deepEqual(pruefeFlags(['--schieben', 'a.ts', '--mit-neuen', '3', '--mit-neuen', '2'], sk, [], ['--mit-neuen']), { art: 'ok' }, 'gültig: deklarierter Schalter mitten in den Werten')
assert.deepEqual(pruefeFlags(['--schieben', 'a.ts', '3', '2', '--mit-neuen'], sk, [], ['--mit-neuen']), { art: 'ok' }, 'gültig: Schalter hinter den Werten')
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '2'], sk), { art: 'wertfehlt', flag: '--schieben', wert: '--mit-neuen' }, 'ohne Deklaration bleibt der Schalter als Wert ein Fehler')
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '2'], sk, [], ['--andere']), { art: 'wertfehlt', flag: '--schieben', wert: '--mit-neuen' }, 'nur der deklarierte Schalter ist erlaubt')
assert.deepEqual(pruefeFlags(['--schieben', 'a.ts', '3', '--mit-neuen'], sk, [], ['--mit-neuen']), { art: 'wertfehlt', flag: '--schieben', wert: undefined }, 'der Schalter ersetzt keinen fehlenden Wert')
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '--liste'], { ...sk, '--liste': 0 }, [], ['--mit-neuen']), { art: 'wertfehlt', flag: '--schieben', wert: '--liste' }, 'ein anderer Schalter als Wert bleibt Fehler')
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '2', '--quatsch'], sk, [], ['--mit-neuen']), { art: 'unbekannt', flag: '--quatsch' }, 'Flag nach den Werten wird weiter geprüft')
assert.deepEqual(pruefeFlags(['--schieben', '--mit-neuen', 'a.ts', '3', '-x'], sk, [], ['--mit-neuen']), { art: 'ok' }, 'gültig: der letzte Wert hinter dem Schalter wird übersprungen')
const fehlerText = (argv) => {
  const zeilen = []
  const { error } = console
  console.error = (t) => zeilen.push(t)
  try {
    const code = flagWache(argv, { name: 'x.mjs', nutzung: 'x.mjs', bekannt: { '--json': 1, '--timeout': 1 }, zahlen: ['--timeout'] })
    return { code, text: zeilen.join('\n') }
  } finally { console.error = error }
}
const stummWache = (argv, opt) => {
  const { error } = console
  console.error = () => {}
  try { return flagWache(argv, opt) } finally { console.error = error }
}
const ohneWert = fehlerText(['l.json', '--json'])
assert.equal(ohneWert.code, 2)
assert.match(ohneWert.text, /--json braucht einen Wert, es kommt keiner/)
const schalterWert = fehlerText(['--json', '--timeout', '5'])
assert.equal(schalterWert.code, 2)
assert.match(schalterWert.text, /bekam den Schalter --timeout/)
const keineZahl = fehlerText(['--timeout', 'abc'])
assert.equal(keineZahl.code, 2)
assert.match(keineZahl.text, /braucht eine Zahl, bekam „abc“/)
assert.equal(flagWache(['--schieben', '--mit-neuen', 'a.ts', '3', '2'], { name: 'x', nutzung: 'x', bekannt: sk, zwischen: ['--mit-neuen'] }), null, 'flagWache reicht zwischen durch')
assert.equal(stummWache(['--schieben', '--mit-neuen', 'a.ts', '3', '2'], { name: 'x', nutzung: 'x', bekannt: sk }), 2, 'ohne zwischen: Exit 2')
assert.equal(fehlerText(['l.json', '--json', 'a.json', '--timeout', '20']).code, null)
assert.equal(fehlerText(['--timeout', '1', '--json', 'a.json']).code, null)
console.log('  ✓ reine Regel')

// Der Läufer trägt die Regel selbst (mutationsprobe.yml kopiert nur diese Datei aus main): gleiche Antworten, kein Nachbar-Import.
const stumm = (f) => {
  const { log, error } = console
  console.log = console.error = () => {}
  try { return f() } finally { Object.assign(console, { log, error }) }
}
assert.equal(stumm(() => laeuferWache(['--liste'])), 2)
assert.equal(stumm(() => laeuferWache(['m.json', '--test', '-x', '--cwd', '.'])), null, 'Werte bekannter Flags überspringen')
assert.equal(stumm(() => laeuferWache(['m.json', '--timeout', '-1'])), null, 'negative Zahl ist kein Flag')
assert.equal(stumm(() => laeuferWache(['--quatsch', '-h'])), 0)
assert.equal(stumm(() => laeuferWache(['--test', '--help'])), 2, 'Wert von --test ist --help: Fehler statt Hilfe')
assert.equal(stumm(() => laeuferWache(['m.json', '--json'])), 2, 'Wert fehlt am Ende')
assert.equal(stumm(() => laeuferWache(['--json', '--timeout', '5'])), 2, 'Wert ist der nächste Schalter')
assert.equal(stumm(() => laeuferWache(['m.json', '--timeout', 'abc'])), 2, 'Zahl-Flag mit Nicht-Zahl')
assert.equal(stumm(() => laeuferWache(['m.json', '-1'])), null, 'freie negative Zahl ist kein Flag')
assert.equal(stumm(() => laeuferWache(['m.json', '--timeout'])), 2, 'Zahl fehlt')
assert.equal(stumm(() => laeuferWache(['m.json', '--timeout', '2.5'])), null, 'Dezimalzahl gültig')
assert.equal(stumm(() => laeuferWache(['m.json', '--json', 'e.json', '--timeout', '20', '--cwd', '.', '--log', 'l'])), null, 'gültige Werte')
assert.equal(stumm(() => laeuferWache(['--', 'x'])), 2)
assert.equal(stumm(() => laeuferWache([])), null)
const alleine = mkdtempSync(join(tmpdir(), 'werkzeug-flags-alleine-'))
try {
  cpSync(join(quelle, 'mutationslaeufer.mjs'), join(alleine, 'mutationslaeufer.mjs'))
  const r = spawnSync(process.execPath, [join(alleine, 'mutationslaeufer.mjs'), '--help'], { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] })
  assert.equal(r.status, 0, `Läufer allein (ohne Nachbardateien): Exit ${r.status}\n${r.stderr.slice(0, 300)}`)
  assert.ok(r.stdout.includes('Aufruf'), 'Läufer allein: Nutzung fehlt')
} finally {
  rmSync(alleine, { recursive: true, force: true })
}
console.log('  ✓ Läufer allein')

const wurzel = mkdtempSync(join(tmpdir(), 'werkzeug-flags-'))
const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })

try {
  // Wegwerf-Repo: Werkzeuge kopieren, eine kleine Datei mit Test, die ein Mutationslauf wirklich verändern würde.
  mkdirSync(join(wurzel, 'tools'))
  for (const n of readdirSync(quelle)) {
    if (KOPIE_MUSTER.test(n) &&!n.endsWith('.test.mjs')) cpSync(join(quelle, n), join(wurzel, 'tools', n), { recursive: true })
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

  // N-722: Wert fehlt oder ist der nächste Schalter: Exit 2 vor jedem Dateizugriff (Befund N-716: `--json` ohne Datei endete spät mit EISDIR).
  const wertFaelle = [
    ['mutationslaeufer.mjs', ['tools/probe.mjs', '--json'], /--json braucht einen Wert/],
    ['mutationslaeufer.mjs', ['tools/probe.mjs', '--timeout', 'abc'], /--timeout braucht eine Zahl/],
    ['mutationslaeufer.mjs', ['tools/probe.mjs', '--test', '--json', 'e.json'], /bekam den Schalter --json/],
    ['diff-mutanten.mjs', ['--basis'], /--basis braucht einen Wert/],
    ['diff-mutanten.mjs', ['--test', '--liste'], /bekam den Schalter --liste/],
  ]
  for (const [wz, args, muster] of wertFaelle) {
    const r = spawnSync(process.execPath, [join('tools', wz), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] })
    const was = `${wz} ${args.join(' ')}`
    assert.equal(r.status, 2, `${was}: Exit ${r.status}\n${r.stdout}${r.stderr}`)
    assert.match(r.stderr, muster, was)
    assert.doesNotMatch(r.stderr, /EISDIR|ENOENT/, `${was}: es wurde schon gelesen`)
    assert.equal(stand(), '', `${was}: Arbeitsbaum verändert`)
    console.log(`  ✓ ${was}`)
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
