/**
 * Merge-Probe zu tools/check-logic-liste.txt und tools/check-bestand-liste.txt (Q7b): zwei Zweige hängen je zwei Einträge an
 * derselben Stelle ein (und am Ende), ein echter Git-Merge mit den echten `.gitattributes` im Wegwerf-Repo führt sie zusammen
 * (`merge=union`: Zeilen von A, dann von B, also nicht sortiert). Danach muss die Listenregel (`listenFehler`, dieselbe wie
 * check:logic, pr-vorpruefung und Pre-commit) `[]` melden und alle Einträge müssen da sein: die Reihenfolge der Liste ist ohne
 * Bedeutung, nur Dubletten sind ein Fehler. Aufruf: node tools/liste-union-merge.test.mjs
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listenEintraege, listenFehler } from './liste-pruefen.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000, windowsHide: true })

const KOPF = '# Kopfkommentar\npipeline/check-a.ts\npipeline/check-m.ts\npipeline/check-z.ts\n'
/** Zweig A und B fügen je zwei Zeilen an derselben Stelle (nach check-m) ein; B hängt zusätzlich eine ans Ende. */
const ZWEIG_A = '# Kopfkommentar\npipeline/check-a.ts\npipeline/check-m.ts\npipeline/check-n-d.ts\npipeline/check-n-c.ts\npipeline/check-z.ts\n'
const ZWEIG_B = '# Kopfkommentar\npipeline/check-a.ts\npipeline/check-m.ts\npipeline/check-n-b.ts\npipeline/check-n-a.ts\npipeline/check-z.ts\npipeline/check-zz.ts\n'

for (const liste of ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt']) {
  const dir = mkdtempSync(join(tmpdir(), 'liste-union-'))
  try {
    const datei = join(dir, 'liste.txt')
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'config', 'user.email', 't@t')
    git(dir, 'config', 'user.name', 't')
    git(dir, 'config', 'commit.gpgsign', 'false')
    // Die echten Attribute, nur der Pfad der Liste wird auf die Wegwerf-Datei umgeschrieben.
    const attribute = readFileSync(join(wurzel, '.gitattributes'), 'utf8').split(/\r?\n/).filter((z) => z.startsWith(`${liste} `)).map((z) => z.replace(liste, 'liste.txt')).join('\n')
    assert.match(attribute, /merge=union/, `${liste}: .gitattributes braucht merge=union`)
    writeFileSync(join(dir, '.gitattributes'), `${attribute}\n`)
    writeFileSync(datei, KOPF)
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'basis')
    for (const [zweig, inhalt] of [['a', ZWEIG_A], ['b', ZWEIG_B]]) {
      git(dir, 'checkout', '-q', '-b', zweig, 'main')
      writeFileSync(datei, inhalt)
      git(dir, 'commit', '-q', '-am', zweig)
    }
    git(dir, 'checkout', '-q', 'a')
    git(dir, 'merge', '--no-edit', 'b')
    const eintraege = listenEintraege(readFileSync(datei, 'utf8'))
    assert.equal(eintraege.length, 8, `${liste}: 3 Basis + 2 + 2 + 1 Einträge nach dem Merge`)
    for (const e of ['n-a', 'n-b', 'n-c', 'n-d', 'zz']) assert.ok(eintraege.includes(`pipeline/check-${e}.ts`), `${liste}: ${e} fehlt nach dem Merge`)
    assert.deepEqual(listenFehler(eintraege, liste), [], `${liste}: Zusammenführung zweier Zweige darf die Listenregel nicht brechen`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
// Dubletten bleiben ein Fehler (gleiche Zeile in beiden Zweigen).
assert.equal(listenFehler(['pipeline/check-a.ts', 'pipeline/check-b.ts', 'pipeline/check-a.ts'], 'x').length, 1, 'doppelter Eintrag wird gemeldet')
assert.deepEqual(listenFehler(['pipeline/check-b.ts', 'pipeline/check-a.ts'], 'x'), [], 'Reihenfolge ist egal')
console.log('liste-union-merge.test: ok (union-Merge zweier Zweige, Regel bleibt grün, Dublette rot)')
