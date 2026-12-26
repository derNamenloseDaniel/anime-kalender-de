/**
 * Tests: Konflikt in der News-Historie, den Plakaten oder den Disc-Ausgaben hält den Zug nicht mehr an (26.12.2026, Fahrt-Lauf 51867757561). Echtes git in Wegwerf-Repos unter os.tmpdir,
 * gh als Attrappe, die nur die wirklich gemergten Unter-PRs kennt: Ein gelöster Merge muss auch die Herkunftsprüfung vor dem Schieben bestehen.
 * Nur Module, die es vor der Änderung schon gab; erwartete Werte stehen fest hier. Aufruf: node tools/zug-fahrt-historie.test.mjs
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { holeBotStand, nachzug } from './zug-abfahrt.mjs'
import { gitIn, main, start } from './zug-fahrt.mjs'
import { zugHerkunft } from './zug-herkunft.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-historie-test-'))
const BOT = 'anime-kalender-daten[bot]'
const HISTORIE = ['data', 'news-historie.json'].join('/')
const KOPF_DATEI = 'public/data/datenbank-kopf.json'
const CODE = 'web/src/q.ts'
const JETZT = new Date('2026-12-26T10:00:00Z')
delete process.env.GITHUB_STEP_SUMMARY
// Ein Mutant, der den Pfad beim Schreiben verkürzt, träfe sonst die echten Dateien unter data/.
process.chdir(wurzel)

// Form der echten Datei: je Schlüssel eine Zuordnung, alles in einer Zeile ohne Zeilenende.
const BASIS = {
  zuerst: { 'neu:900001:joyn': '2026-12-01', 'neu:900002:adn': '2026-12-02', 'neu:900003:joyn': '2026-12-03' },
  anbieter: { '900001:joyn': '2026-11-01', '900002:adn': '2026-11-02', '900003:joyn': '2026-11-03' },
  termine: { '900001:a': ['x', 'y'], '900002:b': ['z'] },
}
/** Zug von Hand (wie #8169): zwei neue Anbieter-Tage, einer geändert. */
const ZUG = { ...BASIS, anbieter: { ...BASIS.anbieter, '900002:adn': '0000-00-00', '900004:prime': '0000-00-00', '900005:prime': '0000-00-00' } }
/** Bestandsbau auf main: neue Meldung, ein Termin weg, ein neuer Anbieter-Tag. */
const MAIN = { zuerst: { ...BASIS.zuerst, 'neu:900006:adn': '2026-12-26' }, anbieter: { ...BASIS.anbieter, '900006:adn': '2026-12-26' }, termine: { '900002:b': ['z'] } }
const BEIDE = {
  zuerst: { 'neu:900001:joyn': '2026-12-01', 'neu:900002:adn': '2026-12-02', 'neu:900003:joyn': '2026-12-03', 'neu:900006:adn': '2026-12-26' },
  anbieter: { '900001:joyn': '2026-11-01', '900002:adn': '0000-00-00', '900003:joyn': '2026-11-03', '900006:adn': '2026-12-26', '900004:prime': '0000-00-00', '900005:prime': '0000-00-00' },
  termine: { '900002:b': ['z'] },
}
const MAIN_WIDERSPRUCH = { ...MAIN, anbieter: { ...MAIN.anbieter, '900002:adn': '2026-12-20' } }
const GRUND = 'Widerspruch bei anbieter/900002:adn: PR und main ändern es verschieden'
const LAUT = `ACHTUNG, Konflikt zusammengeführt statt angehalten: ${HISTORIE} (aus dem Zug auf den Stand von main übertragen: anbieter 3)`
const zeile = (o) => JSON.stringify(o)

let zaehler = 0
/**
 * origin (bare) und Klon. `dateien`: { Pfad: [Basis, Zug, main] }, null = fehlt. Der Zug trägt zwei Unter-PRs (#101 Code, #102 die Dateien);
 * `aendereMain()` setzt den main-Stand als Bot (sofort, außer `jetzt: false`).
 */
function welt(dateien, { jetzt = true } = {}) {
  const ordner = path.join(wurzel, `w${++zaehler}`)
  mkdirSync(ordner)
  const klon = path.join(ordner, 'klon')
  gitIn(ordner)(['init', '-q', '--bare', '-b', 'main', 'origin.git'])
  gitIn(ordner)(['clone', '-q', 'origin.git', klon])
  const git = gitIn(klon)
  const origin = gitIn(path.join(ordner, 'origin.git'))
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  for (const [k, v] of [['user.name', 'anime-kalender-zug'], ['user.email', 'zug@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(['config', k, v])
  const commit = (stand, text, autor) => {
    for (const [datei, inhalt] of Object.entries(stand)) {
      if (inhalt === null) git(['rm', '-q', '--ignore-unmatch', datei])
      else {
        mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
        writeFileSync(path.join(klon, datei), inhalt)
        git(['add', datei])
      }
    }
    git(['commit', '-q', `--author=${autor} <a@example.invalid>`, '-m', text])
    return git(['rev-parse', 'HEAD']).trim()
  }
  const stand = (i) => Object.fromEntries(Object.entries(dateien).map(([d, s]) => [d, s[i]]))
  commit({ 'start.txt': 'a\n', ...stand(0) }, 'Anfang', 'Mensch')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'zug'])
  const prs = { [commit({ 'web/src/x.ts': 'x\n' }, 'feat(a): Unter-PR (#101)', 'Mensch')]: 101, [commit(stand(1), 'data(b): Unter-PR (#102)', 'Mensch')]: 102 }
  git(['push', '-q', 'origin', 'zug'])
  git(['checkout', '-q', 'main'])
  const aendereMain = () => {
    git(['checkout', '-q', '-B', 'main', 'origin/main'])
    commit(stand(2), 'chore(data): Bestand neu gebaut', BOT)
    git(['push', '-q', 'origin', 'main'])
  }
  if (jetzt) aendereMain()
  const ref = (r) => origin(['rev-parse', r]).trim()
  const hat = (r) => origin(['for-each-ref', `refs/heads/${r}`]).trim() !== ''
  const inhalt = (r, d) => origin(['show', `${r}:${d}`])
  const sauber = () => git(['status', '--porcelain']).trim() === '' && !existsSync(path.join(klon, '.git', 'MERGE_HEAD'))
  return { git, klon, prs, ref, hat, inhalt, sauber, aendereMain, commit }
}

const PR_KOPF = 'c'.repeat(40)
/** gh-Attrappe: Unter-PRs aus `prs` (Merge-Commit → Nummer, Kette grün, Prüfer ok), jeder andere Commit hat keinen PR; Fahrt-PR #7, Kettenlauf 9 auf `kopf` grün. */
function ghAttrappe(prs, kopf = () => 'x') {
  const schreib = []
  const gh = (a) => {
    const [befehl, art, nr] = a
    const pulls = befehl === 'api' && /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})\/pulls$/.exec(art)
    if (pulls) return JSON.stringify(prs[pulls[1]] ? [{ number: prs[pulls[1]], merge_commit_sha: pulls[1], merged_at: '2026-12-26T08:00:00Z', base: { ref: 'zug' } }] : [])
    if (befehl === 'api' && art === `repos/{owner}/{repo}/commits/${PR_KOPF}`) return '2026-12-26T06:00:00Z\n'
    if (befehl === 'pr' && art === 'view') {
      const statusCheckRollup = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: '2026-12-26T06:20:00Z' }]
      const comments = [{ author: { login: 'github-actions' }, createdAt: '2026-12-26T06:30:00Z', body: `**Prüfer-Review** für ${PR_KOPF.slice(0, 9)} - Urteil: **ok**` }]
      return JSON.stringify({ number: Number(nr), isDraft: false, headRefOid: PR_KOPF, statusCheckRollup, comments })
    }
    if (befehl === 'pr' && art === 'list') return JSON.stringify(a.includes('zug-fahrt') ? [{ number: 7 }] : [])
    if (befehl === 'run' && art === 'view') return JSON.stringify({ databaseId: 9, workflowName: 'PR-Prüfkette', headBranch: 'zug-fahrt', headSha: kopf(), status: 'completed', conclusion: 'success', attempt: 1 })
    if (befehl === 'run' && art === 'list') return '[]'
    if ((befehl === 'pr' && art === 'comment') || (befehl === 'workflow' && art === 'run')) {
      schreib.push(a.join(' '))
      return ''
    }
    throw new Error(`gh-Attrappe kennt nicht: ${a.join(' ')}`)
  }
  return { gh, schreib }
}
/** Start der Fahrt; Rückgabe { exit, zeilen, schreib, gh }. */
function fahre(w) {
  const zeilen = []
  const { gh, schreib } = ghAttrappe(w.prs, () => w.ref('refs/heads/zug-fahrt'))
  const exit = start({ gh, git: w.git, melde: (z) => zeilen.push(z), trocken: false, jetzt: JETZT })
  return { exit, zeilen, schreib, gh }
}
/** Kette auf der Fahrt grün, scharf (`--schieben`): Exit und Zeilen. */
function schiebe(w, gh) {
  const zeilen = []
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--schieben'], { gh, git: w.git, melde: (z) => zeilen.push(z) })
  return { exit, zeilen }
}
const historie = (m = MAIN, z = ZUG) => ({ [HISTORIE]: [zeile(BASIS), zeile(z), zeile(m)] })

console.log('Fahrt: Konflikt nur in der News-Historie wird zusammengeführt (Anlass)')
{
  const w = welt(historie())
  const r = fahre(w)
  pruefe('start: Exit 0, kein FEHLER, laute Zeile mit Datei und Zahl', r.exit === 0 && !r.zeilen.some((z) => z.startsWith('FEHLER')) && r.zeilen.includes(LAUT), r.zeilen)
  pruefe('Ergebnis: Einträge des Zugs und Stand von main, eine Zeile ohne Zeilenende', w.hat('zug-fahrt') && w.inhalt('zug-fahrt', HISTORIE) === zeile(BEIDE), w.hat('zug-fahrt') && w.inhalt('zug-fahrt', HISTORIE))
  pruefe('die laute Zeile steht auch im Kommentar am Fahrt-PR', r.schreib.some((s) => s.startsWith('pr comment 7') && s.includes(LAUT)), r.schreib)
  const kopf = w.hat('zug-fahrt') ? w.ref('refs/heads/zug-fahrt') : 'fehlt'
  const s = schiebe(w, r.gh)
  pruefe('grüne Kette: Herkunft nimmt den gelösten Merge an, main steht auf dem Fahrt-Kopf, kein Halt', s.exit === 0 && w.ref('refs/heads/main') === kopf && !w.hat('zug-halt'), s)
  pruefe('Herkunft-Zeile: 2 PR, 1 Merge von main', s.zeilen.some((z) => z === 'Herkunft: 3 Commits geprüft (PR 2, main 1, Revert 0)'), s.zeilen)
}

console.log('Halt bleibt: Widerspruch, fremde Datei, fehlende Fassung, anderes Format')
for (const [name, dateien, soll] of [
  ['Widerspruch im selben Eintrag', historie(MAIN_WIDERSPRUCH), `${HISTORIE} (${GRUND})`],
  ['fremde Datei dazu', { ...historie(), [CODE]: ['a\n', 'zug\n', 'main\n'] }, CODE],
  ['Widerspruch und fremde Datei', { ...historie(MAIN_WIDERSPRUCH), [CODE]: ['a\n', 'zug\n', 'main\n'] }, `${HISTORIE} (${GRUND}), ${CODE}`],
  ['main löscht die Historie', { [HISTORIE]: [zeile(BASIS), zeile(ZUG), null] }, `${HISTORIE} (auf einer Seite neu angelegt oder gelöscht)`],
  ['main schreibt mehrzeilig', { [HISTORIE]: [zeile(BASIS), zeile(ZUG), JSON.stringify(MAIN, null, 1)] }, `${HISTORIE} (nicht einzeiliges JSON ohne doppelte Schlüssel)`],
  ['andere einzeilige Datei, gleicher Aufbau', { 'data/kennungen.json': [zeile(BASIS), zeile(ZUG), zeile(MAIN)] }, 'data/kennungen.json'],
]) {
  const w = welt(dateien)
  const r = fahre(w)
  pruefe(`${name} → Exit 1, Zeile nennt genau: ${soll}`, r.exit === 1 && r.zeilen.at(-1) === `FEHLER main lässt sich nicht in den Zug holen, Konflikt in: ${soll}`, r.zeilen)
  pruefe(`${name} → nichts gepusht, Merge abgebrochen`, !w.hat('zug-fahrt') && w.sauber())
}

console.log('Plakate und Disc-Ausgaben: Fahrt führt zusammen und schiebt, Widerspruch hält')
{
  const [PLAKATE, DISC] = ['tmdb-poster.json', 'disc-ausgaben.json'].map((n) => ['data', n].join('/'))
  const bild = (p, inhaltAm = '2026-12-01') => ({ p, w: 1000, h: 1500, l: 'en', inhaltAm })
  const plakate = [{ 900001: bild('/a.jpg'), 900002: null }, { 900001: bild('/a.jpg'), 900002: bild('/zug.jpg') }, { 900001: bild('/a.jpg', '2026-12-26'), 900002: null, 900003: null }]
  const disc = [{ 900001: ['a'], 900002: ['b'] }, { 900001: ['a', 'z'], 900002: ['b'] }, { 900001: ['a'], 900002: ['b', 'm'] }]
  const w = welt({ [PLAKATE]: plakate.map(zeile), [DISC]: disc.map(zeile) })
  const r = fahre(w)
  const laut = `ACHTUNG, Konflikt zusammengeführt statt angehalten: ${DISC} (aus dem Zug auf den Stand von main übertragen: Einträge 1); ${PLAKATE} (aus dem Zug auf den Stand von main übertragen: Einträge 1)`
  pruefe('start: Exit 0, beide Dateien laut gemeldet', r.exit === 0 && r.zeilen.includes(laut), r.zeilen)
  const soll = zeile({ 900001: bild('/a.jpg', '2026-12-26'), 900002: bild('/zug.jpg'), 900003: null })
  pruefe('Plakate: Bild des Zugs, Abruftag und Neues von main, wie der Lauf geschrieben', w.hat('zug-fahrt') && w.inhalt('zug-fahrt', PLAKATE) === soll, w.hat('zug-fahrt') && w.inhalt('zug-fahrt', PLAKATE))
  pruefe('Disc: je Liste die geänderte Seite', w.hat('zug-fahrt') && w.inhalt('zug-fahrt', DISC) === zeile({ 900001: ['a', 'z'], 900002: ['b', 'm'] }))
  const s = schiebe(w, r.gh)
  pruefe('grüne Kette: Herkunft nimmt den Merge an, geschoben, kein Halt', s.exit === 0 && !w.hat('zug-halt') && w.hat('zug-fahrt') && w.ref('refs/heads/main') === w.ref('refs/heads/zug-fahrt'), s)
  const w2 = welt({ [PLAKATE]: [zeile({ 900001: bild('/a.jpg') }), zeile({ 900001: bild('/zug.jpg') }), zeile({ 900001: bild('/main.jpg') })] })
  const r2 = fahre(w2)
  pruefe('Plakate: verschiedene Bilder → Halt mit Feld, nichts gepusht', r2.exit === 1 && r2.zeilen.at(-1) === `FEHLER main lässt sich nicht in den Zug holen, Konflikt in: ${PLAKATE} (Widerspruch bei /900001/p: PR und main ändern es verschieden)` && !w2.hat('zug-fahrt') && w2.sauber(), r2.zeilen)
}

console.log('Zusammen mit einer Datei, in der main gewinnt')
{
  const w = welt({ ...historie(), [KOPF_DATEI]: ['basis\n', 'zug\n', 'main\n'] })
  const r = fahre(w)
  pruefe('Fahrt: beide gelöst, beide gemeldet', r.exit === 0 && r.zeilen.includes(LAUT) && r.zeilen.includes(`Bot-Datei(en) vom Stand main übernommen: ${KOPF_DATEI}`), r.zeilen)
  pruefe('Fahrt: Historie zusammengeführt, Kopfdatei von main', w.hat('zug-fahrt') && w.inhalt('zug-fahrt', HISTORIE) === zeile(BEIDE) && w.inhalt('zug-fahrt', KOPF_DATEI) === 'main\n')
  const s = schiebe(w, r.gh)
  pruefe('grüne Kette: geschoben, kein Halt', s.exit === 0 && w.hat('zug-fahrt') && w.ref('refs/heads/main') === w.ref('refs/heads/zug-fahrt') && !w.hat('zug-halt'), s)
}
{
  // Bestand vor dieser Änderung: „main gewinnt“ löste den Merge, die Herkunftsprüfung hielt ihn danach für fremd.
  const w = welt({ [KOPF_DATEI]: ['basis\n', 'zug\n', 'main\n'] })
  const r = fahre(w)
  const s = schiebe(w, r.gh)
  pruefe('nur Kopfdatei im Konflikt: grüne Kette schiebt, kein Halt wegen fremdem Commit', s.exit === 0 && !w.hat('zug-halt') && w.ref('refs/heads/main') === w.ref('refs/heads/zug-fahrt'), s.zeilen)
}

console.log('Nachzug und Bot-Stand')
{
  const w = welt(historie())
  const r = nachzug(w.git)
  pruefe('Nachzug: zusammengeführt, kein Alarm, Zeile sagt es', !r.alarm && w.inhalt('zug', HISTORIE) === zeile(BEIDE) && r.zeile === `Nachzug: zug steht auf ${w.ref('refs/heads/zug').slice(0, 9)} (main hineingemergt); ${LAUT}`, r)
  w.git(['fetch', '-q', 'origin'])
  pruefe('Nachzug: die nächste Fahrt nimmt diesen Merge an', zugHerkunft({ git: w.git, gh: ghAttrappe(w.prs).gh }, w.ref('refs/heads/zug')).art === 'ok')
}
{
  const w = welt(historie(MAIN_WIDERSPRUCH))
  const vorher = w.ref('refs/heads/zug')
  const r = nachzug(w.git)
  pruefe('Nachzug: Widerspruch → ALARM mit Grund, zug unverändert, Merge abgebrochen', r.alarm && r.zeile === `ALARM Nachzug: Konflikt beim Holen von main in den Zug (${HISTORIE} (${GRUND})), der Zug hält an` && w.ref('refs/heads/zug') === vorher && w.sauber(), r)
}
{
  const w = welt(historie(), { jetzt: false })
  const r = fahre(w)
  w.aendereMain() // der Bestandsbau schreibt, während die Kette läuft
  const s = schiebe(w, r.gh)
  pruefe('Bot-Stand nach grüner Kette: geholt und zusammengeführt', s.exit === 0 && w.inhalt('main', HISTORIE) === zeile(BEIDE), s.zeilen)
  pruefe('Bot-Stand: das Fahrt-Log nennt es', s.zeilen.some((z) => z.includes('Schritt geschoben') && z.includes(`Bau und Deploy werden gestartet; ${LAUT}`)), s.zeilen)
}
{
  const w = welt(historie(MAIN_WIDERSPRUCH), { jetzt: false })
  fahre(w)
  w.aendereMain()
  const vorher = w.ref('refs/heads/main')
  const r = holeBotStand(w.git, w.ref('refs/heads/zug-fahrt'))
  pruefe('Bot-Stand: Widerspruch → nein mit Grund, main unverändert', r.art === 'nein' && r.grund === `Konflikt mit dem Bot-Stand in: ${HISTORIE} (${GRUND})` && w.ref('refs/heads/main') === vorher && w.sauber(), r)
}

{
  const w = welt({ 'public/data/a.json': ['1\n', '1\n', '2\n'], [CODE]: ['a\n', 'zug\n', 'a\n'] })
  const r = nachzug(w.git)
  pruefe('Nachzug ohne Konflikt: Zeile ohne Zusatz', !r.alarm && r.zeile === `Nachzug: zug steht auf ${w.ref('refs/heads/zug').slice(0, 9)} (main hineingemergt)`, r)
}

console.log('Herkunft: nur genau die Lösung der Fahrt gilt')
{
  // Kollidiert eine Wiedervorlage-Liste, kommen alle von main: auch die zweite, die nur der Zug änderte.
  const [ERSTE, ZWEITE] = ['public/data/pruefliste-stand.json', 'extension/offene-disney.js']
  const w = welt({ [ERSTE]: ['basis\n', 'zug\n', 'main\n'], [ZWEITE]: ['basis\n', 'zug\n', 'basis\n'] })
  const r = fahre(w)
  const s = schiebe(w, r.gh)
  pruefe('Listen: Fahrt nimmt beide von main, die Herkunft nimmt es an', s.exit === 0 && !w.hat('zug-halt') && w.inhalt('main', ERSTE) === 'main\n' && w.inhalt('main', ZWEITE) === 'basis\n', s.zeilen)
  const w2 = welt({ [ERSTE]: ['basis\n', 'zug\n', 'main\n'], [ZWEITE]: ['basis\n', 'zug\n', 'basis\n'] })
  fahre(w2)
  writeFileSync(path.join(w2.klon, ZWEITE), 'zug\n')
  w2.git(['add', ZWEITE])
  w2.git(['commit', '-q', '--amend', '--no-edit'])
  const f = zugHerkunft({ git: w2.git, gh: ghAttrappe(w2.prs).gh }, w2.git(['rev-parse', 'HEAD']).trim())
  pruefe('Listen: zweite Liste mit dem Stand des Zugs → fremd, nennt sie', f.art === 'fremd' && f.grund.endsWith(`(Konflikt anders gelöst als die Fahrt: ${ZWEITE})`), f)
}
{
  const w = welt({ ...historie(), [KOPF_DATEI]: ['basis\n', 'zug\n', 'main\n'], [CODE]: ['a\n', 'a\n', 'a\n'] })
  fahre(w)
  const gut = w.git(['rev-parse', 'zug-fahrt']).trim()
  const urteil = () => zugHerkunft({ git: w.git, gh: ghAttrappe(w.prs).gh }, w.git(['rev-parse', 'HEAD']).trim())
  pruefe('Kontrolle: Merge der Fahrt → ok', w.git(['rev-parse', 'HEAD']).trim() === gut && urteil().art === 'ok', urteil())
  // merge-tree antwortet nicht (kein Exit 1) oder nennt keine Konfliktdatei: nie „ok“.
  const mitMergeTree = (fehler) => zugHerkunft({ git: (a) => { if (a[0] === 'merge-tree' && a.includes('-z')) throw Object.assign(new Error('x'), fehler); return w.git(a) }, gh: ghAttrappe(w.prs).gh }, gut)
  const tot = mitMergeTree({ status: 128, stdout: '', stderr: 'fatal: bad object' })
  pruefe('merge-tree scheitert mit Exit 128 → unlesbar mit Grund, kein fremd', tot.art === 'unlesbar' && tot.grund === 'Herkunft nicht lesbar: fatal: bad object', tot)
  const leer = mitMergeTree({ status: 1, stdout: `${'e'.repeat(40)}\0` })
  pruefe('merge-tree nennt keine Konfliktdatei → fremd', leer.art === 'fremd' && leer.grund.endsWith('(kein sauberer Merge: Konflikt in keiner erkennbaren Datei)'), leer)
  for (const [name, datei, inhalt] of [
    ['Historie mit einem Eintrag mehr', HISTORIE, zeile({ ...BEIDE, zuerst: { ...BEIDE.zuerst, 'neu:900009:adn': 'x' } })],
    ['Historie nur mit dem Stand von main', HISTORIE, zeile(MAIN)],
    ['Kopfdatei mit dem Stand des Zugs', KOPF_DATEI, 'zug\n'],
    ['Code-Datei zusätzlich geändert', CODE, 'boese\n'],
    ['neue Datei zusätzlich', 'web/src/neu.ts', 'boese\n'],
  ]) {
    w.git(['reset', '-q', '--hard', gut])
    writeFileSync(path.join(w.klon, datei), inhalt)
    w.git(['add', datei])
    w.git(['commit', '-q', '--amend', '--no-edit'])
    const r = urteil()
    pruefe(`${name} → fremd, nennt ${datei}`, r.art === 'fremd' && r.grund.endsWith(`Merge von main mit anderem Baum als git merge-tree (Konflikt anders gelöst als die Fahrt: ${datei})`), r)
  }
}
{
  // Von Hand gelöster Konflikt in einer Code-Datei bleibt fremd.
  const w = welt({ ...historie(), [CODE]: ['a\n', 'zug\n', 'main\n'] })
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '-q', '-s', 'ours', '--no-edit', '-m', "Merge branch 'main' into zug", 'origin/main'])
  const r = zugHerkunft({ git: w.git, gh: ghAttrappe(w.prs).gh }, w.git(['rev-parse', 'HEAD']).trim())
  pruefe('Code-Konflikt von Hand gelöst → fremd, nennt nur die Code-Datei', r.art === 'fremd' && r.grund.endsWith(`(kein sauberer Merge: Konflikt in ${CODE})`), r)
}

process.chdir(os.tmpdir())
rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-fahrt-historie.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-fahrt-historie.test: alle Fälle grün')
