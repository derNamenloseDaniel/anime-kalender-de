/**
 * Test von `tools/deploy-aus-build-messen.mjs`: Das Werkzeug fragt `git` und `gh` (Netz, echte Historie). Der Test setzt beiden Befehlen
 * Attrappen (kleine Node-Skripte vorn im PATH) mit festen Antworten vor und prüft Wahl der Merges, Wahl des jüngsten grünen Laufs, Hol-Weg
 * für unbekannte PR-Köpfe, Gruppierung der abweichenden Pfade, die Trefferzähler nach alter und neuer Regel und die Merge-Anzahl (Vorgabe 20, Argument).
 * Kein Netz, kein echtes git/gh. Auf Windows startet `execFileSync` keine Skripte ohne Endung: dort übersprungen (die Prüfkette läuft auf Linux).
 * Aufruf: node tools/deploy-aus-build-messen.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform === 'win32') {
  console.log('deploy-aus-build-messen: übersprungen (Attrappen ohne Dateiendung laufen unter Windows nicht)')
  process.exit(0)
}

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const sha = (z) => z.repeat(40)
const MERGES = { 101: sha('a'), 102: sha('b'), 103: sha('c'), 104: sha('d'), 105: sha('e') }
const log = [
  `${MERGES[101]} Gleicher Baum (#101)`,
  `${MERGES[102]} Anderer Baum, Sammler-Workflow (#102)`,
  `${sha('f')} Revert ohne Nummer`,
  `${MERGES[103]} Kein grüner Lauf (#77) Nachtrag (#103)`,
  `${MERGES[104]} Gleicher Baum, fremder Workflow (#104)`,
  `${MERGES[105]} Gleicher Baum, Kette geändert (#105)`,
].join('\n')
const lauf = (id, conclusion, gestartet) => ({ id, conclusion, run_started_at: gestartet })
const konfig = {
  log,
  fehlendeKoepfe: ['K102'], // Kopf von #102 liegt lokal nicht: Hol-Weg
  github: { [MERGES[102]]: ['.github/workflows/sammler.yml'], [MERGES[104]]: ['.github/workflows/sammler.yml'], [MERGES[105]]: ['.github/workflows/pr-pruefung.yml'] },
  pfade: { K102: ['pipeline/x.ts', 'public/data/a.json', 'public/data/b.json', 'web/src/App.tsx', 'pipeline/y.ts'] },
  laeufe: {
    K101: [lauf(5, 'success', '2026-12-01T08:00:00Z'), lauf(9, 'success', '2026-12-01T10:00:00Z'), lauf(12, 'failure', '2026-12-01T11:00:00Z')],
    K102: [lauf(7, 'success', '2026-12-02T10:00:00Z')],
    K103: [lauf(4, 'failure', '2026-12-03T10:00:00Z')],
    K104: [lauf(3, 'success', '2026-12-04T10:00:00Z')],
    K105: [lauf(2, 'success', '2026-12-05T10:00:00Z')],
  },
}

const wurzel = mkdtempSync(join(tmpdir(), 'deploy-messen-'))
const bin = join(wurzel, 'bin')
mkdirSync(bin)
const logDatei = join(wurzel, 'aufrufe.log')
const attrappe = (name, koerper) => {
  writeFileSync(join(bin, name), `#!${process.execPath}\nconst fs = require('node:fs')\nconst a = process.argv.slice(2)\nconst k = JSON.parse(process.env.STUB_KONFIG)\nfs.appendFileSync(process.env.STUB_LOG, '${name} ' + a.join(' ') + '\\n')\nconst antwort = (t) => { process.stdout.write(t); process.exit(0) }\n${koerper}\nprocess.stderr.write('unerwartet: ' + a.join(' ') + '\\n'); process.exit(1)\n`)
  chmodSync(join(bin, name), 0o755)
}
attrappe(
  'git',
  `if (a[0] === 'log') antwort(k.log + '\\n')
if (a[0] === 'cat-file') process.exit(k.fehlendeKoepfe.includes(a[2]) ? 1 : 0)
if (a[0] === 'fetch') antwort('')
if (a[0] === 'rev-list') antwort('BASIS_' + a[a.length - 1] + '\\n')
if (a[0] === 'merge-tree') antwort('BAUM_' + a[3] + '\\nKonfliktzeile\\n')
if (a[0] === 'diff' && a[1] === '--no-renames') antwort((a[3].endsWith('~1') ? k.github[a[3].slice(0, -2)] ?? [] : []).join('\\n'))
if (a[0] === 'diff') antwort((k.pfade[a[2].replace('BAUM_', '')] ?? []).join('\\n'))`,
)
attrappe(
  'gh',
  `const m = /^repos\\/derNamenloseDaniel\\/anime-kalender-de\\/pulls\\/(\\d+)$/.exec(a[1] ?? '')
if (a[0] === 'api' && m) antwort(JSON.stringify({ head: { sha: 'K' + m[1] } }))
const r = /\\/actions\\/workflows\\/pr-pruefung\\.yml\\/runs\\?head_sha=(\\w+)&event=pull_request&per_page=20$/.exec(a[1] ?? '')
if (a[0] === 'api' && r) antwort(JSON.stringify({ workflow_runs: k.laeufe[r[1]] ?? [] }))`,
)

function messen(...args) {
  rmSync(logDatei, { force: true })
  const r = spawnSync(process.execPath, [resolve(hier, 'deploy-aus-build-messen.mjs'), ...args], {
    encoding: 'utf8',
    timeout: 60000,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, STUB_KONFIG: JSON.stringify(konfig), STUB_LOG: logDatei },
  })
  const aufrufe = existsSync(logDatei) ? readFileSync(logDatei, 'utf8').split('\n').filter(Boolean) : []
  return { exit: r.status, zeilen: r.stdout.split('\n').filter(Boolean), fehlerAus: r.stderr, aufrufe }
}

const alle = messen()
pruefe('Exit 0, fünf Merges mit Nummer plus Summenzeile (Revert ohne Nummer fällt weg)', alle.exit === 0 && alle.zeilen.length === 6)
pruefe('#101: jüngster grüner Lauf (9, nicht der fehlgeschlagene 12), Baum gleich: Treffer vorher und nachher', alle.zeilen[0] === '#101 Lauf 9 vorher T nachher T .github: - | weicht ab: -')
pruefe('#102: Baum weicht ab, Pfade nach Ordner gruppiert (public/ zweistufig, Reihenfolge des ersten Auftretens, ohne Doppel)', alle.zeilen[1] === '#102 Lauf 7 vorher - nachher - .github: .github/workflows/sammler.yml | weicht ab: pipeline public/data web')
pruefe('#103: kein grüner Lauf, „kein Lauf“, kein Treffer', alle.zeilen[2] === '#103 Lauf - vorher - nachher - .github: - | weicht ab: kein Lauf')
pruefe('#104: gleicher Baum, nur fremder Workflow geändert: alte Regel kein Treffer, neue Regel Treffer', alle.zeilen[3] === '#104 Lauf 3 vorher - nachher T .github: .github/workflows/sammler.yml | weicht ab: -')
pruefe('#105: gleicher Baum, aber die Kette selbst geändert: beide Regeln kein Treffer', alle.zeilen[4] === '#105 Lauf 2 vorher - nachher - .github: .github/workflows/pr-pruefung.yml | weicht ab: -')
pruefe('Summe: vorher 1/5, nachher 2/5', alle.zeilen[5] === 'Treffer vorher 1/5, nachher 2/5')
pruefe('Historie: erster Elternzweig von origin/main, 400 Einträge', alle.aufrufe[0] === 'git log --first-parent origin/main --format=%H %s -400')
pruefe('Basis: letzter Commit vor dem Laufstart des gewählten Laufs (#101: Lauf 9, 10:00), vor dem Merge', alle.aufrufe.includes(`git rev-list -1 --first-parent --before=2026-12-01T10:00:00Z ${MERGES[101]}^`))
pruefe('Baum: Merge der Basis mit dem PR-Kopf, verglichen mit dem Baum des Merge-Commits', alle.aufrufe.includes(`git merge-tree --write-tree BASIS_${MERGES[101]}^ K101`) && alle.aufrufe.includes(`git diff --name-only BAUM_K101 ${MERGES[101]}^{tree}`))
pruefe('Hol-Weg: nur der unbekannte Kopf von #102 wird als pull/102/head geholt', alle.aufrufe.filter((z) => z.startsWith('git fetch')).join('|') === 'git fetch -q origin pull/102/head')
pruefe('Ohne Lauf (#103) keine Baumrechnung für diesen PR', !alle.aufrufe.some((z) => z.includes('K103') && z.startsWith('git merge-tree')))

const zwei = messen('2')
pruefe('Argument 2: nur die ersten zwei nummerierten Merges, Summe über 2', zwei.zeilen.length === 3 && zwei.zeilen[0].startsWith('#101 ') && zwei.zeilen[1].startsWith('#102 ') && zwei.zeilen[2] === 'Treffer vorher 1/2, nachher 1/2')
pruefe('Vorgabe ohne Argument ist größer als 5 (alle fünf Merges kamen oben)', alle.zeilen.filter((z) => z.startsWith('#')).length === 5)

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('deploy-aus-build-messen: ok')
