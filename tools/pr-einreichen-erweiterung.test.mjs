/**
 * Test zu tools/pr-einreichen.sh, Teil Erweiterung (28.12.2026): Ein Zweig, der gegenüber origin/main nur die Erweiterung ändert, geht von selbst nach main,
 * ohne Label; jeder andere auf zug. Echtes git (Arbeitsrepo plus nacktes Remote mit main und zug), `gh` als Ersatz im PATH. Die übrigen Fälle des Skripts
 * stehen in pr-einreichen.test.mjs. Unter Windows übersprungen (der Ersatz ist ein sh-Skript).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform === 'win32') {
  console.log('pr-einreichen-erweiterung.test: unter Windows übersprungen (gh-Ersatz ist ein sh-Skript)')
  process.exit(0)
}

const HIER = dirname(fileURLToPath(import.meta.url))
/** Was das Skript bis zum Anlegen braucht; die Vorprüfung ist hier ein Ersatz, darum steht das Skript selbst (samt ihrem Importgraph) nicht in der Liste. */
const KOPIEN = ['berlin-tagesanfang.mjs', 'zweig-kategorien.mjs', 'zug-aktiv.mjs', 'pr-nur-erweiterung.mjs']
const GH = `
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
const ordner = process.env.ATTRAPPE_ORDNER
const pfad = args.find((a) => a.startsWith('repos/')) ?? ''
if (pfad.endsWith('/labels')) appendFileSync(ordner + '/labels', args.find((a) => a.startsWith('labels[]=')) + ' ')
else if (pfad === 'repos/{owner}/{repo}') console.log('o/r')
else if (pfad.endsWith('/pulls') && !args.includes('-X')) writeFileSync(ordner + '/basis', args.find((a) => a.startsWith('base=')).slice(5))
else if (pfad.endsWith('/pulls') && existsSync(ordner + '/basis') && args.some((a) => a.includes('.number'))) console.log('900001')
`

/** Zweig mit `dateien` auf `start` (main oder zug; zug trägt Fracht aus web/). Rückgabe: Exit, Ausgabe, Basis des angelegten PR, gesetzte Labels. */
function reicheEin({ dateien, start = 'main', schalter = true, basis = '' }) {
  const wurzel = mkdtempSync(join(tmpdir(), 'einreichen-erw-'))
  try {
    const [remote, arbeit, ablage, bin] = ['remote.git', 'arbeit', 'ablage', 'bin'].map((n) => join(wurzel, n))
    for (const o of [remote, join(arbeit, 'tools'), ablage, bin]) mkdirSync(o, { recursive: true })
    const git = (...args) => {
      const r = spawnSync('git', args, { cwd: arbeit, encoding: 'utf8', timeout: 20_000 })
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
    }
    const commit = (namen, text) => {
      for (const n of namen) {
        mkdirSync(dirname(join(arbeit, n)), { recursive: true })
        writeFileSync(join(arbeit, n), `${text}\n`)
      }
      git('add', '.')
      git('commit', '-q', '-m', text)
    }
    git('init', '-q', '--bare', remote)
    git('init', '-q', '-b', 'main')
    for (const [k, v] of [['user.email', 't@example.invalid'], ['user.name', 'Test'], ['commit.gpgsign', 'false']]) git('config', k, v)
    git('remote', 'add', 'origin', remote)
    for (const k of ['pr-einreichen.sh', ...KOPIEN]) copyFileSync(join(HIER, k), join(arbeit, 'tools', k))
    writeFileSync(join(arbeit, 'tools/zug-aktiv.json'), JSON.stringify({ aktiv: schalter }))
    writeFileSync(join(arbeit, 'tools/pr-vorpruefung.mjs'), `import { writeFileSync } from 'node:fs'\nwriteFileSync(process.env.ATTRAPPE_ORDNER + '/vorpruefung', process.env.PR_BASIS)\n`)
    commit(['a.txt'], 'Anfang')
    git('push', '-q', 'origin', 'main')
    git('checkout', '-q', '-b', 'zug')
    commit(['web/src/fracht.ts'], 'Fracht')
    git('push', '-q', 'origin', 'zug')
    git('checkout', '-q', '-b', 'fix/x', start)
    commit(dateien, 'fix: x')
    writeFileSync(join(bin, 'gh.mjs'), GH)
    writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, 'gh.mjs')}" "$@"\n`)
    chmodSync(join(bin, 'gh'), 0o755)
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, ATTRAPPE_ORDNER: ablage, PR_BASIS: basis }
    for (const k of ['PR_ZIEL', 'GH_REPO', 'GITHUB_REPOSITORY', 'ZUG_SCHALTER_DATEI']) delete env[k]
    const r = spawnSync('bash', ['tools/pr-einreichen.sh', 'Titel', 'Text'], { cwd: arbeit, env, encoding: 'utf8', timeout: 30_000 })
    const lies = (n) => (existsSync(join(ablage, n)) ? readFileSync(join(ablage, n), 'utf8') : null)
    return { exit: r.status, aus: r.stdout + r.stderr, basis: lies('basis'), vorpruefung: lies('vorpruefung'), labels: lies('labels') ?? '' }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

{
  const s = reicheEin({ dateien: ['extension/amazon.js', 'extension/box.js'] })
  assert.deepEqual([s.exit, s.basis, s.vorpruefung], [0, 'main', 'main'], s.aus)
  assert.doesNotMatch(s.labels, /ausnahme/, 'kein Label ausnahme')
  assert.match(s.aus, /Nur Erweiterung \(2 Dateien\): Basis main, ohne Sammelzug/)
  assert.match(s.aus, /der Nacht-Merger nimmt den PR/)
  assert.doesNotMatch(s.aus, /gh pr merge/, 'kein Merge-Befehl von Hand')
}
for (const fremd of ['web/src/x.ts', 'pipeline/build.ts', 'extension/manifest.json']) {
  const s = reicheEin({ dateien: ['extension/amazon.js', fremd] })
  assert.deepEqual([s.exit, s.basis, s.vorpruefung], [0, 'zug', 'zug'], `${fremd}: ${s.aus}`)
  assert.doesNotMatch(s.aus, /Nur Erweiterung|nur die Erweiterung/)
}
{
  // Von origin/zug geschnitten: Der Zweig brächte die Fracht des Zugs mit nach main, darum zug, mit Hinweis
  const s = reicheEin({ dateien: ['extension/amazon.js'], start: 'zug' })
  assert.deepEqual([s.exit, s.basis], [0, 'zug'], s.aus)
  assert.match(s.aus, /trägt aber Fracht von zug \(web\/src\/fracht\.ts gehört nicht zur Erweiterung\)\. Ohne Zug nach main: git rebase --onto origin\/main origin\/zug fix\/x/)
}
{
  const s = reicheEin({ dateien: ['extension/amazon.js'], basis: 'zug' })
  assert.deepEqual([s.exit, s.basis], [0, 'zug'], `PR_BASIS gilt weiter: ${s.aus}`)
  assert.equal(reicheEin({ dateien: ['extension/amazon.js'], basis: 'main' }).basis, 'main', 'PR_BASIS=main ist für reine Erweiterung erlaubt')
  const web = reicheEin({ dateien: ['extension/amazon.js', 'web/src/x.ts'], basis: 'main' })
  assert.deepEqual([web.exit, web.basis], [1, null], web.aus)
  const aus = reicheEin({ dateien: ['extension/amazon.js'], schalter: false })
  assert.equal(aus.basis, 'main', aus.aus)
  assert.match(aus.aus, /gh pr merge/, 'Schalter aus: wie bisher')
}
console.log('pr-einreichen-erweiterung.test: reine Erweiterung auf main, alles andere auf zug, Hinweis bei Zweig von zug')
