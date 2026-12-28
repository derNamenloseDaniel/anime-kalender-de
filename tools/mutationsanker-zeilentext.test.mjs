/**
 * Tests zum Ziel vom 28.12.2026: Ein PR, der nur Zeilen verschiebt, ändert keine Mutantenliste, und kein Mutant trifft dabei still eine andere Stelle.
 * Suche mit `zeilentext` (`findeStelle`, `zeilentextFuer` in tools/mutationslaeufer.mjs), was `--ankern` anfasst und was nicht (tools/mutationsanker-ankern.mjs),
 * und dieselbe Quelle verschoben durch Wächter und Ratsche. Die Prozessfälle fahren die echte Kommandozeile in Wegwerf-Repos.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mutantenListe } from './diff-mutanten.mjs'
import { ohneZeilenwert } from './merge-verlust-probe.mjs'
import { ankerFehler, gemerkt } from './mutationsanker.mjs'
import { setzeOrt } from './mutationsanker-schieben.mjs'
import { verrutschteStellen } from './mutationsanker-zeilen.mjs'
import { ZEILENTEXT_MAX, findeStelle, normalisiereListe, zeileVon, zeilentextFuer } from './mutationslaeufer.mjs'

const CLI = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
const fehler = []
const pruefe = (name, ist, soll) => {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}\n      ist  ${JSON.stringify(ist)}\n      soll ${JSON.stringify(soll)}`)
}

// 1 kopf, 2 return 1 (eins), 3 leer, 4 zwei, 5 return 1 (zwei), 6 drei, 7 return 2, 8 einmalig
const Q = ['kopf', '  return 1 // eins', '', 'zwei', 'return 1', 'drei', 'return 2', 'einmalig'].join('\n')
/** Fundzeile oder Fehlertext. */
const wo = (text, a) => {
  const s = findeStelle(text, { ersetze: 'X', ...a })
  return s.fehler ?? zeileVon(text, s.index)
}

// --- Suche ---------------------------------------------------------------------------------------------------------------------------
pruefe('zeilentext wählt die Zeile, die falsche Nummer daneben ist egal', wo(Q, { suche: 'return', zeile: 2, zeilentext: 'return 2' }), 7)
pruefe('zeilentext wählt auch ohne zeile', wo(Q, { suche: 'return', zeilentext: 'return 1' }), 5)
pruefe('Einrückung zählt nicht', wo(Q, { suche: 'return', zeilentext: 'return 1 // eins' }), 2)
pruefe('ein Teil der Zeile genügt nicht', wo(Q, { suche: 'return', zeile: 2, zeilentext: 'return 1 //' }), 'nicht gefunden: zeilentext passt auf keine Fundstelle')
pruefe('zeilentext auf einer Zeile ohne den Suchtext ist keine Fundstelle', wo(Q, { suche: 'return', zeilentext: 'zwei' }), 'nicht gefunden: zeilentext passt auf keine Fundstelle')
pruefe('auch bei einer einzigen Fundstelle muss zeilentext passen: der gemeinte Zwilling kann weg sein', wo(Q, { suche: 'return 2', zeile: 7, zeilentext: 'return 2 // war hier' }), 'nicht gefunden: zeilentext passt auf keine Fundstelle')
pruefe('zeilentext auf zwei Zeilen ist mehrdeutig, auch wenn die Nummer eine davon trifft', wo('a\nx\nb\nx\n', { suche: 'x', zeile: 2, zeilentext: 'x' }), 'mehrdeutig (zeilentext passt auf Zeile 2, 4)')
pruefe('Vorzeilen trennen wortgleiche Zeilen', [wo('a\nx\nb\nx\n', { suche: 'x', zeilentext: 'a\nx' }), wo('a\nx\nb\nx\n', { suche: 'x', zeilentext: 'b\nx' })], [2, 4])
pruefe('mehr Vorzeilen als die Datei hat: keine Fundstelle', wo('x\nb\nx\n', { suche: 'x', zeilentext: '\nx' }), 'nicht gefunden: zeilentext passt auf keine Fundstelle')
pruefe('CRLF-Quelle', wo(Q.replaceAll('\n', '\r\n'), { suche: 'return', zeilentext: 'zwei\nreturn 1' }), 5)
{
  const zweimal = 'a = b = 0\nb = 1\n'
  pruefe('nr zählt auf der Zeile, die zeilentext wählt', findeStelle(zweimal, { suche: 'b', ersetze: 'X', zeilentext: 'b = 1' }).index, 10)
  pruefe('zwei Vorkommen auf der gewählten Zeile: nr entscheidet, ohne nr mehrdeutig', [findeStelle('x x\ny x\n', { suche: 'x', ersetze: 'X', nr: 2, zeilentext: 'x x' }).index, findeStelle('x x\ny x\n', { suche: 'x', ersetze: 'X', zeilentext: 'x x' }).fehler], [2, 'mehrdeutig (2-mal)'])
}
pruefe('alle Vorkommen auf einer einzigen Zeile: die Nummer ist nur ein Hinweis, nr zählt', findeStelle('neu\nneu\nx x\n', { suche: 'x', ersetze: 'X', zeile: 1, nr: 2 }).index, 10)
pruefe('mehrere Fundzeilen: die Nummer muss genau treffen, eine Nachbarzeile gilt nicht', wo('a\nx\nb\nx\n', { suche: 'x', zeile: 3 }), 'nicht gefunden auf Zeile 3')
pruefe('Kurzform reicht zeilentext durch, ein Nicht-Text wirft', [
  normalisiereListe([{ datei: 'a', suche: 'x', ersetze: 'y', zeilentext: 'z' }])[0].aenderungen[0].zeilentext,
  (() => {
    try {
      normalisiereListe([{ datei: 'a', suche: 'x', ersetze: 'y', zeilentext: 3 }])
      return 'kein Wurf'
    } catch (e) {
      return e.message
    }
  })(),
], ['z', 'Mutant 1: "zeilentext" muss ein Text sein: 3'])

// --- zeilentext bilden --------------------------------------------------------------------------------------------------------------
const fuer = (text, suche, zeile) => zeilentextFuer(text, { suche }, zeile)
pruefe('eine Fundzeile braucht keinen', [fuer(Q, 'einmalig', 8), fuer('x x\n', 'x', 1)], [null, null])
pruefe('die Zeile allein, getrimmt, wenn sie einmalig ist', fuer(Q, 'return', 2), 'return 1 // eins')
pruefe('sonst mit so vielen Vorzeilen wie nötig', [fuer('a\nx\nb\nx\n', 'x', 4), fuer('a\nm\nx\nb\nm\nx\n', 'x', 6)], ['b\nx', 'b\nm\nx'])
pruefe('verglichen wird nur mit Zeilen, die den Suchtext tragen', fuer('ja\nx = 1\nja\n1\n', '1', 4), '1')
{
  const block = (n) => ['A', ...Array(n).fill('g'), 'x', 'B', ...Array(n).fill('g'), 'x'].join('\n')
  const grenze = ZEILENTEXT_MAX - 2
  pruefe('bis zur Grenze', [fuer(block(grenze), 'x', 2 * grenze + 4)?.split('\n').length, ZEILENTEXT_MAX], [9, 9])
  pruefe('darüber: keiner, der Anker bleibt an seiner Nummer', fuer(block(grenze + 1), 'x', 2 * grenze + 6), null)
}

// --- Eintrag schreiben --------------------------------------------------------------------------------------------------------------
pruefe('setzeOrt: setzt, ersetzt und nimmt zeilentext weg, der Rest bleibt', [
  setzeOrt('{ "suche": "x", "zeile": 3, "tests": [] }', 5, 'a "b"\nx'),
  setzeOrt('{ "suche": "\\"zeile\\": 1", "zeile": 3, "zeilentext": "alt \\"q\\"", "nr": 1 }', 5, 'neu'),
  setzeOrt('{ "zeile": 3, "zeilentext": "alt" }', 5, null),
  setzeOrt('{\n  "zeile": 3,\n  "zeilentext": "alt",\n  "nr": 1\n}', 5, null),
], ['{ "suche": "x", "zeile": 5, "zeilentext": "a \\"b\\"\\nx", "tests": [] }', '{ "suche": "\\"zeile\\": 1", "zeile": 5, "zeilentext": "neu", "nr": 1 }', '{ "zeile": 5 }', '{\n  "zeile": 5,\n  "nr": 1\n}'])

pruefe('Merge-Verlust-Probe: ein dazugekommenes zeilentext ist kein Verlust, ein anderer Suchtext schon', [
  ohneZeilenwert('"zeile": 12, "zeilentext": "x \\"b\\"", "nr": 1') === ohneZeilenwert('"zeile": 9, "nr": 1'),
  ohneZeilenwert('"suche": "a", "zeile": 9') === ohneZeilenwert('"suche": "b", "zeile": 9'),
], [true, false])

{
  let gelesen = 0
  const lies = gemerkt(() => ++gelesen)
  pruefe('gemerkt liest jede Datei einmal', [lies('a'), lies('a'), lies('b'), lies('a')], [1, 1, 2, 1])
}

// --- Mutanten-Erzeuger --------------------------------------------------------------------------------------------------------------
{
  const quelle = 'if (a && b) x()\nif (c) y()\nif (a && b) z()\n'
  const anker = mutantenListe('q.ts', quelle, new Set([1, 3])).map((m) => m.aenderungen[0])
  const mehrfach = anker.filter((a) => quelle.split(a.suche).length > 2)
  pruefe('diff-mutanten gibt mehrdeutigen Ankern einen zeilentext, eindeutigen keinen', [mehrfach.length > 0, mehrfach.every((a) => typeof a.zeilentext === 'string'), anker.filter((a) => !mehrfach.includes(a)).every((a) => a.zeilentext === undefined)], [true, true, true])
  const verschoben = `neu\n\n${quelle}`
  pruefe('… und jeder trifft nach dem Verschieben dieselbe Stelle', anker.map((a) => wo(verschoben, a)), anker.map((a) => a.zeile + 2))
}

// --- Kommandozeile ------------------------------------------------------------------------------------------------------------------
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')))
const wurzeln = []
const LISTE = 'tools/mutationen/l.json'
const eintrag = (name, suche, zeile, mehr = {}) => ({ name, datei: 'q.ts', suche, ersetze: 'X', zeile, ...mehr })
const liste = (...m) => `[\n${m.map((x) => ` ${JSON.stringify(x)}`).join(',\n')}\n]\n`

/** Wegwerf-Repo mit Quelle und Liste im ersten Commit. */
function repo(quelle, ...mutanten) {
  const w = mkdtempSync(join(tmpdir(), 'zeilentext-'))
  wurzeln.push(w)
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.org', ...a], { cwd: w, env, encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] })
  const schreibe = (pfad, text) => {
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  const commit = () => {
    git('add', '-A')
    git('commit', '-q', '-m', 'x')
  }
  git('init', '-q', '-b', 'main')
  schreibe('q.ts', quelle)
  schreibe(LISTE, liste(...mutanten))
  commit()
  return {
    schreibe,
    commit,
    text: () => readFileSync(join(w, LISTE), 'utf8').replaceAll(', "zeilentext": ', ',"zeilentext":'), // Schreibweise wie JSON.stringify
    orte: () => JSON.parse(readFileSync(join(w, LISTE), 'utf8')).map((m) => [m.zeile, m.zeilentext ?? null]),
    ankern: (...mehr) => spawnSync(process.execPath, [CLI, '--ankern', ...mehr], { cwd: w, env, encoding: 'utf8', timeout: 60_000 }),
  }
}
const ZEHN = 'neu\n'.repeat(10)

try {
  {
    const r = repo(Q, eintrag('q.ts:8 einmalig', 'einmalig', 8), eintrag('q.ts:7 zwei', 'return', 7, { zeilentext: 'return 2' }), eintrag('q.ts:5 streng', 'return', 5))
    r.schreibe('q.ts', ZEHN + Q)
    const [a, b, c] = JSON.parse(r.text())
    const e = r.ankern()
    pruefe('zehn Zeilen eingefügt: --ankern fasst nur den mehrdeutigen Eintrag ohne zeilentext an, samt Namen; die anderen bleiben byte-gleich', [e.status, r.text()], [0, liste(a, b, { ...c, name: 'q.ts:15 streng', zeile: 15, zeilentext: 'return 1' })])
    const danach = r.text()
    r.commit()
    r.schreibe('q.ts', ZEHN + ZEHN + Q)
    r.ankern()
    pruefe('danach übersteht er die nächste Verschiebung ohne Änderung der Liste', r.text(), danach)
  }
  {
    const NUR_TEXT = eintrag('ohne Nummer', 'return', undefined, { zeilentext: 'return 2' })
    const FERTIG = eintrag('fertig', 'return', 7, { zeilentext: 'return 2' })
    const r = repo(Q, eintrag('q.ts:3 einmalig', 'einmalig', 3), eintrag('m', 'return', 5), NUR_TEXT, FERTIG)
    pruefe('ohne Verschiebung ändert --ankern nichts, auch nicht an einer überholten Nummer', [r.ankern().status, r.text()], [0, liste(eintrag('q.ts:3 einmalig', 'einmalig', 3), eintrag('m', 'return', 5), NUR_TEXT, FERTIG)])
    const e = r.ankern('--umschreiben')
    pruefe('… und zählt nur die zwei geänderten', / 2 Anker neu verankert, 0 nicht/.test(e.stdout), true)
    pruefe('--umschreiben zieht jede Nummer samt Namen nach und gibt jedem mehrdeutigen Anker einen zeilentext', [e.status, r.text()], [0, liste(eintrag('q.ts:8 einmalig', 'einmalig', 8), eintrag('m', 'return', 5, { zeilentext: 'return 1' }), NUR_TEXT, FERTIG)])
    const fertig = r.text()
    pruefe('ein zweites --umschreiben findet nichts mehr, in jeder Reihenfolge der Schalter', [/ 0 Anker neu/.test(r.ankern('--umschreiben').stdout), / 0 Anker neu/.test(r.ankern('q.ts', '--umschreiben').stdout), r.text()], [true, true, fertig])
  }
  {
    // Die Nummer war schon beim Eintragen überholt (Squash über eine fremde Verschiebung); jetzt kommt eine Kopie des Suchtexts dazu, nahe der alten Nummer
    const r = repo('a\n'.repeat(40) + 'ziel()\n', eintrag('m', 'ziel', 3))
    r.schreibe('q.ts', `a\na\na\na\nkopie ziel\n${'a\n'.repeat(40)}ziel()\n`)
    const e = r.ankern()
    pruefe('neue Kopie nahe der überholten Nummer: der Anker folgt der Stelle von damals (46), nicht der Kopie (5)', [e.status, r.orte()], [0, [[46, 'ziel()']]])
  }
  {
    // „ziel“ stand auf 50 (Nummer 5 überholt), diese Zeile ist jetzt gelöscht. Übrig sind Treffer nahe 5 und nahe der Lücke
    const z = Array.from({ length: 54 }, (_, i) => `z${i + 1}`)
    const r = repo([...z.slice(0, 49), 'ziel(1)', ...z.slice(49)].join('\n'), eintrag('m', 'ziel', 5))
    r.schreibe('q.ts', [...z.slice(0, 5), 'x ziel', ...z.slice(5), 'y ziel'].join('\n'))
    pruefe('gelöschte Zeile: kein anderer Treffer wird genommen, weder an der überholten Nummer noch an der Lücke', [r.ankern().status, r.orte()], [1, [[5, null]]])
  }
  {
    const r = repo(Q, eintrag('m', 'return', 5, { zeilentext: 'return 1' }))
    r.schreibe('q.ts', Q.replace('zwei\nreturn 1', 'zwei\nreturn 1 + 1'))
    const e = r.ankern()
    pruefe('gemeinte Zeile bearbeitet: zeilentext zieht nach', [e.status, r.orte()], [0, [[5, 'return 1 + 1']]])
    const u = repo(Q, eintrag('m', 'einmalig', 8))
    u.schreibe('q.ts', `x einmalig y\n${Q.replace('einmalig', 'ende')}`)
    pruefe('eindeutiger Suchtext, Zeile umgezogen und bearbeitet: er wird gefunden, --ankern lässt den Eintrag', [u.ankern().status, u.orte()], [0, [[8, null]]])
    const w = repo('b\nreturn 1\nc\nreturn 2\n', eintrag('m', 'return', 4, { zeilentext: 'return 2' }))
    w.schreibe('q.ts', 'b\nreturn 1\nc\n')
    const f = w.ankern()
    pruefe('gemeinte Zeile gelöscht, nur ein Nachbar trägt den Suchtext noch: der Anker bleibt und wird gemeldet', [f.status, w.orte(), /mehrdeutig: tools\/mutationen\/l\.json#m keine Nachfolgezeile .*die Zeile von damals ist geändert oder weg/.test(f.stderr)], [1, [[4, 'return 2']], true])
  }
  {
    const r = repo('ja(1)\nb\nja(1)\n', eintrag('m', 'ja', 3))
    r.schreibe('q.ts', 'k\nja(1)\nb\nja(1)\n')
    r.ankern()
    pruefe('wortgleiche Zeilen: zeilentext nimmt die Vorzeile dazu', r.orte(), [[4, 'b\nja(1)']])
  }

  // --- Verschieben durch Wächter und Ratsche: dieselbe Liste, dieselben Stellen ---------------------------------------------------------
  {
    const l = liste(eintrag('a', 'einmalig', 8), eintrag('b', 'return', 7, { zeilentext: 'return 2' }), eintrag('c', 'return', 5))
    const lies = (text) => (p) => (p === 'q.ts' ? text : null)
    pruefe('Wächter: zehn Zeilen eingefügt, tot ist nur der mehrdeutige Anker ohne zeilentext', ankerFehler('l', l, lies(ZEHN + Q)), ['l: „c“: nicht gefunden (q.ts: nicht gefunden auf Zeile 5)'])
    // Zwei Zeilen eingefügt: auf 7 steht jetzt „return 1“ von 5, auf 5 nichts; drei eingefügt: auf 5 steht „return 1 // eins“ von 2
    pruefe('Ratsche: drei Zeilen eingefügt, die Nummer 5 trifft den Nachbarn von 2: gemeldet', verrutschteStellen(l, lies(`n\nn\nn\n${Q}`), { liste: l, lies: lies(Q) }), [{ name: 'c', datei: 'q.ts', soll: 8, ist: 5 }])
    pruefe('… der Wächter allein sähe das nicht', ankerFehler('l', l, lies(`n\nn\nn\n${Q}`)), [])
  }
} finally {
  for (const w of wurzeln) rmSync(w, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-zeilentext: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-zeilentext: alle Fälle grün')
