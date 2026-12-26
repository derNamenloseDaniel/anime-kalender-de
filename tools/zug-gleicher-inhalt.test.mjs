/**
 * Test zu `zugStandAmKopf` (`pr-nachrechnen-zug.mjs`) mit echtem git und echtem jq: Eine Datei, die am Kopf und auf zug denselben Inhalt hat, ist keine
 * Überschneidung. Anlass 26.12.2026, Lauf 51902750385: PR 8200 und 8216 trugen in `tools/mutationen/zug-zusammenfuehren.json` denselben Blob wie zug und
 * mussten trotzdem nachziehen. Was unbekannt oder verschieden ist, zählt weiter.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { hinterZugGrund } from './nacht-merger-wahl.mjs'
import { COMPARE_DATEIEN_MAX, zugStandAmKopf } from './pr-nachrechnen-zug.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ist, soll) {
  anzahl++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`✗ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'zug-gleich-'))
const UMGEBUNG = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b' }
const sh = (ordner, args) => execFileSync('git', ['-C', ordner, ...args], { encoding: 'utf8', timeout: 60_000, env: UMGEBUNG, stdio: ['ignore', 'pipe', 'pipe'] })

const quelle = join(wurzel, 'quelle')
mkdirSync(quelle)
sh(quelle, ['init', '-q'])
sh(quelle, ['config', 'uploadpack.allowAnySHA1InWant', 'true'])

/** Commit auf `von` (null: der erste) mit `dateien` (Pfad -> Text, null = löschen) als Zweig `zweig`; Rückgabe SHA. */
function commit(von, zweig, dateien) {
  sh(quelle, von === null ? ['checkout', '-q', '--orphan', zweig] : ['checkout', '-q', '-B', zweig, von])
  for (const [pfad, text] of Object.entries(dateien)) {
    if (text === null) rmSync(join(quelle, pfad))
    else {
      mkdirSync(dirname(join(quelle, pfad)), { recursive: true })
      writeFileSync(join(quelle, pfad), text)
    }
  }
  sh(quelle, ['add', '-A'])
  sh(quelle, ['commit', '-q', '-m', zweig])
  return sh(quelle, ['rev-parse', 'HEAD']).trim()
}

const lang = (name) => `${Array.from({ length: 20 }, (_, i) => `${name} Zeile ${i}`).join('\n')}\n`
const basis = commit(null, 'basis', { '.gitattributes': '* text=auto\n', 'liste/anker.json': 'alt\n', 'liste/mit leerzeichen.json': 'alt\n', 'code/a.ts': 'alt\n', 'code/b.ts': 'alt\n', 'code/c.ts': 'alt\n', 'code/umzug.ts': lang('umzug') })

const STATUS = { A: 'added', M: 'modified', D: 'removed', R: 'renamed', C: 'copied' }
/** Die Antwort von `compare/zug...<kopf>` aus dem echten Diff: bei `removed` nennt GitHub den letzten Blob, bei Umbenennung den alten Namen dazu. */
function compare(zug, kopf) {
  const vorfahr = sh(quelle, ['merge-base', zug, kopf]).trim()
  const felder = sh(quelle, ['diff', '--raw', '-z', '-M', '--no-abbrev', vorfahr, kopf]).split('\0')
  const files = []
  while (felder[0]?.startsWith(':')) {
    const [, , alt, neu, art] = felder.shift().split(' ')
    const eins = felder.shift()
    const zwei = 'RC'.includes(art[0]) ? felder.shift() : null
    files.push({ filename: zwei ?? eins, status: STATUS[art[0]], sha: art === 'D' ? alt : neu, ...(zwei === null ? {} : { previous_filename: eins }) })
  }
  return { behind_by: Number(sh(quelle, ['rev-list', '--count', `${kopf}..${zug}`])), merge_base_commit: { sha: vorfahr }, files }
}
const jq = (daten, filter) => execFileSync('jq', ['-r', filter], { input: JSON.stringify(daten), encoding: 'utf8', timeout: 60_000 })

let nummer = 0
/** `zugStandAmKopf` über einem frischen Klon wie im Nacht-Merger (ein Commit tief); `git` darf Aufrufe abfangen, `antwort` die Antwort ändern. */
function stand(zug, kopf, { git: fange = null, antwort = (x) => x, ohneRest = false } = {}) {
  sh(quelle, ['branch', '-f', 'zug', zug])
  const klon = join(wurzel, `klon-${++nummer}`)
  sh(wurzel, ['clone', '-q', '--no-tags', '--depth=1', '--single-branch', '--branch', 'zug', `file://${quelle}`, klon])
  const git = (args) => fange?.(args) ?? sh(klon, args)
  const gh = (args) => {
    if (args[1] === `repos/o/r/compare/zug...${kopf}`) return jq(antwort(compare(zug, kopf)), args.at(-1))
    if (ohneRest || !/^repos\/o\/r\/compare\/[0-9a-f]{40}\.\.\.zug$/.test(args[1])) throw new Error(`kein Weg: ${args[1]}`)
    return jq(compare(kopf, zug), args.at(-1))
  }
  return zugStandAmKopf(gh, 'o/r', kopf, git)
}
const gemeinsam = (...args) => stand(...args).ueberschneidung

const NEU = { 'liste/anker.json': 'nachgezogen\n', 'liste/mit leerzeichen.json': 'nachgezogen\n' }
const zug = commit(basis, 'zug-1', { ...NEU, 'code/a.ts': 'zug\n', 'code/b.ts': 'zug\n' })
{
  const kopf = commit(basis, 'nur-gleiche', { ...NEU, 'code/c.ts': 'pr\n' })
  const s = stand(zug, kopf)
  pruefe('gleicher Blob auf beiden Seiten (Fall 8200 und 8216): keine Überschneidung', s, { hinter: 1, ueberschneidung: [] })
  pruefe('… und damit frei für das Tor', hinterZugGrund(s.hinter, s.ueberschneidung), null)
  pruefe('auch wenn es nur eine Datei ist', gemeinsam(zug, commit(basis, 'eine-gleiche', { 'liste/anker.json': NEU['liste/anker.json'] })), [])
}
{
  const kopf = commit(basis, 'gemischt', { ...NEU, 'code/a.ts': 'pr\n', 'code/b.ts': 'zug\n', 'code/c.ts': 'pr\n' })
  pruefe('eine gemeinsame Datei mit anderem Inhalt bleibt, als einzige', gemeinsam(zug, kopf), ['code/a.ts'])
}
{
  const weg = commit(basis, 'zug-weg', { 'code/a.ts': null, 'code/b.ts': null, 'code/c.ts': 'zug\n' })
  const kopf = commit(basis, 'kopf-weg', { 'code/a.ts': null, 'code/b.ts': 'pr\n', 'code/c.ts': null })
  pruefe('beide gelöscht: gleich; nur eine Seite gelöscht: zählt, in beiden Richtungen', gemeinsam(weg, kopf), ['code/b.ts', 'code/c.ts'])
}
{
  // GitHub nennt zu einer gelöschten Datei ihren letzten Blob. Hat zug nur die Rechte geändert, liegt dort derselbe
  sh(quelle, ['checkout', '-q', '-B', 'zug-rechte', basis])
  sh(quelle, ['update-index', '--chmod=+x', 'code/a.ts'])
  sh(quelle, ['commit', '-q', '-m', 'rechte'])
  const rechte = sh(quelle, ['rev-parse', 'HEAD']).trim()
  sh(quelle, ['checkout', '-q', '--force', basis])
  pruefe('am Kopf gelöscht, auf zug nur andere Rechte: zählt', gemeinsam(rechte, commit(basis, 'kopf-loescht', { 'code/a.ts': null })), ['code/a.ts'])
}
{
  const umzug = { 'code/umzug.ts': null, 'code/neuer-ort.ts': lang('umzug') }
  const dort = commit(basis, 'zug-umzug', umzug)
  pruefe('dieselbe Umbenennung auf beiden Seiten: keine Überschneidung', gemeinsam(dort, commit(basis, 'kopf-umzug', { ...umzug, 'code/c.ts': 'pr\n' })), [])
  pruefe('umbenannt am Kopf, geändert auf zug: der alte Name zählt', gemeinsam(commit(basis, 'zug-aendert', { 'code/umzug.ts': `${lang('umzug')}mehr\n` }), commit(basis, 'kopf-umzug-2', umzug)), ['code/umzug.ts'])
  const kopie = (a) => ({ ...a, files: a.files.map((f) => ({ ...f, status: 'copied', previous_filename: 'code/a.ts' })) })
  pruefe('kopiert am Kopf: das Vorbild ist nicht weg, sein Stand unbekannt', gemeinsam(commit(basis, 'zug-a-weg', { 'code/a.ts': null }), commit(basis, 'kopf-c', { 'code/c.ts': 'pr\n' }), { antwort: kopie }), ['code/a.ts'])
}
{
  const kopf = commit(basis, 'unbekannt', NEU)
  const alle = Object.keys(NEU).sort()
  pruefe('compare nennt keinen Blob: zählt', gemeinsam(zug, kopf, { antwort: (a) => ({ ...a, files: a.files.map(({ filename, status }) => ({ filename, status })) }) }), alle)
  const ohne = (befehl) => (args) => {
    if (args[0] === befehl) throw new Error(`${befehl} geht nicht\nzweite Zeile`)
    return null
  }
  const gemeldet = []
  const echt = console.error
  console.error = (t) => gemeldet.push(t)
  const blind = gemeinsam(zug, kopf, { git: ohne('ls-tree') })
  const nichts = stand(zug, kopf, { git: ohne('fetch'), ohneRest: true })
  console.error = echt
  pruefe('git liest zug nicht: zählt', blind, alle)
  pruefe('… und steht mit der ersten Zeile des Fehlers im Protokoll', gemeldet[0], 'Inhalt der gemeinsamen Dateien unlesbar, alle zählen: ls-tree geht nicht')
  pruefe('zug weder über git noch über REST lesbar: unlesbar, der Abstand bleibt', nichts, { hinter: 1, ueberschneidung: null })
  pruefe('Spitze nicht geholt (dann ist origin/zug vielleicht veraltet): zählt', gemeinsam(zug, kopf, { git: ohne('fetch') }), alle)
  const viele = (a) => ({ ...a, files: Array.from({ length: COMPARE_DATEIEN_MAX }, () => a.files[0]) })
  pruefe('mehr Dateien, als compare nennt: der Kopf wird über git gelesen, gleiche Dateien zählen nicht', gemeinsam(zug, kopf, { antwort: viele }), [])
  pruefe('… andere schon', gemeinsam(zug, commit(basis, 'viele-anders', { ...NEU, 'code/a.ts': 'pr\n' }), { antwort: viele }), ['code/a.ts'])
}

rmSync(wurzel, { recursive: true, force: true })
console.log(`zug-gleicher-inhalt.test: ${anzahl - fehler} von ${anzahl} Fällen grün`)
process.exit(fehler > 0 ? 1 : 0)
