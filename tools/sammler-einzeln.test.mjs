/**
 * Test für die Einzelsuche in tools/sammler-zuruecknehmen.mjs: Nachstellung des 17.12.2026 (Bestandsbau 49976074928). Der aniSearch-Fund setzte
 * eine Marke auf „p“ und machte den Bau rot, der Tagesfund kam auf dem roten `main` als „geerbt“ dazu; zurück ging beides, der Lesestand der
 * Sammelartikel stand danach still. Echtes git in einem Wegwerf-Repo unter os.tmpdir(); der Bau ist eine Attrappe mit Regeln je Fall.
 * Fall 1 und 2 laufen als Prozess und sind darum auch gegen das alte Werkzeug aussagekräftig (dort rot: der Lesestand geht mit zurück).
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as szn from './sammler-zuruecknehmen.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'szn-einzeln-'))
const git = (cwd, ...a) => execFileSync('git', ['-c', 'commit.gpgsign=false', '-c', 'maintenance.auto=false', ...a], { cwd, encoding: 'utf8', windowsHide: true, timeout: 30000 }).trim()
const lies = (cwd, datei) => (fs.existsSync(path.join(cwd, datei)) ? fs.readFileSync(path.join(cwd, datei), 'utf8') : 'fehlt')

// Wortlaut statt Import: Nähme der Test den Namen aus dem Modul, bliebe er bei einem falschen Wert dort grün.
const STEMPEL = 'data/source-health.json'
assert.ok(fs.readFileSync(path.join(hier, '..', 'pipeline', 'lib', 'health.ts'), 'utf8').includes(`const FILE = '${STEMPEL}'`), 'diese Datei stempelt jeder Sammler-Lauf (pipeline/lib/health.ts)')
const MARKEN = 'data/marken.json'
const FUNDE = 'data/funde.json'
const LESESTAND = 'data/lesestand.json'
const KATALOG = 'data/katalog.json'
const SENDEZEITEN = 'data/sendezeiten.json'
const BOT = 'github-actions[bot]'

function commit(cwd, autor, text, dateien) {
  for (const [d, t] of Object.entries(dateien)) {
    fs.mkdirSync(path.dirname(path.join(cwd, d)), { recursive: true })
    fs.writeFileSync(path.join(cwd, d), t)
  }
  git(cwd, 'add', '-A')
  git(cwd, '-c', `user.name=${autor}`, '-c', 'user.email=x@example.org', 'commit', '-q', '-m', text)
  return git(cwd, 'rev-parse', 'HEAD')
}

let zaehler = 0
/** Grüner Stand, danach die Commits in dieser Reihenfolge: `[autor, betreff, dateien]`, `null` als Autor heißt Sammler-App. */
function repo(folge) {
  const cwd = path.join(wurzel, `fall-${++zaehler}`)
  fs.mkdirSync(cwd)
  git(cwd, 'init', '-q', '-b', 'main')
  const basis = commit(cwd, 'Daniel', 'basis', { [MARKEN]: '-', [FUNDE]: 'alt', [LESESTAND]: '16.12.', [KATALOG]: 'alt', [SENDEZEITEN]: 'alt', [STEMPEL]: '0', 'pipeline/code.ts': 'alt' })
  const shas = folge.map(([autor, betreff, dateien]) => commit(cwd, autor ?? szn.SAMMLER, betreff, dateien))
  return { cwd, basis, shas, kurz: shas.map((s) => s.slice(0, 8)) }
}

const KATALOGLAUF = [null, 'chore(data): Lauf auf Abruf', { [KATALOG]: 'neu', [STEMPEL]: '1' }]
const ANISEARCH = [null, 'chore(data): aniSearch-Tagesquellen gesammelt', { [MARKEN]: 'p', 'data/roh/neu.txt': 'x', [STEMPEL]: '2' }]
const TAGESFUND = [null, 'chore(data): Tagesquellen gesammelt', { [FUNDE]: 'neu', [LESESTAND]: '17.12.', [STEMPEL]: '3' }]
const STUNDENLAUF = [null, 'chore(data): Sendezeiten gesammelt', { [SENDEZEITEN]: 'neu', [STEMPEL]: '4' }]
const VIER = [KATALOGLAUF, ANISEARCH, TAGESFUND, STUNDENLAUF]
const LESESTAND_NEU = '17.12.'

/** Fährt `zuruecknehmen` mit einer Bau-Regel über den Arbeitsbaum. Jeder Bau hinterlässt eine Spur: Sie darf nie in den nächsten Versuch reichen. */
function fahre(r, baut, { committen = () => true, ...rest } = {}) {
  const baue = []
  const commits = []
  const bauen = () => {
    fs.appendFileSync(path.join(r.cwd, 'data/bau-spur.txt'), '|')
    const ok = baut((d) => lies(r.cwd, d))
    baue.push(ok)
    return ok
  }
  const erg = szn.zuruecknehmen({
    cwd: r.cwd,
    basis: r.basis,
    bauen,
    committen: (text, einzeln) => {
      commits.push({ text, einzeln, spur: lies(r.cwd, 'data/bau-spur.txt') })
      return committen(text)
    },
    ...rest,
  })
  return { erg, baue, commits }
}
const ohneP = (lesen) => !lesen(MARKEN).startsWith('p')

const attrappe = path.join(wurzel, 'attrappe.mjs')
fs.writeFileSync(attrappe, [
  "import fs from 'node:fs'",
  "const lies = (d) => fs.readFileSync(d, 'utf8')",
  "console.log('Ausgabe des Befehls')",
  `if (process.argv[2] === 'bau') process.exit(lies('${MARKEN}') === 'p' || lies('${FUNDE}') === 'kaputt' ? 1 : 0)`,
  "fs.appendFileSync('commit-aufrufe.txt', process.env.SZN_NACHRICHT)",
  "fs.writeFileSync('commit-umgebung.txt', `${process.env.BAU_LAUF}|${process.env.SZN_PROBE}`)",
].join('\n'))
const rt = path.join(wurzel, 'rt')
fs.mkdirSync(rt)
/** Fährt das Werkzeug als Prozess; `restMin` stellt die Uhr des Prozesses auf 20 Minuten nach null und die Jobfrist entsprechend später. */
const prozess = (r, restMin) => {
  const uhr = restMin === undefined ? [] : ['--import', 'data:text/javascript,Date.now=()=>1200000']
  const frist = restMin === undefined ? '' : String((20 + restMin) * 60)
  const env = { ...process.env, BAU_FRIST_EPOCH: frist, RUNNER_TEMP: rt, SZN_PROBE: 'durchgereicht', SZN_BAU: `node "${attrappe}" bau`, SZN_COMMIT: `node "${attrappe}" commit` }
  const p = spawnSync(process.execPath, [...uhr, path.join(hier, 'sammler-zuruecknehmen.mjs'), '--basis', r.basis], { cwd: r.cwd, env, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(p.status, 0, p.stdout + p.stderr)
  return p.stdout
}

// 1. Der 17.12.2026: Nur der aniSearch-Fund geht zurück, ganz; Tagesfund, Lesestand und die übrigen Läufe bleiben. Zahl und Grund stehen in der Warnung.
{
  const r = repo(VIER)
  const aus = prozess(r)
  assert.equal(lies(r.cwd, LESESTAND), LESESTAND_NEU, `der Lesestand des unbeteiligten Tagesfunds bleibt\n${aus}`)
  assert.deepEqual([FUNDE, KATALOG, SENDEZEITEN].map((d) => lies(r.cwd, d)), ['neu', 'neu', 'neu'])
  assert.deepEqual([MARKEN, 'data/roh/neu.txt', STEMPEL].map((d) => lies(r.cwd, d)), ['-', 'fehlt', '4'])
  assert.equal(lies(r.cwd, 'commit-aufrufe.txt'), `chore(data): Sammler-Stand zurückgenommen (${r.kurz[1]})`)
  assert.ok(aus.includes(`Sammler-Zurücknahme einzeln: ohne ${r.kurz[0]}: Bau rot; ohne ${r.kurz[1]}: grün\n`), aus)
  assert.ok(aus.includes(`::warning title=Sammler-Zurücknahme::1 von 4 Sammler-Läufen zurückgenommen (${r.kurz[1]}; 2 Dateien), Grund: mit ihnen bricht der Bau ab, ohne sie ist er grün. Erhalten bleiben 3: ${r.kurz[3]}, ${r.kurz[2]}, ${r.kurz[0]}\n`), aus)
}

// 2. Gegenfall: Der Tagesfund selbst ist die Ursache. Er geht samt Lesestand zurück, sonst gälten seine Artikel als gelesen; die anderen bleiben.
{
  const r = repo([KATALOGLAUF, [null, ANISEARCH[1], { [MARKEN]: 'd' }], [null, TAGESFUND[1], { [FUNDE]: 'kaputt', [LESESTAND]: LESESTAND_NEU }], STUNDENLAUF])
  const aus = prozess(r)
  assert.deepEqual([FUNDE, LESESTAND].map((d) => lies(r.cwd, d)), ['alt', '16.12.'], aus)
  assert.deepEqual([MARKEN, KATALOG, SENDEZEITEN].map((d) => lies(r.cwd, d)), ['d', 'neu', 'neu'], aus)
  assert.equal(lies(r.cwd, 'commit-aufrufe.txt'), `chore(data): Sammler-Stand zurückgenommen (${r.kurz[2]})`)
}

// 3. Reihenfolge und Zahl der Bauten: erst HEAD (Beleg „mit ihnen rot“), dann ältester zuerst, nach dem Treffer keiner mehr. Kein Rest eines Versuchs im nächsten.
{
  const r = repo(VIER)
  const { erg, baue, commits } = fahre(r, ohneP)
  assert.deepEqual(baue, [false, false, true])
  assert.deepEqual(erg.einzeln.versuche, [{ shas: [r.shas[0]], ergebnis: 'Bau rot' }, { shas: [r.shas[1]], ergebnis: 'grün' }])
  assert.deepEqual(erg.dateien, [MARKEN, 'data/roh/neu.txt'].sort())
  assert.deepEqual(commits.map((c) => [c.einzeln, c.spur]), [[true, '|']])
}

// 4. Ein späterer Lauf, der auf einer Datei der Ursache aufbaut, geht mit zurück, auch über eine weitere Datei; wer nur den Stempel teilt, nicht.
{
  const r = repo([
    KATALOGLAUF,
    ANISEARCH,
    [null, 'chore(data): baut darauf auf', { [MARKEN]: 'p2', [SENDEZEITEN]: 'zwischen' }],
    [null, 'chore(data): baut auf dem Nachfolger auf', { [SENDEZEITEN]: 'spaet' }],
    TAGESFUND,
  ])
  const { erg } = fahre(r, ohneP)
  assert.deepEqual(erg.einzeln.gefunden.shas, [r.shas[1], r.shas[2], r.shas[3]])
  assert.deepEqual([MARKEN, SENDEZEITEN, LESESTAND, KATALOG].map((d) => lies(r.cwd, d)), ['-', 'alt', LESESTAND_NEU, 'neu'])
  // Ist erst der Nachfolger die Ursache, geht nur er zurück: Die gemeinsame Datei behält den Stand des Vorgängers (kleinste Menge zuerst).
  const s = repo([[null, 'chore(data): a', { [MARKEN]: 'd', [KATALOG]: 'neu' }], [null, 'chore(data): b', { [MARKEN]: 'p' }], TAGESFUND])
  assert.deepEqual(fahre(s, ohneP).erg.einzeln.gefunden, { shas: [s.shas[1]], ziele: [[MARKEN, `${s.shas[1]}^`]] })
  assert.deepEqual([MARKEN, KATALOG].map((d) => lies(s.cwd, d)), ['d', 'neu'])
}

// 4b. Die Nachricht nennt nur den zurückgenommenen Lauf, auch wenn ein erhaltener dieselbe Datei trägt. Gelingt schon der erste Versuch, reicht kein Rest
//     des Belegbaus in den Commit; Reste aus früheren Schritten des Jobs verfälschen den Belegbau nicht.
{
  const r = repo([[null, 'chore(data): a', { [MARKEN]: 'd', [KATALOG]: 'neu' }], [null, 'chore(data): b', { [MARKEN]: 'p' }]])
  fs.writeFileSync(path.join(r.cwd, MARKEN), '-')
  const { baue, commits } = fahre(r, ohneP)
  assert.deepEqual(baue, [false, true])
  assert.deepEqual(commits, [{ text: `chore(data): Sammler-Stand zurückgenommen (${r.kurz[1]})`, einzeln: true, spur: '|' }])
}

// 4c. Was nicht zurückgenommen werden kann (fremd geändert, außerhalb data/), verbindet keine Läufe; ein Lauf, von dem nichts übrig bleibt, wird nicht versucht.
{
  const r = repo([
    [null, 'chore(data): nur Stempel', { [STEMPEL]: '9' }],
    [null, 'chore(data): a', { [MARKEN]: 'p', [KATALOG]: 'neu', 'listen/a.md': '1' }],
    [null, 'chore(data): b', { [FUNDE]: 'neu', [KATALOG]: 'neuer', 'listen/a.md': '2' }],
    ['Daniel', 'fix: Katalog', { [KATALOG]: 'von Hand' }],
  ])
  const { erg } = fahre(r, ohneP)
  assert.deepEqual(erg.einzeln.versuche.map((v) => v.shas), [[r.shas[1]]])
  assert.deepEqual([erg.dateien, lies(r.cwd, KATALOG), lies(r.cwd, 'listen/a.md'), lies(r.cwd, FUNDE)], [[MARKEN], 'von Hand', '2', 'neu'])
}

// 4d. Ein einziger Lauf, oder einer, auf dem alle anderen aufbauen, ist schon „alle“: kein zweiter Versuch mit derselben Menge.
{
  const allein = fahre(repo([ANISEARCH]), ohneP)
  assert.deepEqual([allein.baue.length, allein.erg.einzeln.grund], [1, 'kein Lauf lässt sich für sich zurücknehmen'])
  const kette = fahre(repo([ANISEARCH, [null, 'chore(data): b', { [MARKEN]: 'p2' }]]), ohneP)
  assert.deepEqual([kette.baue, kette.erg.einzeln.versuche.length], [[false, false, true], 1])
}

// 5. Fremder Grund (Code): kein Sammler-Lauf hilft, nichts geht verloren, die Meldung nennt die Zahl.
{
  const r = repo([...VIER, ['Daniel', 'fix: Code', { 'pipeline/code.ts': 'kaputt' }]])
  const { erg, baue, commits } = fahre(r, (lesen) => lesen('pipeline/code.ts') !== 'kaputt')
  assert.equal(erg.art, 'bleibt-rot')
  assert.equal(baue.length, 1 + 4 + 1)
  assert.equal(commits.length, 0)
  assert.equal(git(r.cwd, 'status', '--porcelain'), '')
  assert.equal(lies(r.cwd, LESESTAND), LESESTAND_NEU)
  assert.equal(szn.meldung(erg), 'nichts zurückgenommen, auch ohne die 4 Sammler-Läufe wird main nicht grün')
}

// 6. Zwei unabhängige Ursachen: Keine allein genügt, dann gehen alle zurück wie bisher, mit Zahl und Grund.
{
  const r = repo([...VIER, [null, 'chore(data): zweite Ursache', { 'data/zweite.json': 'kaputt' }]])
  const { erg, commits } = fahre(r, (lesen) => ohneP(lesen) && lesen('data/zweite.json') !== 'kaputt')
  assert.equal(erg.art, 'zurueckgenommen')
  assert.equal(erg.einzeln.versuche.length, 5)
  assert.equal(lies(r.cwd, LESESTAND), '16.12.')
  assert.deepEqual(commits.map((c) => [c.einzeln, c.spur]), [[false, '|']])
  assert.match(szn.meldung(erg), /^alle 5 Sammler-Läufe zurückgenommen \([0-9a-f, ]+; 8 Dateien\), kein einzelner ist als Ursache belegt: ohne keinen einzelnen Lauf wird main grün$/)
}

// 7. Ohne Beleg kein Einzelschuldiger: Baut der Datensatz mit allen Läufen, ist erst eine Prüfung danach rot; gebaut wird dann nur zweimal.
{
  const r = repo(VIER)
  const { erg, baue } = fahre(r, () => true)
  assert.equal(baue.length, 2)
  assert.deepEqual(erg.einzeln, { grund: 'der Datensatz baut auch mit allen Läufen, rot ist erst eine Prüfung danach', versuche: [] })
  assert.equal(erg.dateien.length, 7)
}

// 8. Der Einzelversuch baut grün, der Commit scheitert (check:bestand): Das ist kein Beleg, der nächste Lauf ist dran.
{
  const r = repo(VIER)
  const { erg } = fahre(r, ohneP, { committen: (text) => !text.includes(r.kurz[1]) })
  assert.equal(erg.art, 'bleibt-rot')
  assert.deepEqual(erg.einzeln.versuche.map((v) => v.ergebnis), ['Bau rot', 'Bau grün, Prüfung oder Commit gescheitert', 'Bau rot', 'Bau rot'])
}

// 9. Restzeit: Reicht sie von Anfang an nicht, wird nicht einmal der Beleg gebaut; geht sie unterwegs aus, nennt der Grund die offenen Versuche.
{
  const nie = fahre(repo(VIER), ohneP, { zeitReicht: () => false })
  assert.deepEqual([nie.baue.length, nie.erg.einzeln.grund, nie.erg.art], [1, 'die Restzeit des Jobs reicht nicht', 'zurueckgenommen'])
  let fragen = 0
  const { erg } = fahre(repo(VIER), ohneP, { zeitReicht: () => ++fragen <= 2 })
  assert.deepEqual([erg.einzeln.versuche.length, erg.einzeln.grund], [1, 'die Restzeit des Jobs reicht nicht für 3 weitere Versuche'])
  assert.equal(erg.dateien.length, 7)
}

// 10. Rücknahme in der Spanne: Davor wird nicht mehr gesucht; gibt es danach keinen Lauf, gehen alle zurück wie bisher.
{
  const zurueck = [BOT, 'chore(data): Sammler-Stand zurückgenommen (abcd1234)', { [MARKEN]: '-' }]
  const r = repo([KATALOGLAUF, ANISEARCH, zurueck, TAGESFUND, [null, ANISEARCH[1], { [MARKEN]: 'p' }]])
  const { erg } = fahre(r, ohneP)
  assert.deepEqual(erg.einzeln.versuche.map((v) => v.shas), [[r.shas[3]], [r.shas[4]]])
  assert.deepEqual(erg.laeufe, [r.shas[4], r.shas[3]])
  assert.equal(lies(r.cwd, LESESTAND), LESESTAND_NEU)
  // Ein einziger Lauf danach ist nicht „alle“: Was vor der Rücknahme schon grün war, bleibt.
  const s = repo([KATALOGLAUF, ANISEARCH, zurueck, [null, ANISEARCH[1], { [MARKEN]: 'p' }]])
  const einer = fahre(s, ohneP).erg
  assert.deepEqual([einer.dateien, lies(s.cwd, KATALOG)], [[MARKEN], 'neu'])
  assert.match(szn.meldung(einer), /^1 von 1 Sammler-Läufen .* Erhalten bleiben 0$/)
  const ohne = fahre(repo([KATALOGLAUF, ANISEARCH, zurueck]), ohneP).erg
  assert.deepEqual([ohne.einzeln.grund, ohne.laeufe.length], ['kein Lauf lässt sich für sich zurücknehmen', 2])
}

// 11. Enge Auswahl über die Schuldigenliste geht vor: keine Einzelsuche, die Meldung nennt die Dateien.
{
  const FOLGEN = 'data/wikipedia-folgen.json'
  const r = repo([[null, 'chore(data): a', { [FOLGEN]: '{"titel":{"900001":1}}' }], TAGESFUND])
  const { erg } = fahre(r, () => true, { schuldige: [900001] })
  assert.deepEqual([erg.einzeln, erg.dateien], [null, [FOLGEN]])
  assert.equal(szn.meldung(erg), '1 von 4 Dateien aus 2 Sammler-Läufen zurückgenommen: 1 schuldige Titel belegt')
  const rot = fahre(repo([[null, 'chore(data): a', { [FOLGEN]: '{"titel":{"900001":1}}' }], TAGESFUND]), (lesen) => lesen(LESESTAND) !== LESESTAND_NEU, { schuldige: [900001] }).erg
  assert.equal(szn.meldung(rot), '4 von 4 Dateien aus 2 Sammler-Läufen zurückgenommen: 1 schuldige Titel belegt, enge Auswahl blieb rot')
}

// 12. Zeitregeln an der Grenze: 32 min für einen Versuch, 20 davon bleiben „alle“; ohne Jobfrist unbegrenzt, mit unlesbarer Frist kein Versuch.
assert.equal(szn.restMinuten({ BAU_FRIST_EPOCH: '6000' }, 1200000), 80)
assert.equal(szn.restMinuten({}, 1200000), Infinity)
assert.deepEqual([31.9, 32, Infinity, NaN].map(szn.zeitFuerEinzelversuch), [false, true, true, false])
assert.deepEqual([20.5, 33, 39, 40, 41, Infinity].map(szn.commitMinuten), [1, 13, 19, 20, 20, 20])

// 13. Verdrahtung der Jobfrist im Prozess (feste Uhr): 35 min Rest geben dem Commit des Einzelversuchs 15; bei 31 wird nicht einzeln gesucht, „alle“ behält 20.
{
  const r = repo(VIER)
  const aus = prozess(r, 35)
  assert.deepEqual(aus.match(/höchstens \d+ min/g), ['höchstens 10 min', 'höchstens 10 min', 'höchstens 10 min', 'höchstens 15 min'], aus)
  assert.equal(lies(r.cwd, 'commit-umgebung.txt'), '1|durchgereicht')
  assert.equal(aus.split('Ausgabe des Befehls').length, 5, 'die Ausgabe von Bau und Commit steht im Log')
  const knapp = prozess(repo(VIER), 31)
  assert.deepEqual(knapp.match(/höchstens \d+ min/g), ['höchstens 10 min', 'höchstens 20 min'], knapp)
  assert.ok(knapp.includes('Sammler-Zurücknahme einzeln: die Restzeit des Jobs reicht nicht\n'), knapp)
  assert.match(knapp, /::warning title=Sammler-Zurücknahme::alle 4 Sammler-Läufe zurückgenommen .* die Restzeit des Jobs reicht nicht\n/)
}

// 14. Die Frist eines Befehls beendet auch seine Kinder: Ein abgebrochener Commit schreibt nicht in den nächsten Versuch.
{
  const cwd = path.join(wurzel, 'frist')
  fs.mkdirSync(cwd)
  const nachher = path.join(cwd, 'nachher.txt').replaceAll('\\', '/')
  assert.equal(szn.lauf('exit 0', process.env, 1), true)
  assert.equal(szn.lauf('exit 3', process.env, 1), false)
  const zeilen = []
  const drucke = console.log
  console.log = (z) => zeilen.push(z)
  const ok = szn.lauf(`bash -c 'sleep 2; echo x > "${nachher}"'; true`, process.env, 1 / 60)
  console.log = drucke
  assert.equal(ok, false)
  assert.match(zeilen[1], /^Sammler-Zurücknahme: nach 0 min abgebrochen: bash -c 'sleep 2;/)
  execFileSync('bash', ['-c', 'sleep 2'], { windowsHide: true, timeout: 10000 })
  assert.equal(fs.existsSync(nachher), false)
}

fs.rmSync(wurzel, { recursive: true, force: true })
console.log('sammler-einzeln.test: ok (17.12.2026 nachgestellt, Gegenfall, Nachfolger, fremder Grund, zwei Ursachen, Restzeit, Rücknahme in der Spanne)')
