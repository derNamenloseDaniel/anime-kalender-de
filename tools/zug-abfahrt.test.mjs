/**
 * Tests für tools/zug-abfahrt.mjs und die Abfahrt in tools/zug-fahrt.mjs (Tagesgrenze, Bot-Stand nachholen, Nachzug, `urteil --auto`):
 * echtes git in Wegwerf-Repos unter os.tmpdir, gh als Attrappe. Erwartete Werte stehen fest hier. Aufruf: node tools/zug-abfahrt.test.mjs
 */
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { TAGES_GRENZE, TAKT_STUNDEN_UTC, ausnahmenZeile, ausstehendeFahrten, erweiterungsZeile, fahrtenHeute, fremdeCommits, handstartSperre, holeBotStand, istBotPfad, leseCommits, nachzug } from './zug-abfahrt.mjs'
import { bereiteFahrt, gitIn, main, start, urteil } from './zug-fahrt.mjs'
import { BAU_DATEIEN, LISTEN_DATEIEN, ZUG_BOT_DATEIEN, mainGewinnt, nenne } from './zug-bau-dateien.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-abfahrt-test-'))
let zaehler = 0
const BOT = 'anime-kalender-daten[bot]'

/** origin (bare) mit main, Klon; Zug mit Unter-PR #101; `schreibe(datei, inhalt, text, autor)` committet als `autor`. */
function welt() {
  const ordner = path.join(wurzel, `w${++zaehler}`)
  mkdirSync(ordner)
  const origin = path.join(ordner, 'origin.git')
  const klon = path.join(ordner, 'klon')
  gitIn(ordner)(['init', '-q', '--bare', '-b', 'main', origin])
  gitIn(ordner)(['clone', '-q', origin, klon])
  const git = gitIn(klon)
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'])
  for (const [k, v] of [['user.name', 'anime-kalender-zug'], ['user.email', 'zug@example.invalid'], ['commit.gpgsign', 'false'], ['core.autocrlf', 'false']]) git(['config', k, v])
  const schreibe = (datei, inhalt, text, autor = 'Mensch') => {
    mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
    writeFileSync(path.join(klon, datei), inhalt)
    git(['add', datei])
    git(['commit', '-q', `--author=${autor} <a@example.invalid>`, '-m', text])
  }
  schreibe('start.txt', 'a\n', 'Anfang')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'zug'])
  schreibe('web/src/x.ts', 'x\n', 'feat(a): Unter-PR (#101)')
  git(['push', '-q', 'origin', 'zug'])
  git(['checkout', '-q', 'main'])
  const gitOrigin = gitIn(origin)
  const ref = (r) => gitOrigin(['rev-parse', r]).trim()
  /** Commit direkt auf origin/main (wie ein Bot): Klon auf main holen, schreiben, pushen. */
  const aufMain = (datei, inhalt, text, autor = BOT) => {
    git(['fetch', '-q', 'origin', 'main'])
    git(['checkout', '-q', '-B', 'main', 'origin/main'])
    schreibe(datei, inhalt, text, autor)
    git(['push', '-q', 'origin', 'main'])
  }
  return { git, schreibe, gitOrigin, ref, aufMain, ordner, klon }
}
/** Welt mit gestarteter Fahrt; `kopf` ist der Kopf von zug-fahrt. */
function weltMitFahrt() {
  const w = welt()
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  return { w, kopf: w.ref('refs/heads/zug-fahrt') }
}
/** Herkunft (tools/zug-herkunft.mjs): jeder Zug-Commit ist der Merge von PR #500 auf zug, Kette grün, Prüfer ok; Form wie in tools/zug-fahrt.test.mjs. */
const HERKUNFT_KOPF = 'c'.repeat(40)
function herkunftAntwort(a) {
  const pulls = a[0] === 'api' && /^repos\/\{owner\}\/\{repo\}\/commits\/([0-9a-f]{40})\/pulls$/.exec(a[1])
  if (pulls) return JSON.stringify([{ number: 500, merge_commit_sha: pulls[1], merged_at: '2026-12-01T09:40:00Z', base: { ref: 'zug' } }])
  if (a[0] === 'api' && a[1] === `repos/{owner}/{repo}/commits/${HERKUNFT_KOPF}`) return '2026-12-01T09:00:00Z\n'
  if (a[0] === 'pr' && a[1] === 'view' && a[2] === '500') {
    const rollup = [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion: 'SUCCESS', completedAt: '2026-12-01T09:20:00Z' }]
    const comments = [{ author: { login: 'github-actions' }, createdAt: '2026-12-01T09:30:00Z', body: `**Prüfer-Review** für ${HERKUNFT_KOPF.slice(0, 9)} - Urteil: **ok**` }]
    return JSON.stringify({ number: 500, isDraft: false, headRefOid: HERKUNFT_KOPF, statusCheckRollup: rollup, comments })
  }
  return null
}
function ghAttrappe({ kopf = 'x', conclusion = 'success', pr = 7 } = {}) {
  const schreib = []
  const gh = (a) => {
    const herkunft = herkunftAntwort(a)
    if (herkunft !== null) return herkunft
    if (a[0] === 'pr' && a[1] === 'list') return JSON.stringify(a.includes('zug-fahrt') && pr !== null ? [{ number: pr }] : [])
    if (a[0] === 'run' && a[1] === 'view' && a.includes('--log-failed')) return ''
    if (a[0] === 'run' && a[1] === 'view') return JSON.stringify({ databaseId: 9, workflowName: 'PR-Prüfkette', headBranch: 'zug-fahrt', headSha: kopf, status: 'completed', conclusion })
    if (a[0] === 'run' && a[1] === 'list') return '[]'
    if (['create', 'comment', 'close', 'run'].includes(a[1])) {
      schreib.push(a.slice(0, 4).join(' '))
      return ''
    }
    throw new Error(`gh-Attrappe kennt nicht: ${a.join(' ')}`)
  }
  return { gh, schreib }
}
const mitPushes = (w, pushes, vorPush = () => {}) => (a) => {
  if (a[0] === 'push') {
    vorPush(a)
    pushes.push(a.join(' '))
  }
  return w.git(a)
}
delete process.env.GITHUB_STEP_SUMMARY

console.log('Bot-Pfade und fremde Commits')
for (const [datei, soll] of [['public/data/titles.json', true], ['public/og/a.png', true], ['data/sammler-x.json', true], ['data/curated/a.yaml', false], ['daniel-zum-abarbeiten/stand.md', true], ['extension/offene-titel.js', true], ['extension/manifest.json', true], ['extension/amazon.js', false], ['tools/umfang-grenzen.json', false], ['web/src/x.ts', false], ['datax/a', false]]) {
  pruefe(`${datei} → ${soll}`, istBotPfad(datei) === soll)
}
{
  // Format von holeBotStand: Hash, Autor, Verfasser und Einreicher samt Adresse, Eltern, Betreff; dann die Dateien.
  const BAU = 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>'
  const eintrag = (b, autor, dateien, { wer = `${autor} <a@example.invalid>`, betreff = 'chore(data): Bestand neu gebaut' } = {}) =>
    `\x01${b.repeat(40)}\t${autor}\t${wer}\t${wer}\t${'9'.repeat(40)}\t${betreff}\n${dateien.map((d) => `${d}\n`).join('')}\n`
  const log = [
    eintrag('a', BOT, ['public/data/a.json', 'data/b.json']),
    eintrag('b', 'github-actions[bot]', ['tools/umfang-grenzen.json']),
    eintrag('c', 'Daniel', ['public/data/a.json']),
    eintrag('d', 'anime-kalender-bot', []),
    eintrag('e', 'github-actions[bot]', ['tools/umfang-grenzen.json', 'data/b.json'], { wer: BAU }),
    eintrag('f', 'github-actions[bot]', ['tools/umfang-grenzen.json'], { wer: BAU, betreff: 'chore(data): Bestand neu gebaut\tx' }),
  ].join('')
  const f = fremdeCommits(leseCommits(log))
  const soll = [
    { sha: 'b'.repeat(40), grund: 'Pfad tools/umfang-grenzen.json, Verfasser github-actions[bot] <a@example.invalid>, nicht der Bestandsbau' },
    { sha: 'c'.repeat(40), grund: 'Autor Daniel' },
    { sha: 'f'.repeat(40), grund: 'Pfad tools/umfang-grenzen.json, Betreff „chore(data): Bestand neu gebaut\tx“, nicht „chore(data): Bestand neu gebaut“' },
  ]
  pruefe('Bot auf Bot-Pfaden und Bestandsbau auf einer Grenzdatei zählen nicht; Grenzdatei in anderer Form und Mensch auf Daten zählen; Commit ohne Dateien vom Bot zählt nicht', JSON.stringify(f) === JSON.stringify(soll), f)
  pruefe('leeres Log → keine fremden', fremdeCommits(leseCommits('')).length === 0)
}

console.log('Tagesgrenze: Zählung auf origin/main seit Berliner Mitternacht')
{
  const aufrufe = []
  const git = (a) => {
    aufrufe.push(a)
    if (a[0] === 'diff') return a.at(-1) === 'e1' ? 'extension/amazon.js\0extension/box.js\0' : a.at(-1) === 'l1' ? '' : 'extension/amazon.js\0web/src/x.ts\0'
    const M = "Merge branch 'main' into zug"
    return [`w1\t${M}`, 'n1\tNachzug: main in den Zug', `x1\t${M} (alt)`, `e1\t${M}`, `l1\t${M}`, ''].join('\n')
  }
  const n = fahrtenHeute(git, new Date('2026-12-01T23:30:00Z'))
  pruefe('nur der exakte Fahrt-Betreff zählt; Fracht nur Erweiterung (e1) zählt nicht, leere Fracht (l1) zählt', n.gezaehlt === 2 && n.nurErweiterung === 1, n)
  pruefe('Fracht = Fahrt gegen ihren zweiten Elternteil (main davor), ohne Umbenennungserkennung', JSON.stringify(aufrufe[1]) === JSON.stringify(['diff', '--name-only', '--no-renames', '-z', 'w1^2', 'w1']), aufrufe[1])
  pruefe('Winter: Berliner Tag 02.12. beginnt 01.12. 23:00 UTC, gezählt auf origin/main mit Kennung des Zugs', JSON.stringify(aufrufe[0]) === JSON.stringify(['log', 'origin/main', '--since=2026-12-02T00:00:00+01:00', '--committer=anime-kalender-zug', '--format=%H%x09%s']), aufrufe[0])
}
/** `args`: über `main` wie im Workflow statt über `start`. */
const startMitZaehler = (w, anzahl, { takt = true, jetzt = '2026-12-01T10:00:00Z', args } = {}) => {
  const zeilen = []
  const { gh, schreib } = ghAttrappe({ pr: null })
  const git = (a) => (a[0] === 'log' && a.some((x) => x.startsWith('--committer=')) ? Array(anzahl).fill("HEAD\tMerge branch 'main' into zug").join('\n') : a[0] === 'diff' && a.at(-1) === 'HEAD' ? 'web/src/x.ts\0' : w.git(a))
  const welche = { gh, git, melde: (z) => zeilen.push(z), jetzt: new Date(jetzt) }
  const exit = args ? main(args, welche) : start({ ...welche, trocken: false, takt })
  return { exit, zeilen, schreib }
}
{
  const w = welt()
  const r = startMitZaehler(w, 12)
  pruefe('12 Fahrten heute → keine 13., nichts gepusht, kein PR', r.exit === 0 && r.schreib.length === 0 && r.zeilen.includes('Fahrten heute (Berliner Tag): 12 von 12') && /Tagesgrenze erreicht/.test(r.zeilen.at(-1)), r)
  let zugFahrt = ''
  try {
    zugFahrt = w.ref('refs/heads/zug-fahrt')
  } catch {
    zugFahrt = 'fehlt'
  }
  pruefe('12 Fahrten: zug-fahrt nicht angelegt', zugFahrt === 'fehlt', zugFahrt)
  const r11 = startMitZaehler(welt(), 11)
  pruefe('11 Fahrten heute → Fahrt 12 startet (PR angelegt)', r11.exit === 0 && r11.schreib.some((s) => s.startsWith('pr create')) && r11.zeilen.includes('Fahrten heute (Berliner Tag): 11 von 12'), r11)
  pruefe('start nennt die Ausnahmen des Tages direkt nach den Fahrten', r11.zeilen[r11.zeilen.indexOf('Fahrten heute (Berliner Tag): 11 von 12') + 2] === 'Ausnahmen heute (Berliner Tag): 0', r11.zeilen)
  pruefe('start nennt getrennt, was nicht zählt', r11.zeilen.includes('Nicht gezählt heute: Fahrten nur mit Erweiterung: 0; Erweiterungs-PRs direkt auf main: 0'), r11.zeilen)
}
console.log('Start von Hand: nimmt keiner geplanten Fahrt den Platz (28.12.2026)')
{
  const uhr = (z) => new Date(`2026-12-28T${z}Z`)
  const zeiten = (z) => ausstehendeFahrten(new Date(z)).map((t) => t.toISOString().slice(11, 16)).join(' ')
  pruefe('Tagesgrenze bleibt 12', TAGES_GRENZE === 12)
  pruefe('Winter, 13:38 UTC: 14 bis 22 Uhr UTC stehen aus (Mitternacht = 23:00 UTC)', zeiten('2026-12-28T13:38:24Z') === '14:00 16:00 18:00 20:00 22:00', zeiten('2026-12-28T13:38:24Z'))
  pruefe('Sommer: Der Tag endet 22:00 UTC, die Fahrt um 22:00 gehört zum nächsten', zeiten('2026-07-01T19:00:00Z') === '20:00' && ausstehendeFahrten(new Date('2026-07-01T22:00:00Z')).length === 12, zeiten('2026-07-01T19:00:00Z'))
  pruefe('Umstelltage: 25 Stunden 13 Fahrten, 23 Stunden 11', ausstehendeFahrten(new Date('2026-10-24T22:00:00Z')).length === 13 && ausstehendeFahrten(new Date('2026-03-28T23:00:00Z')).length === 11, [ausstehendeFahrten(new Date('2026-10-24T22:00:00Z')).length, ausstehendeFahrten(new Date('2026-03-28T23:00:00Z')).length])
  pruefe('10 min Nachlauf: 14:09:59 zählt die 14-Uhr-Fahrt noch, 14:10:00 nicht mehr', zeiten('2026-12-28T14:09:59Z').startsWith('14:00') && zeiten('2026-12-28T14:10:00Z').startsWith('16:00'))
  const meldung = handstartSperre(7, uhr('13:38:24'))
  pruefe('28.12., 13:38, 7 Fahrten: abgewiesen, Meldung nennt Zahlen und nächste Fahrt', meldung === 'Von Hand gestartete Fahrt abgewiesen: 7 von 12 Fahrten heute, 5 geplante stehen noch aus, diese nähme einer den Platz; nächste geplante Fahrt 15:00 Uhr (Berlin)', meldung)
  pruefe('eine weniger gefahren: Platz da', handstartSperre(6, uhr('13:38:24')) === null)
  pruefe('nach der letzten geplanten zählt nur die Tagesgrenze', handstartSperre(11, uhr('22:30:00')) === null)
  pruefe('22:05 UTC, 11 Fahrten: die 22-Uhr-Fahrt startet gerade', /die letzte geplante Fahrt des Tages startet gerade$/.test(handstartSperre(11, uhr('22:05:00')) ?? ''))
  const hand = startMitZaehler(welt(), 7, { takt: false, jetzt: '2026-12-01T13:38:00Z' })
  pruefe('start ohne --takt: abgewiesen als Warnung, Exit 0, nichts gepusht', hand.exit === 0 && hand.schreib.length === 0 && /^::warning::Von Hand gestartete Fahrt abgewiesen: 7 von 12/.test(hand.zeilen.at(-1)), hand)
  const wecker = startMitZaehler(welt(), 7, { jetzt: '2026-12-01T13:38:00Z' })
  pruefe('gleicher Stand mit --takt: Fahrt startet', wecker.schreib.some((s) => s.startsWith('pr create')), wecker)
  const aufruf = (args) => startMitZaehler(welt(), 7, { jetzt: '2026-12-01T13:38:00Z', args }).schreib.some((s) => s.startsWith('pr create'))
  pruefe('über den Aufruf: start --takt fährt, start allein gilt als von Hand', aufruf(['start', '--takt']) && !aufruf(['start']))
  // Der 28.12.2026 mit der Regel nachgespielt: Handstarts nie an der Grenze vorbei, jede geplante Fahrt kommt durch
  let heute = 0
  const abgewiesen = []
  for (const z of ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '13:38', '14:00', '15:34', '16:00', '16:32', '17:17', '18:00', '18:18', '20:00', '22:00']) {
    if (z.endsWith(':00') ? heute < TAGES_GRENZE : handstartSperre(heute, uhr(`${z}:00`)) === null) heute += 1
    else abgewiesen.push(z)
  }
  pruefe('28.12. nachgespielt: 12 Fahrten, abgewiesen nur die fünf von Hand', heute === 12 && abgewiesen.join() === '13:38,15:34,16:32,17:17,18:18', { heute, abgewiesen })
}
console.log('Fracht nur Erweiterung: zählt nicht und wartet nicht auf die Grenze')
{
  const w = welt()
  w.git(['checkout', '-q', '-B', 'zug', 'origin/main'])
  w.schreibe('extension/amazon.js', 'e\n', 'fix(erweiterung): x (#102)')
  w.git(['push', '-q', '--force', 'origin', 'zug'])
  const r = startMitZaehler(w, 12, { takt: false })
  pruefe('12 Fahrten, Fracht nur Erweiterung, von Hand: Fahrt startet', r.schreib.some((s) => s.startsWith('pr create')) && r.zeilen.includes('Fracht nur Erweiterung: zählt nicht in die Tagesgrenze'), r)
  w.git(['checkout', '-q', 'zug'])
  w.schreibe('pipeline/build.ts', 'p\n', 'fix(bau): y (#103)')
  w.git(['push', '-q', 'origin', 'zug'])
  const g = startMitZaehler(w, 12)
  pruefe('daneben eine Datei aus pipeline/: Tagesgrenze gilt', g.schreib.length === 0 && /Tagesgrenze erreicht/.test(g.zeilen.at(-1)), g)
}
{
  const aufrufe = []
  const gh = (a) => {
    aufrufe.push(a)
    return JSON.stringify([{ number: 900041, mergeCommit: { oid: 'e1' } }, { number: 900042, mergeCommit: { oid: 'w1' } }, { number: 900043, mergeCommit: null }])
  }
  const git = (a) => (a.at(-1) === 'e1' && a.at(-2) === 'e1^' ? 'extension/amazon.js\0' : 'web/src/x.ts\0')
  const z = erweiterungsZeile({ gh, git }, new Date('2026-12-01T23:30:00Z'), 'ausnahme', 3)
  pruefe('Erweiterungs-Merges auf main: nach Dateien geprüft, getrennt von den Fahrten', z === 'Nicht gezählt heute: Fahrten nur mit Erweiterung: 3; Erweiterungs-PRs direkt auf main: 1 (#900041)', z)
  pruefe('Abfrage ohne Daten-Bot, Fahrt und Label ausnahme, seit Berliner Mitternacht', aufrufe[0][aufrufe[0].indexOf('--search') + 1] === 'merged:>=2026-12-02T00:00:00+01:00 -author:app/anime-kalender-daten -head:zug-fahrt -label:ausnahme', aufrufe[0])
  const kaputt = erweiterungsZeile({ gh: () => { throw new Error('HTTP 502\nmehr') }, git }, new Date('2026-12-01T10:00:00Z'), 'ausnahme', 0)
  pruefe('Lesefehler: Zeile nennt ihn, kein Abbruch', kaputt === 'Nicht gezählt heute: Fahrten nur mit Erweiterung: 0; Erweiterungs-PRs direkt auf main: nicht lesbar: HTTP 502', kaputt)
}
{
  // Ein Squash-Merge auf main (Kennung GitHub) erhöht die Zahl nicht, eine echte Fahrt schon
  const w = welt()
  w.aufMain('extension/amazon.js', 'e\n', 'fix(erweiterung): x (#104)', 'Mensch')
  pruefe('Erweiterungs-Merge direkt auf main: 0 Fahrten', JSON.stringify(fahrtenHeute(w.git, new Date())) === JSON.stringify({ gezaehlt: 0, nurErweiterung: 0 })) // uhr-echt: git stempelt Commits mit der echten Uhr
  const f = bereiteFahrt(w.git)
  w.git(['push', '-q', 'origin', `${f.kopf}:refs/heads/main`])
  w.git(['fetch', '-q', 'origin', 'main'])
  const n = fahrtenHeute(w.git, new Date()) // uhr-echt: siehe oben
  pruefe('danach die Fahrt mit web/: gezählt, obwohl main dazwischen die Erweiterung änderte', n.gezaehlt === 1 && n.nurErweiterung === 0, n)
}
console.log('Ausnahmen am Zug vorbei: Zählung je Berliner Tag')
{
  const aufrufe = []
  const gh = (a) => {
    aufrufe.push(a)
    return JSON.stringify([{ number: 900031 }, { number: 900032 }])
  }
  const z = ausnahmenZeile(gh, new Date('2026-12-01T23:30:00Z'), 'ausnahme')
  pruefe('zwei Ausnahmen → Zahl und Nummern', z === 'Ausnahmen heute (Berliner Tag): 2 (#900031, #900032)', z)
  pruefe('Abfrage: gemergt auf main mit Label, seit Berliner Mitternacht (Winter: 02.12. ab 01.12. 23:00 UTC)', JSON.stringify(aufrufe[0]) === JSON.stringify(['pr', 'list', '--base', 'main', '--state', 'merged', '--label', 'ausnahme', '--search', 'merged:>=2026-12-02T00:00:00+01:00', '--limit', '100', '--json', 'number']), aufrufe[0])
  pruefe('keine Ausnahme → 0 ohne Klammer', ausnahmenZeile(() => '[]', new Date('2026-12-01T10:00:00Z'), 'ausnahme') === 'Ausnahmen heute (Berliner Tag): 0')
  const fehlerZeile = ausnahmenZeile(() => {
    throw Object.assign(new Error('x'), { stderr: 'HTTP 502: Bad Gateway\nmehr' })
  }, new Date('2026-12-01T10:00:00Z'), 'ausnahme')
  pruefe('Lesefehler → Zeile mit erster Fehlerzeile, kein Abbruch', fehlerZeile === 'Ausnahmen heute (Berliner Tag): nicht lesbar: HTTP 502: Bad Gateway', fehlerZeile)
  pruefe('kaputte Antwort → nicht lesbar', ausnahmenZeile(() => 'kein json', new Date('2026-12-01T10:00:00Z'), 'ausnahme').startsWith('Ausnahmen heute (Berliner Tag): nicht lesbar: '))
}
{
  const w = welt()
  w.git(['fetch', '-q', 'origin', 'zug'])
  w.git(['push', '-q', 'origin', 'origin/zug:refs/heads/main'])
  w.git(['checkout', '-q', 'zug'])
  w.schreibe('web/src/y.ts', 'y\n', 'feat(c): Unter-PR (#103)')
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  const eltern = w.gitOrigin(['rev-list', '--parents', '-n', '1', kopf]).trim().split(' ').slice(1)
  pruefe('main steckt schon im Zug → trotzdem Merge-Commit als Marke: Betreff, Eltern Zug und main, Baum des Zugs', w.gitOrigin(['log', '-1', '--format=%s', kopf]).trim() === "Merge branch 'main' into zug" && eltern[0] === w.ref('refs/heads/zug') && eltern[1] === w.ref('refs/heads/main') && w.ref(`${kopf}^{tree}`) === w.ref('refs/heads/zug^{tree}'), eltern)
}

console.log('Bot-Stand nachholen (main lief während der Kette weiter)')
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('public/data/a.json', '1\n', 'chore(data): Bestand')
  w.aufMain('data/b.json', '1\n', 'chore(data): Sammler', 'github-actions[bot]')
  const pushes = []
  const r = holeBotStand(mitPushes(w, pushes), kopf)
  const neu = w.ref('refs/heads/main')
  const eltern = w.gitOrigin(['rev-list', '--parents', '-n', '1', neu]).trim().split(' ').slice(1)
  pruefe('nur Bots auf Bot-Pfaden → geholt, main = Merge mit erstem Elternteil geprüfter Kopf', r.art === 'geholt' && r.kopf === neu && eltern[0] === kopf && eltern.length === 2, { r, eltern })
  pruefe('Merge-Betreff fest', w.gitOrigin(['log', '-1', '--format=%s', neu]).trim() === 'Merge: geprüfter Zug-Kopf plus Bot-Stand von main')
  pruefe('genau ein Push nach main, ohne --force', JSON.stringify(pushes) === JSON.stringify([`push origin ${neu}:refs/heads/main`]), pushes)
}
for (const [name, datei, autor] of [['Mensch auf Bot-Pfad', 'public/data/a.json', 'Daniel'], ['Bot auf tools/', 'tools/umfang-grenzen.json', BOT], ['Bot auf data/curated/', 'data/curated/a.yaml', BOT]]) {
  const { w, kopf } = weltMitFahrt()
  w.aufMain(datei, '1\n', 'fremd', autor)
  const vorher = w.ref('refs/heads/main')
  const pushes = []
  const r = holeBotStand(mitPushes(w, pushes), kopf)
  pruefe(`${name} → nein mit Grund, kein Push, main unverändert`, r.art === 'nein' && /fremde Commits auf main/.test(r.grund) && pushes.length === 0 && w.ref('refs/heads/main') === vorher, r)
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('public/data/a.json', '1\n', 'Bot')
  w.aufMain('public/data/b.json', '1\n', 'Mensch zwischen zwei Bots', 'Daniel')
  w.aufMain('public/data/c.json', '1\n', 'Bot')
  const r = holeBotStand(w.git, kopf)
  pruefe('fremder Commit mitten in der Reihe (nicht nur der neueste) → nein', r.art === 'nein' && /Autor Daniel/.test(r.grund), r)
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('web/src/x.ts', 'bot\n', 'Bot ändert dieselbe Datei', BOT)
  const vorher = w.ref('refs/heads/main')
  const r = holeBotStand(w.git, kopf)
  pruefe('Bot-Commit außerhalb der Bot-Pfade wird nie gemergt (Pfad vor Konflikt)', r.art === 'nein' && /Pfad web\/src\/x\.ts/.test(r.grund) && w.ref('refs/heads/main') === vorher, r)
}
{
  const { w } = weltMitFahrt()
  w.git(['checkout', '-q', 'zug'])
  w.schreibe('public/data/k.json', 'zug\n', 'feat: Zug schreibt Datendatei (#104)')
  w.git(['push', '-q', 'origin', 'zug'])
  w.aufMain('public/data/k.json', 'bot\n', 'Bot schreibt dieselbe Datei')
  const kopf2 = w.ref('refs/heads/zug')
  const vorher = w.ref('refs/heads/main')
  const r = holeBotStand(w.git, kopf2)
  pruefe('Konflikt mit dem Bot-Stand → nein, Merge abgebrochen, main unverändert', r.art === 'nein' && /Konflikt mit dem Bot-Stand in: public\/data\/k\.json/.test(r.grund) && w.ref('refs/heads/main') === vorher && w.git(['status', '--porcelain']).trim() === '', r)
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('public/data/a.json', '1\n', 'Bot 1')
  // Rennen: zwischen Merge und Push kommt aus einem zweiten Klon ein weiterer Bot-Commit; der erste Push wird abgelehnt, der zweite Versuch holt beide.
  let rennen = true
  const pushes = []
  const git = mitPushes(w, pushes, () => {
    if (!rennen) return
    rennen = false
    gitIn(w.ordner)(['clone', '-q', 'origin.git', 'neben'])
    const neben = path.join(w.ordner, 'neben')
    mkdirSync(path.join(neben, 'public', 'data'), { recursive: true })
    writeFileSync(path.join(neben, 'public', 'data', 'z.json'), '1\n')
    const n = gitIn(neben)
    n(['add', 'public/data/z.json'])
    n(['-c', 'user.name=x', '-c', 'user.email=x@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-q', `--author=${BOT} <a@example.invalid>`, '-m', 'Bot 2'])
    n(['push', '-q', 'origin', 'main'])
  })
  const r = holeBotStand(git, kopf)
  const neu = w.ref('refs/heads/main')
  pruefe('Push abgelehnt (main lief weiter) → zweiter Versuch holt beide Bot-Commits', r.art === 'geholt' && pushes.length === 2 && w.gitOrigin(['log', '--format=%s', neu]).includes('Bot 2') && w.gitOrigin(['rev-parse', `${neu}^1`]).trim() === kopf, { r, pushes })
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('public/data/a.json', '1\n', 'Bot 1')
  const vorher = w.ref('refs/heads/main')
  const pushes = []
  const git = (a) => {
    if (a[0] === 'push') {
      pushes.push(a.join(' '))
      throw Object.assign(new Error('Command failed'), { stderr: '! [rejected] main (fetch first)\n' })
    }
    return w.git(a)
  }
  const r = holeBotStand(git, kopf)
  pruefe('Push zweimal abgelehnt → nein mit stderr-Grund, main unverändert, genau zwei Versuche', r.art === 'nein' && /zweimal/.test(r.grund) && /\[rejected\]/.test(r.grund) && pushes.length === 2 && w.ref('refs/heads/main') === vorher, { r, pushes })
}

console.log('Nachzug: main in den Zug')
{
  const { w, kopf } = weltMitFahrt()
  w.gitOrigin(['update-ref', 'refs/heads/main', kopf])
  const r = nachzug(w.git)
  pruefe('Zug ohne Neues → Fast-Forward, zug = main', !r.alarm && w.ref('refs/heads/zug') === kopf && /gleich main/.test(r.zeile), r)
}
{
  const { w, kopf } = weltMitFahrt()
  w.gitOrigin(['update-ref', 'refs/heads/main', kopf])
  w.git(['fetch', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', '-B', 'zug', 'origin/zug'])
  w.schreibe('web/src/z.ts', 'z\n', 'feat(d): eingestiegen nach dem Start (#105)')
  w.git(['push', '-q', 'origin', 'zug'])
  const zugVorher = w.ref('refs/heads/zug')
  const r = nachzug(w.git)
  const zug = w.ref('refs/heads/zug')
  pruefe('Unter-PR nach dem Start → Merge „Nachzug“, erster Elternteil alter Zug, main enthalten, Unter-PR bleibt', !r.alarm && w.ref(`${zug}^1`) === zugVorher && w.ref(`${zug}^2`) === kopf && w.gitOrigin(['log', '-1', '--format=%s', zug]).trim() === 'Nachzug: main in den Zug' && /hineingemergt/.test(r.zeile), r)
}
{
  const { w, kopf } = weltMitFahrt()
  w.gitOrigin(['update-ref', 'refs/heads/main', kopf])
  const vorher = w.ref('refs/heads/zug')
  const git = (a) => {
    if (a[0] === 'push') throw Object.assign(new Error('x'), { stderr: 'remote: protected branch\n' })
    return w.git(a)
  }
  const r = nachzug(git)
  pruefe('Push auf zug zweimal abgelehnt → ALARM-Zeile, zug unverändert', r.alarm && /^ALARM Nachzug: Push auf zug zweimal abgelehnt \(remote: protected branch\)/.test(r.zeile) && w.ref('refs/heads/zug') === vorher, r)
}
{
  const w = welt()
  w.aufMain('web/src/x.ts', 'main\n', 'Ausnahme auf main ändert dieselbe Datei', 'Daniel')
  const r = nachzug(w.git)
  pruefe('Konflikt beim Nachzug → ALARM-Zeile, Merge abgebrochen', r.alarm && /^ALARM Nachzug: Konflikt/.test(r.zeile) && w.git(['status', '--porcelain']).trim() === '', r)
}

const schalterAn = (w) => w.aufMain('tools/zug-aktiv.json', '{ "aktiv": true }\n', 'Schalter an', 'Daniel')
console.log('Erzeugte Dateien im Konflikt: main gewinnt (Zug-Halt 23.12., datenbank-kopf.json)')
const KOPF = 'public/data/datenbank-kopf.json'
const FEED = 'public/data/feeds/all.ics'
/** Beide Seiten ändern `dateien` verschieden: Basis auf main und zug, dann zug ('zug'); main ('main') erst mit `aufMain` (jetzt = sofort). */
function weltKonflikt(dateien, { jetzt = true } = {}) {
  const w = welt()
  for (const d of dateien) w.aufMain(d, 'basis\n', `Basis ${d}`)
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '-q', '--no-edit', 'main'])
  for (const d of dateien) w.schreibe(d, 'zug\n', `feat: ${d} (#101)`)
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  const aendereMain = () => dateien.forEach((d) => w.aufMain(d, 'main\n', `chore(data): ${d}`))
  if (jetzt) aendereMain()
  return { ...w, aendereMain, inhalt: (ref, d) => w.gitOrigin(['show', `${ref}:${d}`]) }
}
const sauber = (w) => w.git(['status', '--porcelain']).trim() === '' && !existsSync(path.resolve(w.klon, '.git/MERGE_HEAD'))
{
  const w = weltKonflikt([KOPF, FEED])
  const r = nachzug(w.git)
  pruefe('Nachzug: Konflikt nur in Kopfdatei und Feed → kein Alarm, beide mit Stand main auf zug', !r.alarm && w.inhalt('zug', KOPF) === 'main\n' && w.inhalt('zug', FEED) === 'main\n', r)
  pruefe('Nachzug: Zeile nennt Kopf und gelöste Dateien, kein Alarm', r.alarm === false && r.zeile === `Nachzug: zug steht auf ${w.ref('refs/heads/zug').slice(0, 9)} (main hineingemergt); Konflikt gelöst, vom Stand main übernommen: ${KOPF}, ${FEED}`, r)
  pruefe('Nachzug: Merge-Betreff bleibt, zwei Eltern', w.gitOrigin(['log', '-1', '--format=%s', 'zug']).trim() === 'Nachzug: main in den Zug' && w.gitOrigin(['rev-list', '--parents', '-n', '1', 'zug']).trim().split(' ').length === 3)
}
for (const [name, fremd] of [['Code-Datei', 'web/src/q.ts'], ['Tonspur-Datei (schreibt fetch-voices, nicht der Bau)', 'public/data/voices/1.json'], ['Sperrliste', 'public/data/blocker.json']]) {
  const w = weltKonflikt([KOPF, fremd])
  const zugVorher = w.ref('refs/heads/zug')
  const r = nachzug(w.git)
  pruefe(`Nachzug: ${name} neben Kopfdatei → ALARM, nur ${fremd} genannt, zug unverändert, Merge abgebrochen`, r.alarm && r.zeile.includes(`(${fremd}), der Zug hält an`) && w.ref('refs/heads/zug') === zugVorher && sauber(w), r)
}
{
  const w = weltKonflikt([KOPF, FEED])
  const f = bereiteFahrt(w.git)
  pruefe('Fahrt: Konflikt nur in erzeugten Dateien → bereit, beide Stand main, genannt', f.art === 'bereit' && f.botDateien.join() === `${KOPF},${FEED}` && w.git(['show', `HEAD:${KOPF}`]) === 'main\n', f)
}
{
  const w = weltKonflikt([KOPF, FEED], { jetzt: false })
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  w.aendereMain()
  const r = holeBotStand(w.git, kopf)
  pruefe('Bot-Stand: main änderte die Kopfdatei während der Kette → geholt, Stand main, Dateien genannt', r.art === 'geholt' && w.inhalt('main', KOPF) === 'main\n' && w.inhalt('main', FEED) === 'main\n' && r.botDateien.join() === `${KOPF},${FEED}`, r)
  pruefe('Bot-Stand: Merge-Betreff und erster Elternteil wie ohne Konflikt', w.gitOrigin(['log', '-1', '--format=%s', 'main']).trim() === 'Merge: geprüfter Zug-Kopf plus Bot-Stand von main' && w.gitOrigin(['rev-parse', 'main^1']).trim() === kopf)
}
{
  const TONSPUR = 'public/data/voices/1.json'
  const w = weltKonflikt([KOPF, TONSPUR], { jetzt: false })
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  w.aendereMain()
  const vorher = w.ref('refs/heads/main')
  const r = holeBotStand(w.git, kopf)
  pruefe('Bot-Stand: nicht erzeugte Datei im Konflikt → nein, nur sie genannt, main unverändert, Merge abgebrochen', r.art === 'nein' && r.grund === `Konflikt mit dem Bot-Stand in: ${TONSPUR}` && w.ref('refs/heads/main') === vorher && sauber(w), r)
}
{
  const w = weltKonflikt([KOPF, FEED], { jetzt: false })
  schalterAn(w)
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  w.aendereMain()
  const zeilen = []
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh: ghAttrappe({ kopf }).gh, git: w.git, melde: (z) => zeilen.push(z) })
  const soll = `main steht auf ${w.ref('refs/heads/main').slice(0, 9)} (geprüfter Zug-Kopf plus Bot-Stand), Bau und Deploy werden gestartet; Konflikt gelöst, vom Stand main übernommen: ${KOPF}, ${FEED}`
  pruefe('urteil: die Log-Zeile der Fahrt nennt Kopf und gelöste Dateien', exit === 0 && zeilen.some((z) => z.includes('Schritt geschoben') && z.includes(soll)), zeilen)
}
console.log('Wiedervorlage-Listen: kollidiert eine, kommen alle acht von main (Zug-Halt 24.12.)')
const ACHT = [
  'extension/offene-netflix.js', 'extension/offene-amazon.js', 'extension/offene-amazon-stand.js', 'extension/offene-amazon-suche.js', 'extension/offene-disney.js',
  'public/data/pruefliste-stand.json', 'public/data/pruefstand.json', 'public/data/prime-suche.json',
]
pruefe('die acht Listen', LISTEN_DATEIEN.join() === ACHT.join(), LISTEN_DATEIEN)
/** Zug ändert `zug`, main ändert `main`; alle Dateien aus `basis` stehen vorher auf beiden. */
function weltListen({ basis, zug, main }) {
  const w = welt()
  for (const d of basis) w.aufMain(d, 'basis\n', `Basis ${d}`)
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '-q', '--no-edit', 'main'])
  for (const d of zug) w.schreibe(d, 'zug\n', `feat: ${d} (#101)`)
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  for (const d of main) w.aufMain(d, 'main\n', `chore(data): ${d}`)
  return { ...w, inhalt: (d) => w.gitOrigin(['show', `zug:${d}`]) }
}
for (const kollision of ACHT) {
  const nurZug = ACHT.find((d) => d !== kollision)
  const w = weltListen({ basis: ACHT, zug: [kollision, nurZug], main: [kollision] })
  const r = nachzug(w.git)
  pruefe(`Konflikt in ${kollision} → kein Halt, auch ${nurZug} (nur im Zug geändert) steht auf main-Stand`, !r.alarm && w.inhalt(kollision) === 'main\n' && w.inhalt(nurZug) === 'basis\n', r)
}
{
  // Nur ein Teil der acht liegt auf main: die fehlenden stören nicht, eine neue Liste des Zugs bleibt.
  const [netflix, , , , disney] = ACHT
  const w = weltListen({ basis: [netflix], zug: [netflix, disney], main: [netflix] })
  const r = nachzug(w.git)
  pruefe('Listen fehlen auf main → kein Fehler, neue Liste des Zugs bleibt, genannt wird nur das Geholte', !r.alarm && w.inhalt(netflix) === 'main\n' && w.inhalt(disney) === 'zug\n' && r.zeile.endsWith(`vom Stand main übernommen: ${netflix}`), r)
}
{
  // Ohne Konflikt in einer Liste bleibt die Listenänderung des Zugs stehen.
  const w = weltListen({ basis: [...ACHT, KOPF], zug: [ACHT[0], KOPF], main: [KOPF] })
  const r = nachzug(w.git)
  pruefe('Konflikt nur außerhalb der Listen → Liste des Zugs bleibt', !r.alarm && w.inhalt(ACHT[0]) === 'zug\n' && w.inhalt(KOPF) === 'main\n', r)
}

{
  const ja = [...BAU_DATEIEN.filter((d) => d.endsWith('.json')), 'public/data/feeds/all.ics', 'public/data/folgen/1.json', 'public/data/disc/2.json', 'public/data/synopses/3.json', 'public/data/sprecher/4.json', ...LISTEN_DATEIEN, ...ZUG_BOT_DATEIEN]
  const nein = ['public/data/voices/1.json', 'public/data/voices/2.json', 'public/data/blocker.json', 'extension/amazon.js', 'extension/offene-netflix.js.bak', 'data/curated/a.yaml', 'web/src/x.ts', 'public/data/titles.json.bak', 'public/data/feedsx/a.ics', 'public/data/sprecher.jsonx', 'x/public/data/meta.json', 'public/data/meta.json/x']
  pruefe('erzeugte Dateien: main gewinnt', ja.filter((d) => !mainGewinnt(d)).length === 0, ja.filter((d) => !mainGewinnt(d)))
  pruefe('andere Schreiber, Handpflege, ähnliche Namen: main gewinnt nicht', nein.filter(mainGewinnt).length === 0, nein.filter(mainGewinnt))
  const namen = Array.from({ length: 22 }, (_, i) => `d${i + 1}`)
  pruefe('Log-Liste: bis 20 vollständig', nenne(namen.slice(0, 20)) === namen.slice(0, 20).join(', '))
  pruefe('Log-Liste: ab 21 gekürzt mit Rest', nenne(namen) === `${namen.slice(0, 20).join(', ')} und 2 weitere`, nenne(namen))
}

{
  // Mehr Dateien als ein Block (500): alle kommen an, die Zahl der git-Aufrufe wächst nicht je Datei.
  const viele = Array.from({ length: 502 }, (_, i) => `public/data/folgen/${900000 + i}.json`)
  const w = welt()
  const stand = (text) => {
    mkdirSync(path.join(w.klon, 'public/data/folgen'), { recursive: true })
    for (const d of viele) writeFileSync(path.join(w.klon, d), `${text}\n`)
    w.git(['add', 'public/data/folgen'])
    w.git(['commit', '-q', `--author=${BOT} <a@example.invalid>`, '-m', text])
  }
  stand('basis')
  w.git(['push', '-q', 'origin', 'main'])
  w.git(['checkout', '-q', 'zug'])
  w.git(['merge', '-q', '--no-edit', 'main'])
  stand('zug')
  w.git(['push', '-q', 'origin', 'zug'])
  w.git(['checkout', '-q', 'main'])
  stand('main')
  w.git(['push', '-q', 'origin', 'main'])
  const aufrufe = []
  const r = nachzug((a) => (aufrufe.push(a), w.git(a)))
  const pfade = (a) => a.filter((x) => x.startsWith('public/data/')).length
  const gleich = w.gitOrigin(['diff', '--name-only', 'main', 'zug', '--', 'public/data/folgen']).trim()
  pruefe('502 Konfliktdateien → alle Stand main', !r.alarm && gleich === '' && r.zeile.endsWith('und 482 weitere'), { zeile: r.zeile.slice(0, 120), gleich: gleich.slice(0, 120) })
  pruefe('502 Konfliktdateien → unter 20 git-Aufrufen (blockweise)', aufrufe.length < 20, aufrufe.length)
  pruefe('502 Konfliktdateien → höchstens 500 Pfade je git-Aufruf, der Rest im zweiten Block', Math.max(...aufrufe.map(pfade)) === 500 && aufrufe.some((a) => pfade(a) === 2), aufrufe.map(pfade))
  pruefe('alle Dateien gibt es auf main → nichts gelöscht', !aufrufe.some((a) => a[0] === 'rm'), aufrufe.map((a) => a[0]))
}

{
  // Ohne Konflikt keine Lös-Zeile; mit genau einer Datei steht genau sie da.
  const w = weltKonflikt([KOPF])
  const eins = nachzug(w.git)
  pruefe('Nachzug: eine gelöste Datei steht in der Zeile', eins.zeile.endsWith(`; Konflikt gelöst, vom Stand main übernommen: ${KOPF}`), eins)
  const w2 = welt()
  w2.aufMain('public/data/a.json', '1\n', 'Bot')
  const ohne = nachzug(w2.git)
  pruefe('Nachzug ohne Konflikt: Zeile endet beim Merge', ohne.zeile === `Nachzug: zug steht auf ${w2.ref('refs/heads/zug').slice(0, 9)} (main hineingemergt)`, ohne)
}
{
  // Merge scheitert ohne erkennbare Konfliktdatei: die Meldung trägt den git-Grund.
  const w = welt()
  w.aufMain('public/data/a.json', '1\n', 'Bot')
  const git = (a) => {
    if (a[0] === 'merge' && a.includes('--no-edit')) throw Object.assign(new Error('x'), { stderr: 'fatal: refusing to merge unrelated histories\nmehr' })
    if (a[0] === 'merge' && a[1] === '--abort') return ''
    return w.git(a)
  }
  const r = nachzug(git)
  pruefe('Nachzug: Merge ohne Konfliktdatei → ALARM mit erster Fehlerzeile', r.alarm && r.zeile === 'ALARM Nachzug: Konflikt beim Holen von main in den Zug (fatal: refusing to merge unrelated histories), der Zug hält an', r)
}

console.log('urteil --auto: der Schalter auf main entscheidet die Abfahrt')
{
  const w = welt()
  schalterAn(w)
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  const { gh, schreib } = ghAttrappe({ kopf })
  const zeilen = []
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git: w.git, melde: (z) => zeilen.push(z) })
  pruefe('Schalter an, grün → main = Fahrt-Kopf, Bau und Deploy, Nachzug zug = main, Exit 0', exit === 0 && w.ref('refs/heads/main') === kopf && w.ref('refs/heads/zug') === kopf && schreib.includes('workflow run bestand-bauen.yml --ref') && schreib.includes('workflow run deploy.yml --ref') && zeilen.some((z) => /^Nachzug: zug steht auf/.test(z)), { zeilen, schreib })
}
{
  const w = welt()
  schalterAn(w)
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  w.aufMain('public/data/a.json', '1\n', 'Bot während der Kette')
  const { gh, schreib } = ghAttrappe({ kopf })
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git: w.git, melde: () => {} })
  const neu = w.ref('refs/heads/main')
  pruefe('Schalter an, grün, Bot lief weiter → Bot-Merge auf main, Kommentar „geschoben“, Bau und Deploy', exit === 0 && w.ref(`${neu}^1`) === kopf && schreib.some((s) => s.startsWith('pr comment 7')) && schreib.includes('workflow run deploy.yml --ref'), schreib)
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('tools/zug-aktiv.json', '{ "aktiv": false }\n', 'Schalter aus', 'Daniel')
  const vorher = w.ref('refs/heads/main')
  const { gh, schreib } = ghAttrappe({ kopf })
  const zeilen = []
  main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git: w.git, melde: (z) => zeilen.push(z) })
  pruefe('Schalter aus, grün → nur Dry-Run: main unverändert, kein Bau, Kommentar steht', w.ref('refs/heads/main') === vorher && !schreib.some((s) => s.startsWith('workflow run')) && schreib.some((s) => s.startsWith('pr comment 7')) && zeilen[0] === 'Schalter tools/zug-aktiv.json auf main: aus, bei Grün nur Dry-Run', { zeilen, schreib })
}
{
  const { w, kopf } = weltMitFahrt()
  w.aufMain('public/data/a.json', '1\n', 'Bot während der Kette')
  const vorher = w.ref('refs/heads/main')
  const { gh, schreib } = ghAttrappe({ kopf })
  main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git: w.git, melde: () => {} })
  pruefe('Schalter aus (Datei fehlt), grün, Bot lief weiter → kein Bot-Merge, main unverändert, kein Bau', w.ref('refs/heads/main') === vorher && !schreib.some((s) => s.startsWith('workflow run')), schreib)
}
{
  const w = welt()
  schalterAn(w)
  start({ gh: ghAttrappe().gh, git: w.git, melde: () => {}, trocken: false, jetzt: new Date('2026-12-01T10:00:00Z') })
  const kopf = w.ref('refs/heads/zug-fahrt')
  const { gh, schreib } = ghAttrappe({ kopf })
  const zeilen = []
  const git = (a) => {
    if (a[0] === 'push' && a.at(-1).endsWith(':refs/heads/zug')) throw Object.assign(new Error('x'), { stderr: 'remote: zug geschützt\n' })
    return w.git(a)
  }
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git, melde: (z) => zeilen.push(z) })
  pruefe('Schalter an, grün, Nachzug abgelehnt → main geschoben, Bau und Deploy gestartet, ALARM-Zeile, Exit 1', exit === 1 && w.ref('refs/heads/main') === kopf && schreib.includes('workflow run deploy.yml --ref') && zeilen.some((z) => /^ALARM Nachzug: Push auf zug zweimal abgelehnt \(remote: zug geschützt\)/.test(z)), { exit, zeilen })
}
{
  const { w, kopf } = weltMitFahrt()
  const { gh, schreib } = ghAttrappe({ kopf, conclusion: 'failure' })
  main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--auto'], { gh, git: w.git, melde: () => {} })
  pruefe('Schalter aus, rot → Probe main allein startet trotzdem (das Urteil wird nicht trocken)', schreib.some((s) => s === 'pr create --base main') && w.gitOrigin(['rev-parse', '--verify', '-q', 'refs/heads/zug-probe']).trim() !== '', schreib)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-abfahrt.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-abfahrt.test: alle Fälle grün')
