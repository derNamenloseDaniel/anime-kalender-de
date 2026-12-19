/**
 * Test für tools/daten-detektiv/datenstand.ts (N-576): Wegwerf-Wurzel mit echtem git, Handdaten mit festen Commit-Zeiten;
 * zwei Glieder je Rolle (public/data älter / aktuell), dazu Sammler-Ausgabe und Cache, die nicht als Handdaten zählen. Keine echte Uhr.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { datenstand, juengsteHanddaten } from './daten-detektiv/datenstand.ts'
import { wacheLauf } from './daten-detektiv/wache-lauf.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'dd-datenstand-'))
const git = (...args) => execFileSync('git', args, { cwd: wurzel, stdio: 'ignore', timeout: 30_000 })
const datei = (teile, inhalt) => {
  const pfad = join(wurzel, ...teile)
  mkdirSync(join(pfad, '..'), { recursive: true })
  writeFileSync(pfad, inhalt)
  git('add', '-A')
}
const commit = (zeit, text) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', text], { cwd: wurzel, stdio: 'ignore', timeout: 30_000, env: { ...process.env, GIT_COMMITTER_DATE: zeit, GIT_AUTHOR_DATE: zeit } })

try {
  git('init', '-q')
  assert.equal(juengsteHanddaten(wurzel), null, 'Repo ohne Commit: unbekannt, kein Absturz')

  datei(['data', 'a-von-hand.yaml'], 'a: 1\n')
  commit('2026-12-10T10:00:00+01:00', 'hand eins')
  // Sammler-Ausgabe und Cache sind später, aber keine Handdaten
  datei(['data', 'sammler.json'], '{}\n')
  datei(['data', 'cache', 'x.yaml'], 'x: 1\n')
  commit('2026-12-18T12:00:00+01:00', 'sammler')
  const erst = juengsteHanddaten(wurzel)
  assert.equal(erst.zeit, '2026-12-10T10:00:00+01:00', 'jüngste Handdaten: nur yaml in data, nicht Sammler-json, nicht Cache')
  assert.match(erst.commit, /^[0-9a-f]{7,}$/)

  // Glied 1: Bau 11.12. nach Handdaten 10.12. -> aktuell
  const aktuell = datenstand('2026-12-11T09:00:00.000Z', erst)
  assert.equal(aktuell.urteil, 'aktuell')
  assert.match(aktuell.zeile, /^Datenstand: public\/data von 2026-12-11T09:00:00\.000Z, jüngste Handdaten 2026-12-10T10:00:00\+01:00 \([0-9a-f]+\) — aktuell$/)

  // Glied 2: neuer Handeintrag (curated) nach dem Bau -> ÄLTER
  datei(['data', 'curated', 'b.yaml'], 'b: 1\n')
  commit('2026-12-18T08:00:00+01:00', 'hand zwei')
  const neu = juengsteHanddaten(wurzel)
  assert.equal(neu.zeit, '2026-12-18T08:00:00+01:00')
  const aelter = datenstand('2026-12-18T00:14:00.622Z', neu)
  assert.equal(aelter.urteil, 'aelter')
  assert.match(aelter.zeile, /— ÄLTER: Funde können schon behoben sein$/)
  // Zeitzonen: 08:00+01:00 = 07:00Z, Bau 07:30Z ist neuer -> aktuell (Textvergleich wäre falsch)
  assert.equal(datenstand('2026-12-18T07:30:00.000Z', neu).urteil, 'aktuell', 'Zeitpunkte, nicht Text, werden verglichen')
  assert.equal(datenstand('2026-12-18T07:00:00.000Z', neu).urteil, 'aktuell', 'gleich alt zählt als aktuell')

  // unbekannt: kein Repo, keine Bau-Zeit
  assert.equal(datenstand('', neu).urteil, 'unbekannt')
  assert.equal(datenstand('2026-12-18T07:30:00.000Z', null).urteil, 'unbekannt')
  const ohneRepo = mkdtempSync(join(tmpdir(), 'dd-datenstand-leer-'))
  try {
    assert.equal(juengsteHanddaten(ohneRepo), null, 'kein Repo: null')
  } finally {
    rmSync(ohneRepo, { recursive: true, force: true })
  }

  // --wache: Feld rückwärtsverträglich; ohne Datenstand bleibt die Zeile wie vorher
  const zeilen = []
  const pfad = join(wurzel, 'bekannt.json')
  writeFileSync(pfad, '{}')
  wacheLauf([], '2026-12-18', ['--wache'], pfad, (z) => zeilen.push(z))
  wacheLauf([], '2026-12-18', ['--wache'], pfad, (z) => zeilen.push(z), aelter)
  assert.deepEqual(Object.keys(JSON.parse(zeilen[0])), ['neu', 'liste'], 'ohne Datenstand unverändert')
  const mit = JSON.parse(zeilen[1])
  assert.deepEqual([mit.neu, mit.liste], [[], []], 'neu/liste, die wache-woechentlich liest, bleiben')
  assert.equal(mit.datenstand.urteil, 'aelter')
  assert.equal(mit.datenstand.zeile, aelter.zeile)

  // Verdrahtung: das echte Skript (Vollauf und --wache) mit AK_ROOT auf der Wegwerf-Wurzel, ein Bau älter, einer neuer als die Handdaten
  const lauf = (bau, ...args) => {
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    writeFileSync(join(wurzel, 'public', 'data', 'meta.json'), JSON.stringify({ generatedAt: bau }))
    const r = spawnSync(process.execPath, [join(import.meta.dirname, 'daten-detektiv.ts'), ...args], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
    assert.equal(r.status, 0, `Exit 0 auch bei ÄLTER: ${r.stderr}`)
    return r.stdout.trim().split('\n')
  }
  const voll = lauf('2026-12-17T00:00:00Z', '--nur', 'DD-01')
  assert.match(voll[0], /^Datenstand: public\/data von 2026-12-17T00:00:00Z, jüngste Handdaten 2026-12-18T08:00:00\+01:00 \([0-9a-f]+\) — ÄLTER: /, 'Vollauf: Zeile zuerst, älter')
  assert.match(lauf('2026-12-18T09:00:00Z', '--nur', 'DD-01')[0], /— aktuell$/, 'Vollauf: aktuell')
  const wache = JSON.parse(lauf('2026-12-17T00:00:00Z', '--wache').at(-1))
  assert.equal(wache.datenstand.urteil, 'aelter', '--wache: Feld datenstand, älter')
  assert.equal(JSON.parse(lauf('2026-12-18T09:00:00Z', '--wache').at(-1)).datenstand.urteil, 'aktuell', '--wache: aktuell')

  // Verdrahtung der offenen Disc-Liste: eine Disc ohne Kaufweg ist DD-16-Fund; steht sie in `tools/disc-ohne-produktseite-offen.json`, ist sie nicht neu
  writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), JSON.stringify([{ slug: 'disc-ohne-kaufweg', titleId: 1, name: 'Testdisc', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2026-11-01' } }]))
  const neueSlugs = () => JSON.parse(lauf('2026-12-18T09:00:00Z', '--wache').at(-1)).neu.filter((f) => f.id === 'DD-16').map((f) => f.schluessel)
  assert.deepEqual(neueSlugs(), ['disc-ohne-kaufweg'], 'ohne offene Liste meldet die Wache die Disc als neu')
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  writeFileSync(join(wurzel, 'tools', 'disc-ohne-produktseite-offen.json'), JSON.stringify({ 'disc-ohne-kaufweg': 'offen bis zur ASIN' }))
  assert.deepEqual(neueSlugs(), [], 'mit der offenen Liste ist sie nicht neu')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('daten-detektiv-datenstand.test: ok')
