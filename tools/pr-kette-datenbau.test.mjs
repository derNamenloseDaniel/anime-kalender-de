/**
 * Test für tools/pr-kette-datenbau.mjs (Sollfassung des Jobs PR-Datenbau der PR-Prüfkette): jede Abweichung ist rot,
 * der Job wird am Namen gefunden, genau einer verlangt.
 * Aufruf: node tools/pr-kette-datenbau.test.mjs
 */
import assert from 'node:assert/strict'
import { DATENBAU_NAME, SOLL_DATENBAU, pruefeDatenbau } from './pr-kette-datenbau.mjs'

const kopie = () => structuredClone(SOLL_DATENBAU)
const jobs = (job, andere = {}) => ({ scope: { name: 'Scope' }, datenbau: job, ...andere })

// Sollfassung selbst: Name, Frist, Runner und Befehle stehen als Literale fest
assert.equal(DATENBAU_NAME, 'PR-Datenbau')
assert.equal(SOLL_DATENBAU['timeout-minutes'], 20)
assert.equal(SOLL_DATENBAU['runs-on'], 'ubuntu-latest')
assert.deepEqual(SOLL_DATENBAU.needs, ['scope'])
assert.equal(SOLL_DATENBAU.steps.length, 11)
assert.deepEqual(SOLL_DATENBAU.permissions, { contents: 'read', 'pull-requests': 'write' }, 'Schreibrecht nur für den Bilanz-Kommentar')
assert.equal(SOLL_DATENBAU.steps[9].id, 'bilanz')
assert.ok(SOLL_DATENBAU.steps[9].run.startsWith('node tools/pr-datenbilanz.mjs --basis-ref HEAD^1'), 'Bilanz gegen HEAD^1')
assert.ok(SOLL_DATENBAU.steps[9].run.includes('--basis-bau'), 'Gegenprobe mit gebauter Basis bei einem Rest')
assert.ok(SOLL_DATENBAU.steps[9].run.includes('--kommentar'), 'ein PR-Kommentar')
assert.equal(SOLL_DATENBAU.steps[9].env.GH_TOKEN, '${{ github.token }}', 'Token nur an diesem Schritt')
assert.ok(SOLL_DATENBAU.steps.slice(0, 8).every((s) => !s.env), 'kein Token an Bau und Cache')
assert.equal(SOLL_DATENBAU.steps[0].with['persist-credentials'], false, 'Checkout lässt das Token nicht in der Git-Konfiguration (PR-Code im Bau)')
assert.ok(SOLL_DATENBAU.steps.at(-1).if.includes("steps.bilanz.conclusion == 'failure'"), 'Bestandsprüfungen laufen auch nach rotem Bilanzschritt')
assert.ok(SOLL_DATENBAU.steps.some((s) => s.run === 'npm run data:build'), 'Bau ohne Commit')
assert.equal(SOLL_DATENBAU.steps[2].with.key, 'anilist-cache-${{ github.run_id }}')
assert.equal(SOLL_DATENBAU.steps[2].with['restore-keys'], 'anilist-cache-')
assert.equal(SOLL_DATENBAU.steps[3].if, "steps.cache.outputs.cache-matched-key == ''")
assert.equal(SOLL_DATENBAU.steps[3].run, 'echo "::error::Kein anilist-cache gefunden"\nexit 1\n', 'Cache-Miss bricht ab')
assert.equal(SOLL_DATENBAU.steps[0].with['fetch-depth'], 2)
assert.equal(SOLL_DATENBAU.steps[8].name, 'Verlauf der Fahrt holen')
assert.equal(SOLL_DATENBAU.steps[8].if, "${{ github.head_ref == 'zug-fahrt' }}", 'nur beim Fahrt-PR')
assert.ok(SOLL_DATENBAU.steps[8].run.includes('fetch --no-tags --depth=300 origin') && !SOLL_DATENBAU.steps[8].run.includes('push'), 'nur lesend')
assert.equal(SOLL_DATENBAU.steps[7].run, 'npx tsx pipeline/check-ja-hat-weg-bestand.ts')
assert.equal(SOLL_DATENBAU.steps.at(-1).run, 'node tools/pr-bestand-vergleich.mjs HEAD^1', 'Bestandsprüfung zuletzt')
assert.equal(SOLL_DATENBAU['continue-on-error'], undefined, 'kein continue-on-error')
assert.ok(SOLL_DATENBAU.steps.every((s) => s['continue-on-error'] === undefined))
assert.ok(SOLL_DATENBAU.steps.some((s) => s.run === 'node tools/pr-bestand-vergleich.mjs HEAD^1'), 'Bestandsprüfung gegen HEAD^1')

// Unverändert: grün (auch mit weiteren Jobs daneben)
assert.deepEqual(pruefeDatenbau(jobs(kopie())), [])
assert.deepEqual(pruefeDatenbau(jobs(kopie(), { anderer: { name: 'Anderer' } })), [])

// Jede einzelne Abweichung ist rot und nennt die Job-Kennung
const abweichungen = {
  'Frist': (j) => { j['timeout-minutes'] = 21 },
  'Runner': (j) => { j['runs-on'] = 'windows-latest' },
  'needs': (j) => { j.needs = [] },
  'if': (j) => { j.if = 'true' },
  'continue-on-error am Job': (j) => { j['continue-on-error'] = true },
  'Cache-Schlüssel': (j) => { j.steps[2].with.key = 'anderer-schluessel' },
  'Abbruch bei Cache-Miss entfernt': (j) => { j.steps.splice(3, 1) },
  'Bau-Befehl': (j) => { j.steps[5].run = 'npm run data:build -- --commit' },
  'Bestandsprüfung gegen main statt HEAD^1': (j) => { j.steps[10].run = 'node tools/pr-bestand-vergleich.mjs origin/main' },
  'Bilanzschritt entfernt': (j) => { j.steps.splice(8, 1) },
  'Bilanz ohne Gegenprobe': (j) => { j.steps[9].run = j.steps[9].run.replace(' --basis-bau', '') },
  'Bilanz gegen main': (j) => { j.steps[9].run = j.steps[9].run.replace('HEAD^1', 'origin/main') },
  'Bilanz darf rot nicht verschlucken': (j) => { j.steps[9]['continue-on-error'] = true },
  'Bestandsprüfung nach rotem Bilanzschritt übersprungen': (j) => { delete j.steps[10].if },
  'Checkout behält das Token': (j) => { delete j.steps[0].with['persist-credentials'] },
  'Checkout behält das Token (true)': (j) => { j.steps[0].with['persist-credentials'] = true },
  'Schreibrecht entfernt': (j) => { j.permissions = { contents: 'read' } },
  'Schreibrecht auf den Inhalt': (j) => { j.permissions.contents = 'write' },
  'Schritt angehängt': (j) => { j.steps.push({ name: 'Extra', run: 'echo hi' }) },
  'Checkout-Tiefe': (j) => { j.steps[0].with['fetch-depth'] = 1 },
  'Verlauf der Fahrt auch bei anderen PRs': (j) => { delete j.steps[8].if },
  'Verlauf der Fahrt bei anderem Zweig': (j) => { j.steps[8].if = "${{ github.head_ref == 'zug' }}" },
  'Verlauf der Fahrt ohne Token': (j) => { delete j.steps[8].env.GH_TOKEN },
  'Verlauf der Fahrt ohne Warnung bei Fehler': (j) => { j.steps[8].run = j.steps[8].run.replace(/ \|\| echo .*$/, '') },
  'Verlauf der Fahrt ohne main': (j) => { j.steps[8].run = j.steps[8].run.replace('"+refs/heads/main:refs/remotes/origin/main" ', '') },
}
for (const [name, aendere] of Object.entries(abweichungen)) {
  const job = kopie()
  aendere(job)
  const fehler = pruefeDatenbau(jobs(job))
  assert.equal(fehler.length, 1, `${name}: genau ein Verstoß`)
  assert.match(fehler[0], /^Job "datenbau" \(PR-Datenbau\) weicht von der Sollfassung in tools\/pr-kette-datenbau\.mjs ab/, name)
}

// Fehlender oder doppelter Job: eigene Meldung, kein Absturz
for (const [name, j] of [['fehlt', { scope: { name: 'Scope' } }], ['leer', {}], ['doppelt', jobs(kopie(), { zweiter: kopie() })]]) {
  const fehler = pruefeDatenbau(j)
  assert.equal(fehler.length, 1, name)
  assert.match(fehler[0], /^Kein \(oder mehr als ein\) Job mit dem Namen "PR-Datenbau"/, name)
}
// Umbenannter Job gilt als fehlend
const umbenannt = kopie()
umbenannt.name = 'Datenbau'
assert.match(pruefeDatenbau(jobs(umbenannt))[0], /^Kein \(oder mehr als ein\)/)

console.log('pr-kette-datenbau.test.mjs ok')
