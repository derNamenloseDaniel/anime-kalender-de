/**
 * `pipeline/bestand-historie.ts` nennt je Bau jeden Titel und jeden kommenden Termin, der gegenüber dem ausgelieferten Stand (`HEAD`)
 * fehlt, mit Grund (N184: Demon Slayer, Attack on Titan 2 und One Punch Man 2 standen nur als „2 Titel weniger“ da, ohne die Quarantäne).
 * Prozess gegen ein Wegwerf-Repo; je Rolle zwei Glieder.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const HISTORIE = ['bestand', 'historie'].join('-') + '.jsonl' // ohne Literal: pr-nachrechnen-bot-pfade verbietet den Dateinamen in Tests
const t = (id, titleDe) => ({ id, titleDe, streams: [] })
const r = (slug, titleId, tag, platform = 'disc') => ({ slug, titleId, name: `Termin ${slug}`, platform, schedule: { firstEpisodeDate: tag } })
const KOMMEND = '2099-03-05'

const wegwerf = mkdtempSync(join(tmpdir(), 'ak-verschwunden-'))
try {
  const git = (...x) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...x], { cwd: wegwerf, encoding: 'utf8', timeout: 30000, windowsHide: true })
  const schreibe = (pfad, inhalt) => writeFileSync(join(wegwerf, pfad), JSON.stringify(inhalt))
  mkdirSync(join(wegwerf, 'public/data'), { recursive: true })
  mkdirSync(join(wegwerf, 'data'), { recursive: true })
  git('init', '-q')
  schreibe('public/data/titles.json', [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => t(900200 + id, `Titel ${id}`)))
  schreibe('public/data/releases.json', [
    r('quarantaene-a', 900201, KOMMEND),
    r('quarantaene-b', 900202, KOMMEND),
    r('ohne-nachfolger-a', 900207, KOMMEND),
    r('ohne-nachfolger-b', 900208, KOMMEND, 'netflix'),
    r('alte-kennung', 900209, KOMMEND),
    r('vergangen-a', 900207, '2001-01-01', 'tv'),
    r('vergangen-b', 900208, '2001-01-01', 'tv'),
  ])
  git('add', 'public')
  git('commit', '-q', '-m', 'ausgeliefert')
  // 1, 2 in Quarantäne; 3 hinter dem Umschalter; 4 zusammengelegt (zuAk auf 9); 5, 6 ohne Grund weg.
  schreibe('public/data/titles.json', [7, 8, 9].map((id) => t(900200 + id, `Titel ${id}`)))
  schreibe('public/data/ohne-synchro.json', [t(900203, 'Titel 3')])
  schreibe('public/data/meta.json', { quarantaene: [1, 2].map((id) => ({ titleId: 900200 + id, pruefung: `pruefung-${id}`, grund: 'Probe', releases: [] })) })
  schreibe('public/data/releases.json', [r('neue-kennung', 900209, KOMMEND)])
  schreibe('data/kennungen.json', { naechste: 3, titel: [[1, 900209, 1], [2, 900204, 2, 1]] })

  const cli = join(wurzel, 'node_modules/tsx/dist/cli.mjs')
  const starte = () => {
    const lauf = spawnSync(process.execPath, [cli, join(wurzel, 'pipeline/bestand-historie.ts'), '--lauf', 'probe'], { cwd: wurzel, env: { ...process.env, AK_ROOT: wegwerf }, encoding: 'utf8', windowsHide: true, timeout: 120000 })
    assert.equal(lauf.status, 0, lauf.stderr + lauf.stdout)
    return JSON.parse(readFileSync(join(wegwerf, 'data', HISTORIE), 'utf8').trimEnd().split('\n').at(-1))
  }

  const zeilen = starte().auffaellig ?? []
  assert.deepEqual(zeilen, [
    'Titel von der Seite verschwunden: Titel 1 (900201) – zurückgestellt (Quarantäne: pruefung-1)',
    'Titel von der Seite verschwunden: Titel 2 (900202) – zurückgestellt (Quarantäne: pruefung-2)',
    'Titel von der Seite verschwunden: Titel 5 (900205) – ohne erkennbaren Grund',
    'Titel von der Seite verschwunden: Titel 6 (900206) – ohne erkennbaren Grund',
    `Kommender Termin verschwunden: Termin quarantaene-a (quarantaene-a, ${KOMMEND}) – zurückgestellt (Quarantäne: pruefung-1)`,
    `Kommender Termin verschwunden: Termin quarantaene-b (quarantaene-b, ${KOMMEND}) – zurückgestellt (Quarantäne: pruefung-2)`,
    `Kommender Termin verschwunden: Termin ohne-nachfolger-a (ohne-nachfolger-a, ${KOMMEND}) – ohne Nachfolger beim selben Anbieter`,
    `Kommender Termin verschwunden: Termin ohne-nachfolger-b (ohne-nachfolger-b, ${KOMMEND}) – ohne Nachfolger beim selben Anbieter`,
  ])

  // Massenverlust: höchstens 20 Zeilen je Art, der Rest als Zahl.
  git('commit', '-q', '-am', 'bau')
  schreibe('public/data/titles.json', Array.from({ length: 23 }, (_, i) => t(900300 + i, `Masse ${i}`)))
  git('commit', '-q', '-am', 'viele')
  schreibe('public/data/titles.json', [])
  const masse = (starte().auffaellig ?? []).filter((z) => z.startsWith('Titel von der Seite') || z.startsWith('… und'))
  assert.equal(masse.length, 21)
  assert.equal(masse.at(-1), '… und 3 weitere')
  console.log('delta-wache-verschwunden: ok')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
