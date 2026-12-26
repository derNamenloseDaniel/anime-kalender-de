/** Fällt ein Workflow mit Checkout auf, dem die Frist für einen stehenden git fetch fehlt? */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pruefeGitFrist } from './git-frist.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'git-frist-'))
const ordner = join(wurzel, '.github/workflows')
mkdirSync(ordner, { recursive: true })
const schreibe = (name, env, schritt = 'uses: actions/checkout@v4') =>
  writeFileSync(join(ordner, name), `name: Probe\n${env}jobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - ${schritt}\n`)
const FRIST = "  GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n  GIT_HTTP_LOW_SPEED_TIME: '60'\n"

try {
  schreibe('gut.yml', `env:\n  TZ: Europe/Berlin\n${FRIST}`)
  schreibe('als-zahl.yaml', 'env:\n  GIT_HTTP_LOW_SPEED_LIMIT: 1000\n  GIT_HTTP_LOW_SPEED_TIME: 60\n')
  schreibe('ohne-checkout.yml', '', 'run: echo ok')
  writeFileSync(join(ordner, 'notiz.md'), 'actions/checkout@v4')
  assert.deepEqual(pruefeGitFrist(wurzel), { meldungen: [], geprueft: 2 }, 'vollständige Frist, auch als Zahl; ohne Checkout zählt nicht')

  schreibe('b-ohne-env.yml', '')
  schreibe('c-halb.yml', "env:\n  GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n")
  schreibe('d-anderer-wert.yml', "env:\n  GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n  GIT_HTTP_LOW_SPEED_TIME: '600'\n")
  schreibe('e-nur-im-job.yml', '', `uses: actions/checkout@v4\n        env:\n          GIT_HTTP_LOW_SPEED_LIMIT: '1000'\n          GIT_HTTP_LOW_SPEED_TIME: '60'`)
  const { meldungen, geprueft } = pruefeGitFrist(wurzel)
  assert.equal(geprueft, 6)
  assert.deepEqual(meldungen.map((m) => /^✗ (\S+):/.exec(m)?.[1]), ['b-ohne-env.yml', 'c-halb.yml', 'd-anderer-wert.yml', 'e-nur-im-job.yml'])
  assert.match(meldungen[0], /LIMIT: '1000' und GIT_HTTP_LOW_SPEED_TIME: '60'/)
  assert.ok(!meldungen[1].includes('LIMIT') && meldungen[1].includes("TIME: '60'"), 'nennt nur, was fehlt')

  for (const f of ['b-ohne-env.yml', 'c-halb.yml', 'd-anderer-wert.yml', 'e-nur-im-job.yml']) rmSync(join(ordner, f))
  const voll = (name, schritt) => schreibe(name, `env:\n${FRIST}`, schritt)
  const LANG = "\n        env:\n          GIT_HTTP_LOW_SPEED_TIME: '300'"
  voll('f-tief-ohne.yml', 'uses: actions/checkout@v4\n        with:\n          fetch-depth: 0')
  voll('g-tief-mit.yml', `uses: actions/checkout@v4${LANG}\n        with:\n          fetch-depth: 0`)
  voll('h-flach.yml', 'uses: actions/checkout@v4\n        with:\n          fetch-depth: 50')
  voll('i-unshallow-ohne.yml', 'uses: actions/checkout@v4\n      - name: Verlauf\n        run: |\n          echo los\n          git fetch --quiet --unshallow origin')
  voll('j-unshallow-mit.yml', `uses: actions/checkout@v4\n      - name: Verlauf${LANG}\n        run: git fetch --unshallow origin`)
  voll('k-tief-kurz.yml', "uses: actions/checkout@v4\n        env:\n          GIT_HTTP_LOW_SPEED_TIME: '60'\n        with:\n          fetch-depth: 0")
  const lang = pruefeGitFrist(wurzel).meldungen
  assert.deepEqual(lang.map((m) => /^✗ (\S+):/.exec(m)?.[1]), ['f-tief-ohne.yml', 'i-unshallow-ohne.yml', 'k-tief-kurz.yml'], 'ganzer Verlauf ohne 300 s fällt auf')
  assert.match(lang[0], /Job a, Schritt „actions\/checkout@v4“ .*TIME: '300'/)
  assert.match(lang[1], /Schritt „Verlauf“/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

const echt = pruefeGitFrist(process.cwd())
assert.ok(echt.geprueft >= 40, `nur ${echt.geprueft} Workflows mit Checkout gefunden`)
assert.deepEqual(echt.meldungen, [], 'jeder Workflow des Repos trägt die Frist')
console.log(`git-frist.test: ok (${echt.geprueft} Workflows)`)
