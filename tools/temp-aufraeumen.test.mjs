/**
 * Tests für tools/temp-aufraeumen.mjs und tools/temp-muster.mjs (N-767, 19.12.2026). Gefaktes Temp: fremde Ordner, Dateien, Links und zu junge Ordner müssen bleiben;
 * nur alte Ordner mit Repo-Präfix und genau sechs Zeichen Rest gehen. Gefakte Repo-Wurzel liefert die Präfixe.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { main, plane, praefixZu } from './temp-aufraeumen.mjs'
import { istLeck, lecks, praefixeAus, repoPraefixe } from './temp-muster.mjs'

// Feste Uhr (N-767): alle Alter im Test rechnen von diesem Zeitpunkt aus.
const JETZT = Date.UTC(2026, 11, 19, 12)
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

// Muster: Leck-Erkennung und Präfixe.
pruefe('Leck: mkdtempSync ohne rm', istLeck("const d = mkdtempSync(join(tmpdir(), 'a-'))"))
pruefe('Leck: mkdtemp (async) ohne rm', istLeck("await fs.mkdtemp(path.join(os.tmpdir(), 'a-'))"))
pruefe('kein Leck: rmSync vorhanden', !istLeck("const d = mkdtempSync(join(tmpdir(), 'a-'))\nrmSync(d, { recursive: true })"))
pruefe('kein Leck: fs.promises.rm vorhanden', !istLeck("await fs.mkdtemp(join(tmpdir(), 'a-'))\nawait fs.rm(d, { recursive: true })"))
pruefe('kein Leck: ohne mkdtemp', !istLeck('const x = 1'))
pruefe('Präfixe: join und path.join/os.tmpdir', [...praefixeAus("mkdtempSync(join(tmpdir(), 'eins-'))\nmkdtempSync(path.join(os.tmpdir(), \"zwei-\"))")].join() === 'eins-,zwei-')
pruefe('Präfixe: Vorlagen-Text bis zum ersten $ oder /', [...praefixeAus('mkdtempSync(join(tmpdir(), `drei-${x}`))\nmkdtempSync(join(tmpdir(), \'vier-/x\'))')].sort().join() === 'drei-,vier-')

// Gefakte Repo-Wurzel mit zwei Dateien: eine leckt, eine nicht.
const wurzel = mkdtempSync(join(tmpdir(), 'temp-auf-wurzel-'))
const temp = mkdtempSync(join(tmpdir(), 'temp-auf-temp-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'pipeline'))
  writeFileSync(join(wurzel, 'tools', 'a.test.mjs'), "import { mkdtempSync } from 'node:fs'\nmkdtempSync(join(tmpdir(), 'probe-'))\n")
  writeFileSync(join(wurzel, 'pipeline', 'b.ts'), "mkdtempSync(join(tmpdir(), 'sauber-'))\nrmSync(x, { recursive: true })\n")
  const l = lecks(wurzel)
  pruefe('lecks: zwei Aufrufer, ein Leck (tools/a.test.mjs)', l.aufrufer.length === 2 && l.leck.join() === 'tools/a.test.mjs')
  pruefe('Repo-Präfixe aus der Wurzel: probe- und sauber-', repoPraefixe(wurzel).join() === 'probe-,sauber-')
  pruefe('längstes Präfix gewinnt', praefixZu('a2y-abruf-x1y2z3', ['a2y-', 'a2y-abruf-']) === 'a2y-abruf-' && praefixZu('fremd-123456', ['a2y-']) === null)

  const alt = (name, tage = 3) => {
    mkdirSync(join(temp, name))
    const t = new Date(JETZT - tage * 86400_000)
    utimesSync(join(temp, name), t, t)
  }
  alt('probe-AbC123') // alt, Repo-Präfix: geht
  alt('sauber-ZzZ999') // alt, Repo-Präfix: geht
  alt('probe-neu111', 0) // zu jung: bleibt
  alt('fremd-AbC123') // fremdes Präfix: bleibt
  alt('probe-zulang123') // Rest nicht sechs Zeichen: bleibt
  alt('probe') // kein Rest: bleibt
  writeFileSync(join(temp, 'probe-Datei1'), 'x') // Datei statt Ordner: bleibt
  let linkAngelegt = false
  try {
    symlinkSync(join(temp, 'fremd-AbC123'), join(temp, 'probe-Link12')) // Link: bleibt (unter Windows ohne Rechte entfällt der Fall)
    linkAngelegt = true
  } catch {
    // kein Link möglich: der Satz unten lässt ihn dann aus
  }
  alt('lauf-temp-Q1w2e3') // Ordner des Läufers: geht

  const plan = plane(temp, [...repoPraefixe(wurzel), 'lauf-temp-'], JETZT)
  pruefe('Plan: genau drei Ordner zum Löschen', plan.loeschen.sort().join() === 'lauf-temp-Q1w2e3,probe-AbC123,sauber-ZzZ999')
  pruefe('Plan: Zählung je Präfix (probe-: 2 Treffer, 1 alt)', plan.je.get('probe-')?.treffer === 2 && plan.je.get('probe-')?.alt === 1)

  const zeilen = []
  const trocken = main(['--temp', temp], { wurzel, jetzt: JETZT, ausgabe: (z) => zeilen.push(z) })
  pruefe('Trockenlauf: Exit 0, nichts gelöscht, Meldung nennt Trockenlauf', trocken === 0 && existsSync(join(temp, 'probe-AbC123')) && zeilen.at(-1).includes('Trockenlauf') && zeilen.some((z) => z.startsWith('probe-')))

  const scharf = main(['--loeschen', '--temp', temp], { wurzel, jetzt: JETZT, ausgabe: (z) => zeilen.push(z) })
  pruefe('--loeschen: die drei alten Ordner sind weg', scharf === 0 && !existsSync(join(temp, 'probe-AbC123')) && !existsSync(join(temp, 'sauber-ZzZ999')) && !existsSync(join(temp, 'lauf-temp-Q1w2e3')))
  pruefe('--loeschen: Fremdes, Junges, Datei, Link und Falschlanges bleiben', ['fremd-AbC123', 'probe-neu111', 'probe-zulang123', 'probe', 'probe-Datei1', ...(linkAngelegt ? ['probe-Link12'] : [])].every((n) => existsSync(join(temp, n))))
  pruefe('--loeschen: Meldung zählt 3 von 3', zeilen.at(-1).includes('3 von 3'))
  pruefe('--stunden mit Unsinn: Exit 1', main(['--temp', temp, '--stunden', 'x'], { wurzel, ausgabe: () => {} }) === 1)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(temp, { recursive: true, force: true })
}

if (fehler.length > 0) {
  console.error(`temp-aufraeumen.test: ${fehler.length} rot`)
  process.exit(1)
}
console.log('temp-aufraeumen.test: ok')
