/**
 * Prozesstest für `tools/quellen-zurueckhalten.sh` (22.12.2026) über den echten Aufrufer `tools/quellen-pr.sh`: lokaler Ursprung, Attrappe für `gh`,
 * der Probebau ist ein Skript, das am Inhalt von `data/justwatch-audio.json` rot wird und Marken druckt wie der echte Bau.
 * Beurteilt wird, was auf dem gepushten Zweig steht, nicht nur die Meldung.
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zustandsPfad } from './sammel-zurueckhalten.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const KOPIEN = ['quellen-liste.sh', 'quellen-aufsetzen.sh', 'quellen-pr.sh', 'quellen-pruefen.sh', 'quellen-bauprobe.sh', 'quellen-zurueckhalten.sh', 'sammel-zurueckhalten.mjs', 'sammel-eintraege.mjs', 'sammler-herkunft.mjs', 'quarantaene.mjs', 'health-vereinen.mjs', 'dub-belege-vereinen.mjs', 'rote-sammler-prs.mjs', 'kind-mit-limit.mjs', 'fund-paket.mjs', 'stempel-nur.mjs']
const DATEI = 'data/justwatch-audio.json'
const DUB_SEITEN = 'data/anisearch-dub-ids.json'
const DUB_TITEL = 'data/anisearch-dubs.json'
const SCHLUESSEL = 'Sammler Test/sammeln/chore(data): Test'
const ZUSTAND = zustandsPfad(SCHLUESSEL)
const FRIST = 120_000

/**
 * Der Probebau: je Titel mit `boese` ein ✖ und eine Marke; `spaet` zeigt sich erst, wenn kein `boese` mehr da ist; `ohneMarke` nur ein ✖.
 * `wahl`: der Bau ist grün, der Bestandsbau stellte den Titel aber zurück. `immer`: rot, egal wer zurückgehalten ist. Die Basis (Stand 0) ist grün.
 */
const PROBEBAU = `import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const d = JSON.parse(readFileSync('${DATEI}', 'utf8'))
const mit = (art) => Object.keys(d).filter((k) => d[k][art]).map(Number)
const marke = (vorsatz, id, pruefung) => console.log(vorsatz + JSON.stringify({ titleId: id, pruefung, grund: 'Titel ' + id + ' kaputt', adressen: {}, namen: [] }))
let rot = mit('boese').length ? mit('boese') : mit('spaet')
if (d['900050']?.markeFuer) rot = [d['900050'].markeFuer]
if (readFileSync('${DUB_SEITEN}', 'utf8').includes('"800002":"d"')) {
  console.error('  ✖ Titel 10800002 kaputt')
  console.log('QUARANTAENE ' + JSON.stringify({ titleId: 10800002, pruefung: 'bau-widerspruch', grund: 'hinter dem Toggle', adressen: {}, namen: [], seite: { id: 800002, titel: [900002, 10800002] } }))
  process.exit(1)
}
for (const id of rot) { console.error('  ✖ Titel ' + id + ' kaputt'); marke('QUARANTAENE ', id, 'bau-widerspruch') }
const ohne = [...mit('ohneMarke'), ...mit('immer')]
for (const id of ohne) console.error('  ✖ Struktur kaputt')
mkdirSync('data', { recursive: true }); writeFileSync('data/muell.json', '{}')
if (rot.length || ohne.length) process.exit(1)
for (const id of mit('wahl')) marke('QUARANTAENE-WAHL ', id, 'probe')
`

const GH = (dir) => `#!/bin/sh
echo "$1 $2" >> "${dir}/aufrufe.txt"
case "$1 $2" in
  "pr create") printf '%s\\0' "$@" > "${dir}/create.bin"; echo "https://github.com/x/y/pull/99" ;;
  "pr view") echo "MERGEABLE" ;;
  "pr list") echo "[]" ;;
esac
`

function lauf(cwd, befehl, env = {}) {
  return new Promise((fertig) => {
    const kind = spawn('bash', ['-c', befehl], { cwd, env: { ...process.env, ...env }, timeout: FRIST })
    let out = ''
    kind.stdout.on('data', (d) => (out += d))
    kind.stderr.on('data', (d) => (out += d))
    kind.on('close', (status) => fertig({ status, out }))
  })
}

const alt = (n) => ({ stand: n })
/**
 * `fund`: Titel → neuer Wert; auf main stehen 900001 bis 900004 mit Stand 0. `vorher`: Zustandsdatei auf main; `schreibe`: Schreibweise der Datei.
 * `seiten`: aniSearch-Seiten 80000N, die der Fund auf „vertont“ setzt (an der Seite und am Titel 90000N); auf main nennt aniSearch dort kein Deutsch.
 */
async function szenario({ fund, vorher, logik = 'true', schreibe = JSON.stringify, seiten = [] }) {
  const dir = mkdtempSync(join(tmpdir(), 'quellen-zurueckhalten-'))
  try {
    const git = (cwd, ...args) => {
      const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: FRIST })
      return r.status === 0 ? r.stdout : null
    }
    mkdirSync(join(dir, 'bin'))
    writeFileSync(join(dir, 'bin/gh'), GH(dir))
    chmodSync(join(dir, 'bin/gh'), 0o755)
    writeFileSync(join(dir, 'probebau.mjs'), PROBEBAU)
    git(dir, 'init', '-q', '--bare', '-b', 'main', 'ursprung.git')
    git(dir, 'clone', '-q', 'ursprung.git', 'lauf')
    const repo = join(dir, 'lauf')
    for (const o of ['data/sammel-zurueckgehalten', 'tools', 'shared']) mkdirSync(join(repo, o), { recursive: true })
    for (const d of KOPIEN) copyFileSync(join(wurzel, 'tools', d), join(repo, 'tools', d))
    copyFileSync(join(wurzel, 'shared/time.ts'), join(repo, 'shared/time.ts'))
    const basis = Object.fromEntries([900001, 900002, 900003, 900004].map((id) => [id, alt(0)]))
    writeFileSync(join(repo, DATEI), schreibe(basis))
    const marken = (vertont) => {
      writeFileSync(join(repo, DUB_SEITEN), JSON.stringify(Object.fromEntries(vertont.map((n) => [800000 + n, 'd']))))
      writeFileSync(join(repo, DUB_TITEL), JSON.stringify(Object.fromEntries([1, 2, 3].map((n) => [900000 + n, vertont.includes(n) ? 'd' : '-']))))
    }
    marken([])
    if (vorher) writeFileSync(join(repo, ZUSTAND), JSON.stringify(vorher))
    git(repo, 'checkout', '-q', '-b', 'main')
    git(repo, 'add', '-A')
    git(repo, 'commit', '-q', '-m', 'start')
    git(repo, 'push', '-q', 'origin', 'main')
    writeFileSync(join(repo, DATEI), schreibe({ ...basis, ...fund }))
    marken(seiten)
    const probe = `node ${join(dir, 'probebau.mjs')}`
    const r = await lauf(repo, 'bash tools/quellen-pr.sh "chore(data): Test"', {
      PATH: `${join(dir, 'bin')}:${process.env.PATH}`,
      GITHUB_OUTPUT: join(dir, 'ausgabe.txt'),
      GITHUB_STEP_SUMMARY: join(dir, 'summary.md'),
      GITHUB_RUN_ID: '77',
      GITHUB_ACTIONS: '',
      GITHUB_WORKFLOW: 'Sammler Test',
      GITHUB_JOB: 'sammeln',
      GH_TOKEN: 'app-token-attrappe',
      QUELLEN_BAUPROBE: '1',
      QUELLEN_PRUEFBEFEHL: logik,
      QUELLEN_BAUBEFEHL: probe,
      QUELLEN_BAUBASISBEFEHL: probe,
    })
    const create = readFileSync(join(dir, 'create.bin'), 'utf8').split('\0')
    const bare = join(dir, 'ursprung.git')
    const zweig = git(bare, 'branch', '--list', 'daten/*').trim()
    const zustand = git(bare, 'show', `${zweig}:${ZUSTAND}`)
    return {
      ...r,
      titel: create[create.indexOf('--title') + 1],
      text: create[create.indexOf('--body') + 1],
      gemergt: readFileSync(join(dir, 'aufrufe.txt'), 'utf8').includes('pr merge'),
      daten: JSON.parse(git(bare, 'show', `${zweig}:${DATEI}`)),
      marken: [DUB_SEITEN, DUB_TITEL].map((d) => JSON.parse(git(bare, 'show', `${zweig}:${d}`))),
      zustand: zustand && JSON.parse(zustand),
      kopfIstZweig: git(repo, 'rev-parse', 'HEAD') === git(bare, 'rev-parse', zweig),
      commits: git(bare, 'rev-list', '--count', `main..${zweig}`).trim(),
      muell: git(bare, 'show', `${zweig}:data/muell.json`),
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const neu = (mehr = {}) => ({ stand: 1, ...mehr })
const ROT = '[Prüfung rot] chore(data): Test'
const gutUndBoese = { 900001: neu(), 900002: neu({ boese: true }), 900003: neu() }
const eintrag = (laeufe) => ({ fund: SCHLUESSEL, titel: [{ titleId: 900002, pruefung: 'bau-widerspruch', grund: 'x', seit: '2026-12-01', laeufe, eintraege: [] }] })
/** Rot wie bisher: Marke, kein Merge, der ganze Fund liegt unverändert auf dem Zweig, kein Zustand. */
function bleibtRot(s, fund, grund) {
  assert.equal(s.titel, ROT, s.out)
  assert.equal(s.gemergt, false)
  assert.equal(s.status, 0, s.out)
  for (const [id, wert] of Object.entries(fund)) assert.deepEqual(s.daten[id], wert)
  assert.equal(s.zustand, null)
  assert.equal(s.kopfIstZweig, true, 'der Arbeitsbaum steht wieder auf dem eingereichten Fund')
  assert.match(s.text, grund)
}

const vier = Object.fromEntries([900001, 900002, 900003, 900004].map((id) => [id, neu({ boese: true })]))
const drei = Object.fromEntries([900001, 900002, 900003].map((id) => [id, neu({ boese: true })]))
const ohneMarke = { ...gutUndBoese, 900003: neu({ ohneMarke: true }) }
const fremd = { 900001: neu(), 900050: { markeFuer: 900004 } }
const immer = { 900001: neu({ immer: true }), 900002: neu() }
const zweiRunden = { 900001: neu({ spaet: true }), 900002: neu({ boese: true }), 900003: neu() }
const wahl = { 900001: neu(), 900002: neu({ wahl: true }), 900003: neu() }
const logikRotOhne = `if grep -q '"900002":{"stand":0}' ${DATEI} && grep -q '"900001":{"stand":1}' ${DATEI}; then echo "  - pipeline/x.ts"; exit 1; fi`
const [einer, alarm, dreiTitel, vierTitel, teilOhne, ohneEintrag, struktur, runden, wieder, bestandsbau, logik, eigeneForm, seite] = await Promise.all([
  szenario({ fund: gutUndBoese }),
  szenario({ fund: gutUndBoese, vorher: eintrag(1) }),
  szenario({ fund: { ...drei, 900004: neu() } }),
  szenario({ fund: vier }),
  szenario({ fund: ohneMarke }),
  szenario({ fund: fremd }),
  szenario({ fund: immer }),
  szenario({ fund: zweiRunden }),
  szenario({ fund: { 900001: neu(), 900002: neu() }, vorher: eintrag(3) }),
  szenario({ fund: wahl }),
  szenario({ fund: gutUndBoese, logik: logikRotOhne }),
  szenario({ fund: gutUndBoese, schreibe: (w) => JSON.stringify(w).replace('{', '{ ') }),
  szenario({ fund: { 900001: neu() }, seiten: [1, 2, 3] }),
])

// Ein Titel strittig: sein alter Stand gilt, der Rest geht durch, der PR nennt und zählt ihn.
assert.equal(einer.titel, 'chore(data): Test', einer.out)
assert.equal(einer.gemergt, true)
assert.deepEqual(einer.daten, { 900001: neu(), 900002: alt(0), 900003: neu(), 900004: alt(0) })
assert.match(einer.text, /\*\*Zurückgehalten: 1 Titel\.\*\*/)
assert.match(einer.text, /900002 \(bau-widerspruch\), erster Lauf/)
assert.match(einer.out, /::warning title=Titel zurückgehalten::/)
assert.doesNotMatch(einer.text, /ALARM/)
assert.deepEqual(einer.zustand.titel.map((t) => [t.titleId, t.laeufe]), [[900002, 1]])
assert.equal(einer.commits, '1', 'der Fund bleibt ein Commit auf main, sonst vergleicht der Probebau gegen den falschen Stand')
assert.equal(einer.muell, null, 'was der Probebau unter data/ hinterlässt, kommt nicht mit')

// Zweiter Lauf in Folge: Alarm, der erste Tag bleibt stehen.
assert.equal(alarm.gemergt, true, alarm.out)
assert.match(alarm.text, /ALARM: 2\. Lauf in Folge, seit 2026-12-01/)
assert.match(alarm.out, /::error title=Titel zurückgehalten::/)
assert.deepEqual(alarm.zustand.titel.map((t) => [t.laeufe, t.seit]), [[2, '2026-12-01']])

// Obergrenze: drei gehen, vier nicht.
assert.equal(dreiTitel.gemergt, true, dreiTitel.out)
assert.deepEqual(dreiTitel.daten, { 900001: alt(0), 900002: alt(0), 900003: alt(0), 900004: neu() })
bleibtRot(vierTitel, vier, /zurückhalten ging nicht: 4 Titel betroffen, zurückgestellt werden höchstens 3/)
// Ein Befund ohne Titel daneben, ein Titel ohne geänderten Eintrag, ein Fehler, der danach bleibt: rot wie bisher.
bleibtRot(teilOhne, ohneMarke, /zurückhalten ging nicht: 1 von 2 Befunden nennen keinen eindeutigen Titel/)
bleibtRot(ohneEintrag, fremd, /zurückhalten ging nicht: der Fund hat an diesen Titeln keinen zuordenbaren Eintrag geändert: 900004/)
bleibtRot(struktur, immer, /zurückhalten ging nicht: kein Befund nennt einen eindeutigen Titel/)
// Eine Datei, die sich nicht Zeichen für Zeichen neu schreiben lässt, wird nicht angefasst.
bleibtRot(eigeneForm, gutUndBoese, /zurückhalten ging nicht: Datei nicht treu zu schreiben: data\/justwatch-audio\.json/)
// check:logic wird nach dem Zurückhalten erneut gefahren und kann den Fund wieder rot machen.
bleibtRot(logik, gutUndBoese, /zurückhalten ging nicht: die Datenprüfung ist ohne die Titel rot: {3}- pipeline\/x\.ts/)

// Der zweite Titel zeigt sich erst ohne den ersten: beide bleiben draußen.
assert.equal(runden.gemergt, true, runden.out)
assert.deepEqual(runden.daten, { 900001: alt(0), 900002: alt(0), 900003: neu(), 900004: alt(0) })
assert.deepEqual(runden.zustand.titel.map((t) => t.titleId), [900002, 900001])

// Kein Titel mehr strittig: der Zustand verschwindet mit dem Fund.
assert.equal(wieder.gemergt, true, wieder.out)
assert.equal(wieder.zustand, null)
assert.deepEqual(wieder.daten[900002], neu())

// Grün, aber der Bestandsbau nähme den Titel ganz heraus: der alte Stand ist besser.
assert.equal(bestandsbau.gemergt, true, bestandsbau.out)
assert.deepEqual(bestandsbau.daten[900002], alt(0))
assert.deepEqual(bestandsbau.daten[900003], neu())
assert.match(bestandsbau.text, /900002 \(probe\), erster Lauf/)

// PR 8107: Nur eine aniSearch-Marke ist strittig, der Befund nennt die Zeile der Seite. Sie geht an der Seite und am Titel zurück, die beiden Nachbarn bleiben neu.
assert.equal(seite.gemergt, true, seite.out)
assert.deepEqual(seite.marken, [{ 800001: 'd', 800003: 'd' }, { 900001: 'd', 900002: '-', 900003: 'd' }])
assert.deepEqual(seite.daten[900001], neu())
assert.match(seite.text, /10800002 \(bau-widerspruch\), erster Lauf: hinter dem Toggle — alter Stand in data\/anisearch-dub-ids\.json, data\/anisearch-dubs\.json/)

console.log('quellen-zurueckhalten: alle Zusicherungen gehalten.')
