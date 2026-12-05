/**
 * Test für tools/auftrag-vorflug.mjs. Fälle aus den Lehren vom 30.11.–04.12.2026: nicht versionierte mockups/index.html,
 * gemergter PR 5521, vergebene Scheibe (PR 5719), neue Datei darf nicht gemeldet werden. Kein Netz: gh steht als Attrappe,
 * git läuft in einem Wegwerf-Repo. Danach Mutanten: je Bedingung der Quelle eine Änderung an einer Kopie, die Fälle müssen rot werden.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const QUELLE = fileURLToPath(new URL('./auftrag-vorflug.mjs', import.meta.url))
const HEUTE = '2026-12-05'

const AUFTRAG = [
  'Bauauftrag Mockup-Umbau Staffelreiter',
  'Lies mockups/index.html und tools/vorhanden.mjs. Baue neu tools/neue-datei.mjs.',
  'Zum Schluss lies tools/neue-datei.mjs noch einmal. Lies den neuen Stand von mockups/alt.html.',
  'Baue neu tools/zwei.mjs mit Test tools/zwei.test.mjs.',
  'Baut auf PR 5521 auf, siehe auch #5719, PR 5900 und PR 5999; Platzhalter pipeline/...ts bleiben außen vor.',
  'Danach npm run check:logic und npm run gibtsnicht, dann `npm run <ziel>`.',
].join('\n')

/** Attrappe für git/gh; `anfragen` zeichnet die Suchen auf. */
function attrappe() {
  const anfragen = []
  const prs = {
    5521: { state: 'MERGED', mergedAt: '2026-12-01T10:00:00Z', title: 'Doppelarbeit-Fix' },
    5719: { state: 'CLOSED', mergedAt: null, title: 'Scheibe S6' },
    5900: { state: 'OPEN', mergedAt: null, title: 'Anderes' },
  }
  return {
    anfragen,
    versioniert: (p) => p === 'tools/vorhanden.mjs',
    prZustand: (n) => prs[n] ?? null,
    prSuche(zustand, suche) {
      anfragen.push(`${zustand}:${suche}`)
      if (zustand === 'offen' && suche === 'Staffelreiter') return [{ number: 6001, title: 'Staffelreiter Mockup bauen' }]
      if (zustand === 'gemergt' && suche.startsWith('Umbau')) return [{ number: 6002, title: 'Umbau anderer Dinge' }]
      if (zustand === 'gemergt' && suche.startsWith('Mockup')) return [{ number: 6003, title: 'Mockup Farben' }]
      return []
    },
    npmSkripte: () => new Set(['check:logic']),
  }
}

/** Alle Fälle gegen ein Modul; wirft beim ersten Fehler. */
function faelle(m) {
  const a = attrappe()
  const { befunde, neu } = m.vorflug(AUFTRAG, a, HEUTE)
  const zeilen = befunde.map((b) => b.text)
  const hat = (teil) => zeilen.some((z) => z.includes(teil))

  assert.ok(hat('mockups/index.html nicht versioniert'), 'Fall mockups/index.html: nicht versioniert gemeldet')
  assert.ok(!hat('tools/vorhanden.mjs'), 'versionierter Pfad wird nicht gemeldet')
  assert.ok(!hat('neue-datei'), 'neu angelegte Datei wird nicht gemeldet, auch bei späterer Erwähnung ohne Hinweis')
  assert.deepEqual(neu, ['tools/neue-datei.mjs', 'tools/zwei.mjs', 'tools/zwei.test.mjs'], 'neue Dateien werden als neu gezählt, auch die zweite einer Aufzählung')
  assert.ok(hat('mockups/alt.html nicht versioniert'), '„neuen Stand von <Pfad>“ ist kein Anlegen: der Pfad wird geprüft')
  assert.ok(!hat('pipeline/'), 'Platzhalter pipeline/...ts ist kein Pfad')

  assert.ok(hat('PR 5521 schon gemergt am 2026-12-01'), 'Fall PR 5521: gemergt mit Datum')
  assert.ok(hat('PR 5719 geschlossen'), 'Fall #5719: geschlossen')
  assert.ok(!hat('PR 5900'), 'offener PR ist kein Befund')
  assert.ok(hat('PR 5999 nicht gefunden'), 'unbekannter PR wird gemeldet')

  assert.deepEqual(a.anfragen.filter((q) => q.startsWith('offen:')), ['offen:Staffelreiter', 'offen:Bauauftrag', 'offen:Mockup'], 'die drei längsten Wörter, offen')
  assert.deepEqual(a.anfragen.filter((q) => q.startsWith('gemergt:')), ['gemergt:Staffelreiter merged:>=2026-12-02', 'gemergt:Bauauftrag merged:>=2026-12-02', 'gemergt:Mockup merged:>=2026-12-02'], 'gemergte der letzten 3 Tage')
  assert.ok(hat('mögliche Doppelarbeit: PR 6001 (offen)'), 'ähnlicher offener PR (zwei gemeinsame Wörter)')
  assert.ok(!hat('PR 6002') && !hat('PR 6003'), 'ein gemeinsames Wort allein ist keine Doppelarbeit')

  assert.ok(hat('npm run gibtsnicht fehlt'), 'unbekanntes npm-Skript')
  assert.ok(!hat('check:logic') && !hat('<ziel>'), 'bekanntes Skript und Platzhalter sind kein Befund')
  assert.deepEqual(m.npmSkripte('Dann npm run check:logic. Und `npm run a-b`, npm run x:y.z.'), ['check:logic', 'a-b', 'x:y.z'], 'Satzzeichen am Skriptnamen gehören nicht dazu')
  assert.equal(befunde.length, 7, 'Befunde: zwei Pfade, 5521, 5719, 5999, Doppelarbeit, Skript')

  const sauber = m.vorflug('Titelzeile\nLies tools/vorhanden.mjs', attrappe(), HEUTE)
  assert.equal(sauber.befunde.length, 0, 'sauberer Auftrag: kein Befund')
  assert.equal(m.main([], 'Titelzeile\nLies tools/vorhanden.mjs', attrappe(), HEUTE, () => {}), 0, 'Exit 0 ohne Befund')
  const ausgabe = []
  assert.equal(m.main([], AUFTRAG, attrappe(), HEUTE, (z) => ausgabe.push(z)), 1, 'Exit 1 bei Befund')
  assert.match(ausgabe.join('\n'), /Vorflug: 7 Befunde$/, 'Schlusszeile mit Zahl')
  const json = []
  m.main(['--json'], AUFTRAG, attrappe(), HEUTE, (z) => json.push(z))
  let roh = null
  try {
    roh = JSON.parse(json[0])
  } catch {
    assert.fail('--json: Ausgabe ist kein JSON')
  }
  assert.equal(roh.befunde, 7, '--json: Zahl der Befunde')
  assert.equal(roh.liste.length, 7, '--json: Liste')
  const kaputt = { ...attrappe(), prZustand: () => { throw new Error('gh hängt') } }
  const meldung = []
  assert.equal(m.main([], AUFTRAG, kaputt, HEUTE, () => {}, (z) => meldung.push(z)), 2, 'Abruffehler: Exit 2, nicht der Befund-Exit 1')
  assert.match(meldung.join(''), /Abruf fehlgeschlagen: gh hängt/, 'Abruffehler: Meldung mit Ursache')
}

// 1. Fälle gegen die echte Quelle
faelle(await import(pathToFileURL(QUELLE).href))

// 2. echtes git im Wegwerf-Repo: untracked/ignoriert zählt als nicht versioniert; Prozess mit Datei und stdin
const repo = mkdtempSync(join(tmpdir(), 'vorflug-repo-'))
try {
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: repo, timeout: 30000, stdio: 'pipe' })
  git('init', '-q')
  mkdirSync(join(repo, 'tools'))
  mkdirSync(join(repo, 'mockups'))
  writeFileSync(join(repo, 'tools/da.mjs'), 'x\n')
  writeFileSync(join(repo, 'package.json'), JSON.stringify({ scripts: { gut: 'x' } }))
  writeFileSync(join(repo, '.gitignore'), 'mockups/\n')
  writeFileSync(join(repo, 'mockups/index.html'), '<p>lokal</p>')
  git('add', '.gitignore', 'tools/da.mjs', 'package.json')
  git('commit', '-q', '-m', 'basis')
  git('update-ref', 'refs/remotes/origin/zug', 'HEAD')
  const m = await import(pathToFileURL(QUELLE).href)
  const abruf = m.echterAbruf({ cwd: repo })
  assert.equal(abruf.versioniert('tools/da.mjs'), true, 'echtes git: versionierte Datei')
  assert.equal(abruf.versioniert('mockups/index.html'), false, 'echtes git: ignorierte Datei auf der Platte ist nicht versioniert')
  assert.equal(abruf.versioniert('tools/fehlt.mjs'), false, 'echtes git: fehlende Datei')
  assert.deepEqual([...abruf.npmSkripte()], ['gut'], 'echtes git: package.json auf origin/zug')

  const datei = join(repo, 'auftrag.txt')
  writeFileSync(datei, 'ab\nLies mockups/index.html und tools/da.mjs, npm run gut.\n')
  const lauf = spawnSync(process.execPath, [QUELLE, datei], { cwd: repo, encoding: 'utf8', timeout: 30000 })
  assert.equal(lauf.status, 1, `Prozess: Exit 1 bei Befund (${lauf.stderr})`)
  assert.match(lauf.stdout, /nicht versioniert/, 'Prozess: Meldezeile')
  assert.match(lauf.stdout, /Vorflug: 1 Befunde\n$/, 'Prozess: Schlusszeile')
  const sauber = spawnSync(process.execPath, [QUELLE], { cwd: repo, input: 'ab\nLies tools/da.mjs und npm run gut.\n', encoding: 'utf8', timeout: 30000 })
  assert.equal(sauber.status, 0, `Prozess über stdin: Exit 0 (${sauber.stderr})`)
  assert.match(sauber.stdout, /Vorflug: 0 Befunde/, 'Prozess über stdin: Schlusszeile')
} finally {
  rmSync(repo, { recursive: true, force: true })
}

// 3. Mutanten: je Bedingung eine Änderung an einer Kopie; die Fälle müssen rot werden
const quelle = readFileSync(QUELLE, 'utf8')
const MUTANTEN = [
  ['Neu-Hinweis wirkungslos', 'NEU_HINWEIS = /\\b(neu\\w*|anlege\\w*|anlegen|angelegt|baue|bauen)$/i', 'NEU_HINWEIS = /\\b(zzzz)$/i'],
  ['Neu-Hinweis gilt für jedes „neu“ im Umfeld', '|baue|bauen)$/i', '|baue|bauen)\\b/i'],
  ['Aufzählung erbt „neu“ nicht', 'vorher.neu && AUFZAEHLUNG', 'false && AUFZAEHLUNG'],
  ['Abruffehler gibt Exit 1', 'return 2', 'return 1'],
  ['Neu geht bei späterer Erwähnung verloren', 'if (!gefunden.has(pfad) || neu) gefunden.set(pfad, neu)', 'gefunden.set(pfad, neu)'],
  ['Versioniert-Prüfung umgekehrt', 'else if (!abruf.versioniert(pfad))', 'else if (abruf.versioniert(pfad))'],
  ['Platzhalter mit ".." zählt als Pfad', "if (pfad.includes('..')) continue", ''],
  ['MERGED nicht gemeldet', "pr.state === 'MERGED'", "pr.state === 'XMERGED'"],
  ['CLOSED nicht gemeldet', "pr.state === 'CLOSED'", "pr.state === 'XCLOSED'"],
  ['Unbekannter PR nicht gemeldet', 'if (!pr) befunde.push', 'if (!pr) void'],
  ['#-Nummer nicht erkannt', '/(?<![\\w&#])#(\\d{2,})\\b/g', '/(?<![\\w&#])#X(\\d{2,})\\b/g'],
  ['nur zwei Titelwörter', 'const WOERTER = 3', 'const WOERTER = 2'],
  ['Fenster 4 statt 3 Tage', 'const TAGE_GEMERGT = 3', 'const TAGE_GEMERGT = 4'],
  ['Fenster 2 statt 3 Tage', 'const TAGE_GEMERGT = 3', 'const TAGE_GEMERGT = 2'],
  ['Gemergte ohne Datumsgrenze gesucht', '`${w} merged:>=${seit}`', 'w'],
  ['Offene PRs nicht gesucht', "['offen', w], ", ''],
  ['ein gemeinsames Wort genügt', 'Math.min(2, woerter.length)', 'Math.min(1, woerter.length)'],
  ['Skriptname schluckt Satzzeichen', '([A-Za-z0-9]+(?:[:._-][A-Za-z0-9]+)*)', '([A-Za-z0-9:._-]+)'],
  ['npm-Skript-Prüfung umgekehrt', '.filter((s) => !bekannt.has(s))', '.filter((s) => bekannt.has(s))'],
  ['Exit 0 trotz Befund', 'ergebnis.befunde.length > 0 ? 1 : 0', 'ergebnis.befunde.length > 0 ? 0 : 0'],
  ['Schlusszeile falsch gezählt', '`Vorflug: ${befunde.length} Befunde`', '`Vorflug: ${befunde.length + 1} Befunde`'],
  ['--json ignoriert', 'if (json) return', 'if (false) return'],
]
const dir = mkdtempSync(join(tmpdir(), 'vorflug-mutant-'))
// Die Kopie liegt im Temp-Ordner: relative Importe zeigen auf absolute Adressen, sonst wirft schon der Import (Prüfer 9698f7ce).
const absolut = (text) => text.replace(/from '\.\/([^']+)'/g, (_, d) => `from '${pathToFileURL(join(dirname(QUELLE), d)).href}'`).replace(/from '\.\.\/([^']+)'/g, (_, d) => `from '${pathToFileURL(join(dirname(QUELLE), '..', d)).href}'`)
let rot = 0
try {
  // Kontrollmutant ohne Änderung: muss grün sein, sonst beweist „rot“ unten nichts.
  const kontrolle = join(dir, 'kontrolle.mjs')
  writeFileSync(kontrolle, absolut(quelle))
  faelle(await import(pathToFileURL(kontrolle).href))
  for (const [name, von, nach] of MUTANTEN) {
    assert.equal(quelle.split(von).length - 1, 1, `Mutant „${name}“: Anker genau einmal in der Quelle`)
    const datei = join(dir, `mutant-${rot}.mjs`)
    writeFileSync(datei, absolut(quelle.replace(von, () => nach)))
    let rotGeworden = false
    const modul = await import(pathToFileURL(datei).href) // Importfehler (fehlender Pfad, Syntax) wirft hier und beweist nichts
    try {
      faelle(modul)
    } catch (e) {
      if (!(e instanceof assert.AssertionError)) throw e // ein Absturz im Prüfling ist kein Beleg, dass ein Fall die Änderung bemerkt
      rotGeworden = true // ein Fall hat die Änderung per Assertion bemerkt
    }
    assert.ok(rotGeworden, `Mutant „${name}“ überlebt`)
    rot += 1
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
console.log(`auftrag-vorflug.test: ok (Mutanten rot ${rot}/${MUTANTEN.length})`)
