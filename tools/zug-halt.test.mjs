/**
 * Tests für tools/zug-halt.mjs: Halt-Zeile der Wache (rein und über gh-Attrappe), Halt setzen und Rücknahme aus dem Zug gegen echtes git in Wegwerf-Repos
 * unter os.tmpdir, dazu die Verdrahtung in laeufe-aufraeumen als echter Prozess. Erwartete Werte stehen fest hier. Aufruf: node tools/zug-halt.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { aktualisiereHalt, haltGesetzt, haltStand, haltZeile, liesHalt, loeseHalt, nimmAusDemZug, probeNoetig, ruecknahmeText, setzeHalt, zugHaltZeilen } from './zug-halt.mjs'
import { revertPlan, zugEintraege } from './zug.mjs'
import { gitIn } from './zug-fahrt.mjs'
import { LEERE_BEKANNTE_WARNUNGEN } from './test-umgebung.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-halt-test-'))
let zaehler = 0

console.log('haltZeile und zugHaltZeilen')
const REF = { ref: 'refs/heads/zug-halt', object: { sha: 'c'.repeat(40) } }
const COMMIT = { message: 'Zug-Halt: rote Fahrt abcdef123, Schuldsuche ohne eindeutigen PR (main)\n', committer: { date: '2026-12-01T10:04:59Z' } }
pruefe('kein Ref → kein Halt', haltZeile([], null) === 'Sammelzug: kein Halt')
pruefe('nur ein Zweig mit gleichem Anfang (zug-halt-alt) → kein Halt', haltZeile([{ ref: 'refs/heads/zug-halt-alt', object: { sha: 'd'.repeat(40) } }], null) === 'Sammelzug: kein Halt')
pruefe(
  'Halt → ALARM-Zeile mit Zeit (UTC, Minuten) und Grund ohne Präfix',
  haltZeile([REF], COMMIT) === 'ALARM Sammelzug steht seit 2026-12-01 10:04 UTC: rote Fahrt abcdef123, Schuldsuche ohne eindeutigen PR (main); Halt ohne Zug-Spitze (vor der Selbstheilung gesetzt), löst sich nicht selbst: nach grünem Fix von Hand freigeben (git push origin --delete zug-halt)',
  haltZeile([REF], COMMIT),
)
{
  const mit = { ...COMMIT, message: `${COMMIT.message}\nZug-Spitze: ${'a'.repeat(40)}\n` }
  pruefe(
    'Halt mit Marke Zug-Spitze → ALARM-Zeile sagt: löst sich bei grüner Probe selbst (Prüfer A1 PR 7246)',
    haltZeile([REF], mit) === 'ALARM Sammelzug steht seit 2026-12-01 10:04 UTC: rote Fahrt abcdef123, Schuldsuche ohne eindeutigen PR (main); löst sich bei grüner Probefahrt auf neuer zug-Spitze selbst, von Hand (git push origin --delete zug-halt) nur, wenn sie trotz Fix rot bleibt',
    haltZeile([REF], mit),
  )
}
pruefe('Halt ohne lesbaren Grund bleibt ALARM', /^ALARM Sammelzug steht seit \? UTC: \(Grund nicht lesbar\)/.test(haltZeile([REF], {})), haltZeile([REF], {}))
{
  const aufrufe = []
  const gh = (...a) => {
    aufrufe.push(a.join(' '))
    if (a[1] === 'repos/o/r/git/matching-refs/heads/zug-halt') return JSON.stringify([{ ref: 'refs/heads/zug-halt-alt', object: { sha: 'd'.repeat(40) } }, REF])
    if (a[1] === `repos/o/r/git/commits/${'c'.repeat(40)}`) return JSON.stringify(COMMIT)
    throw new Error(`gh? ${a.join(' ')}`)
  }
  const z = zugHaltZeilen(gh, 'o/r')
  pruefe('gh: Halt-Commit über den genauen Ref gelesen (nicht den ersten Treffer)', z.length === 1 && z[0].startsWith('ALARM Sammelzug steht seit 2026-12-01 10:04 UTC: rote Fahrt'), { z, aufrufe })
  pruefe('gh: genau zwei Abrufe, beide api', aufrufe.length === 2 && aufrufe.every((x) => x.startsWith('api ')), aufrufe)
}
{
  const aufrufe = []
  const z = zugHaltZeilen((...a) => (aufrufe.push(a.join(' ')), '[]'), 'o/r')
  pruefe('gh: kein Halt → ein Abruf, Ruhe-Zeile', z[0] === 'Sammelzug: kein Halt' && aufrufe.length === 1, { z, aufrufe })
}
{
  const z = zugHaltZeilen(() => {
    throw Object.assign(new Error('Command failed'), { stderr: 'HTTP 502: Bad Gateway\nmehr' })
  }, 'o/r')
  pruefe('gh wirft → ALARM?-Zeile mit erster stderr-Zeile (scheitert geschlossen)', z[0] === 'ALARM? Sammelzug-Halt nicht lesbar: HTTP 502: Bad Gateway', z)
  const k = zugHaltZeilen(() => '<html>', 'o/r')
  pruefe('kaputte Antwort → ALARM?-Zeile', k[0].startsWith('ALARM? Sammelzug-Halt nicht lesbar: '), k)
}

/** origin (bare) mit main, Zug mit #101 (web/src/x.ts) und #102 (.github/workflows/x.yml). */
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
  const schreibe = (datei, inhalt, text) => {
    mkdirSync(path.dirname(path.join(klon, datei)), { recursive: true })
    writeFileSync(path.join(klon, datei), inhalt)
    git(['add', datei])
    git(['commit', '-q', '-m', text])
  }
  schreibe('start.txt', 'a\n', 'Anfang')
  git(['push', '-q', 'origin', 'HEAD:refs/heads/main'])
  git(['checkout', '-q', '-b', 'zug'])
  schreibe('web/src/x.ts', 'x\n', 'feat(a): erster Unter-PR (#101)')
  schreibe('.github/workflows/x.yml', 'x\n', 'ci(b): zweiter Unter-PR (#102)')
  git(['push', '-q', 'origin', 'zug'])
  const gitOrigin = gitIn(origin)
  const ref = (r) => gitOrigin(['rev-parse', '--verify', '-q', r]).trim()
  const plan = (nr) => {
    git(['fetch', '-q', 'origin', 'main', 'zug'])
    return revertPlan(zugEintraege(git(['log', '-m', '--first-parent', '--name-only', '--format=%x01%H%x09%P%x09%s', 'origin/main..origin/zug'])), [nr])
  }
  const dateienAufZug = () => gitOrigin(['ls-tree', '-r', '--name-only', 'refs/heads/zug']).split('\n').filter(Boolean)
  return { git, schreibe, gitOrigin, ref, plan, dateienAufZug }
}

console.log('setzeHalt und haltGesetzt (echtes git)')
{
  const w = welt()
  pruefe('ohne Zweig zug-halt → kein Halt', haltGesetzt(w.git) === false)
  const z = setzeHalt(w.git, 'origin/zug', 'rote Fahrt 123456789, Schuldsuche ohne eindeutigen PR (halbieren)')
  pruefe('Halt gesetzt → ALARM-Zeile mit Grund', z === 'ALARM Sammelzug angehalten (Zweig zug-halt): rote Fahrt 123456789, Schuldsuche ohne eindeutigen PR (halbieren)', z)
  pruefe('Zweig zug-halt auf origin, Nachricht mit Präfix und Grund', w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug-halt']).trim() === 'Zug-Halt: rote Fahrt 123456789, Schuldsuche ohne eindeutigen PR (halbieren)')
  pruefe('Halt-Commit trägt Baum und Eltern der Basis (kein neuer Inhalt)', w.ref('refs/heads/zug-halt^') === w.ref('refs/heads/zug') && w.ref('refs/heads/zug-halt^{tree}') === w.ref('refs/heads/zug^{tree}'))
  pruefe('haltGesetzt sieht ihn', haltGesetzt(w.git) === true)
  const vorher = w.ref('refs/heads/zug-halt')
  const z2 = setzeHalt(w.git, 'origin/main', 'zweiter Grund')
  pruefe('zweiter Halt: erster Grund bleibt, Zeile nennt den neuen', w.ref('refs/heads/zug-halt') === vorher && z2 === 'ALARM Sammelzug steht schon (Zweig zug-halt), neuer Grund: zweiter Grund', z2)
}

console.log('Selbstheilung: Zug-Spitze im Halt, Probe-Entscheidung, Halt fortschreiben und lösen')
{
  const S = 'a'.repeat(40)
  const N = 'b'.repeat(40)
  pruefe('haltStand liest Grund, Zug-Spitze und Probe aus der Nachricht', JSON.stringify(haltStand(`Zug-Halt: rot\n\nZug-Spitze: ${S}\nProbe: ${N}\n`)) === JSON.stringify({ grund: 'rot', spitze: S, probe: N }))
  pruefe('haltStand: alter Halt ohne Marken → spitze und probe null', JSON.stringify(haltStand('Zug-Halt: alt\n')) === JSON.stringify({ grund: 'alt', spitze: null, probe: null }))
  pruefe('probeNoetig: neue Spitze → ja', probeNoetig({ spitze: S, probe: null }, N) === true)
  pruefe('probeNoetig: zug unverändert seit dem Halt → nein', probeNoetig({ spitze: S, probe: null }, S) === false)
  pruefe('probeNoetig: Probe auf dieser Spitze schon gestartet → nein', probeNoetig({ spitze: S, probe: N }, N) === false)
  pruefe('probeNoetig: alter Halt ohne Zug-Spitze → nein (von Hand)', probeNoetig({ spitze: null, probe: null }, N) === false)
  pruefe('probeNoetig: zug fehlt → nein', probeNoetig({ spitze: S, probe: null }, null) === false)
  pruefe('probeNoetig: zug fehlt bei laufender Probe → nein (Mutationsprobe 50265016540, Überlebender 5)', probeNoetig({ spitze: S, probe: N }, null) === false)
}
{
  const w = welt()
  const spitze = w.ref('refs/heads/zug')
  setzeHalt(w.git, 'origin/main', 'Nachzug gescheitert')
  pruefe('setzeHalt ohne Spitze → Zug-Spitze = zug auf origin', haltStand(w.gitOrigin(['log', '-1', '--format=%B', 'refs/heads/zug-halt'])).spitze === spitze, w.gitOrigin(['log', '-1', '--format=%B', 'refs/heads/zug-halt']))
  const halt = liesHalt(w.git)
  pruefe('liesHalt: SHA und Marken des Halts', halt.sha === w.ref('refs/heads/zug-halt') && halt.spitze === spitze && halt.probe === null && halt.grund === 'Nachzug gescheitert', halt)
  const zeile = aktualisiereHalt(w.git, halt, { ...halt, probe: 'b'.repeat(40) })
  const neu = liesHalt(w.git)
  pruefe('aktualisiereHalt: Nachfolger des alten Halts (Push ohne --force), Probe vermerkt, Grund und Spitze bleiben', w.ref('refs/heads/zug-halt^') === halt.sha && neu.probe === 'b'.repeat(40) && neu.spitze === spitze && neu.grund === 'Nachzug gescheitert' && zeile === 'ALARM Sammelzug steht weiter (Zweig zug-halt): Nachzug gescheitert', { neu, zeile })
  pruefe('… Baum unverändert (kein neuer Inhalt)', w.ref('refs/heads/zug-halt^{tree}') === w.ref(`${halt.sha}^{tree}`))
  const z = loeseHalt(w.git)
  pruefe('loeseHalt: Zweig weg, Zeile sagt es', !haltGesetzt(w.git) && liesHalt(w.git) === null && z === 'Sammelzug-Halt gelöst (Zweig zug-halt gelöscht)', z)
}
{
  const w = welt()
  setzeHalt(w.git, 'origin/zug', 'rote Fahrt', 'c'.repeat(40))
  pruefe('setzeHalt mit Spitze → diese steht im Halt', liesHalt(w.git).spitze === 'c'.repeat(40))
}

console.log('nimmAusDemZug (echtes git)')
{
  const w = welt()
  const zugVorher = w.ref('refs/heads/zug')
  const r = nimmAusDemZug(w.git, w.plan(102))
  pruefe('#102 zurückgenommen, Kopf = origin/zug', r.art === 'zurueckgenommen' && r.kopf === w.ref('refs/heads/zug'), r)
  pruefe('zug ist Nachfahre des alten Kopfs (kein --force) und trägt genau einen Revert-Commit', w.ref('refs/heads/zug^') === zugVorher && /^Revert "ci\(b\): zweiter Unter-PR \(#102\)"/.test(w.gitOrigin(['log', '-1', '--format=%s', 'refs/heads/zug']).trim()))
  pruefe('Datei von #102 weg, #101 bleibt', !w.dateienAufZug().includes('.github/workflows/x.yml') && w.dateienAufZug().includes('web/src/x.ts'), w.dateienAufZug())
}
{
  const w = welt()
  const r = nimmAusDemZug(w.git, w.plan(101))
  pruefe('älterer PR (#101) mit späterem PR dahinter → zurückgenommen, #102 bleibt', r.art === 'zurueckgenommen' && !w.dateienAufZug().includes('web/src/x.ts') && w.dateienAufZug().includes('.github/workflows/x.yml'), r)
}
{
  const w = welt()
  w.schreibe('.github/workflows/x.yml', 'y\n', 'ci(c): dritter Unter-PR ändert dieselbe Datei (#103)')
  w.git(['push', '-q', 'origin', 'zug'])
  const zugVorher = w.ref('refs/heads/zug')
  const r = nimmAusDemZug(w.git, w.plan(102))
  pruefe('Revert-Konflikt → nein mit Grund, zug unverändert', r.art === 'nein' && /^Revert von #102 \([0-9a-f]{9}\) hat einen Konflikt/.test(r.grund) && w.ref('refs/heads/zug') === zugVorher, r)
  pruefe('kein halber Revert im Klon', w.git(['status', '--porcelain']).trim() === '', w.git(['status', '--porcelain']))
  const plan = w.plan(102)
  const git = (a) => {
    if (a[0] === 'revert' && a[1] === '--abort') throw Object.assign(new Error('x'), { stderr: 'error: no revert in progress\n' })
    return w.git(a)
  }
  const r2 = nimmAusDemZug(git, plan)
  pruefe('Revert-Konflikt und Abbruch scheitert → nein mit beiden Ursachen', r2.art === 'nein' && /^Revert von #102 \([0-9a-f]{9}\) gescheitert: .+; Abbruch ebenfalls: error: no revert in progress$/.test(r2.grund), r2)
  w.git(['revert', '--abort'])
}
{
  const t = ruecknahmeText(900041, 'a'.repeat(40), 'b'.repeat(40))
  pruefe('Kommentar am zurückgenommenen PR nennt PR, Fahrt, neuen Zug-Kopf und den Weg zurück', t === 'Dieser PR (#900041) hat die Sammelfahrt aaaaaaaaa rot gemacht (Schuldsuche: Job und Dateien, Probe „main allein“ grün). Er ist aus dem Zug genommen (zug steht auf bbbbbbbbb). Bitte den Fehler beheben und neu gegen `zug` einreichen.', t)
}
{
  const w = welt()
  const plan = w.plan(102)
  // Während der Rücknahme kommt ein Unter-PR in den Zug: der erste Push wird abgelehnt, der zweite setzt auf den neuen Kopf.
  let einmal = true
  const git = (a) => {
    if (einmal && a[0] === 'push' && a.includes('HEAD:refs/heads/zug')) {
      einmal = false
      const neben = gitIn(path.dirname(w.gitOrigin(['rev-parse', '--absolute-git-dir']).trim()))
      const tmp = path.join(path.dirname(w.gitOrigin(['rev-parse', '--absolute-git-dir']).trim()), 'neben')
      neben(['clone', '-q', '-b', 'zug', w.gitOrigin(['rev-parse', '--absolute-git-dir']).trim(), tmp])
      const n = gitIn(tmp)
      for (const [k, v] of [['user.name', 'x'], ['user.email', 'x@example.invalid'], ['commit.gpgsign', 'false']]) n(['config', k, v])
      writeFileSync(path.join(tmp, 'neu.txt'), 'n\n')
      n(['add', 'neu.txt'])
      n(['commit', '-q', '-m', 'feat(d): kam während der Rücknahme (#104)'])
      n(['push', '-q', 'origin', 'zug'])
    }
    return w.git(a)
  }
  const r = nimmAusDemZug(git, plan)
  const dateien = w.dateienAufZug()
  pruefe('Push abgelehnt → zweiter Versuch auf dem neuen Kopf: #104 bleibt, #102 ist weg', r.art === 'zurueckgenommen' && dateien.includes('neu.txt') && !dateien.includes('.github/workflows/x.yml'), { r, dateien })
}
{
  const w = welt()
  const git = (a) => {
    if (a[0] === 'push' && a.includes('HEAD:refs/heads/zug')) throw Object.assign(new Error('x'), { stderr: '! [rejected] (fetch first)\nmehr' })
    return w.git(a)
  }
  const zugVorher = w.ref('refs/heads/zug')
  const r = nimmAusDemZug(git, w.plan(102))
  pruefe('Push zweimal abgelehnt → nein mit erster stderr-Zeile, zug unverändert', r.art === 'nein' && r.grund === 'Push auf zug abgelehnt: ! [rejected] (fetch first)' && w.ref('refs/heads/zug') === zugVorher, r)
}
{
  const w = welt()
  const r = nimmAusDemZug(w.git, w.plan(999))
  pruefe('PR nicht im Zug → nein, nichts geschrieben', r.art === 'nein' && r.grund === 'PR nicht im Zug: #999', r)
  const zugVorher = w.ref('refs/heads/zug')
  const teil = nimmAusDemZug(w.git, revertPlan(zugEintraege(w.git(['log', '-m', '--first-parent', '--name-only', '--format=%x01%H%x09%P%x09%s', 'origin/main..origin/zug'])), [102, 999]))
  pruefe('ein PR im Zug, einer nicht → nein, auch der vorhandene wird nicht zurückgenommen', teil.art === 'nein' && teil.grund === 'PR nicht im Zug: #999' && w.ref('refs/heads/zug') === zugVorher, teil)
  const plan = w.plan(102)
  w.git(['push', '-q', '--force', 'origin', 'refs/remotes/origin/main:refs/heads/zug'])
  const s = nimmAusDemZug(w.git, plan)
  pruefe('Commit steht nicht mehr im Zug (Zug neu geschnitten) → nein', s.art === 'nein' && /^#102 \([0-9a-f]{9}\) steht nicht mehr im Zug$/.test(s.grund), s)
}

console.log('Verdrahtung: laeufe-aufraeumen als Prozess')
{
  const lauf = (conclusion, createdAt) => ({ databaseId: 1, status: 'completed', conclusion, createdAt, headSha: 'a'.repeat(40), event: 'push' })
  const LAEUFE = [lauf('success', '2999-12-31T01:00:00Z')]
  const stub = (refs) =>
    `data:text/javascript,import cp from "node:child_process";import{syncBuiltinESMExports}from "node:module";cp.execFileSync=(c,a)=>{const s=a.join(" ");if(s.includes("git/matching-refs/heads/zug-halt"))return ${JSON.stringify(JSON.stringify(refs))};if(s.includes("git/commits/"))return ${JSON.stringify(JSON.stringify(COMMIT))};return ${JSON.stringify(JSON.stringify(LAEUFE))}};syncBuiltinESMExports();globalThis.fetch=async()=>new Response("{}",{status:500})`
  const aufraeumen = fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url))
  const g = path.join(mkdtempSync(path.join(os.tmpdir(), 'zug-halt-g-')), 'g.json')
  writeFileSync(g, '{}')
  const fahre = (refs) => spawnSync(process.execPath, ['--import', stub(refs), aufraeumen, '--trocken', '--gesundheit', g, '--schreiblast-speicher', `${g}.schreiblast`], {
      encoding: 'utf8',
      env: { ...process.env, LAUF_TOKEN: '', AK_SYNCHRO_QUELLE: path.join(path.dirname(g), 'ohne-synchro'), BEKANNTE_WARNUNGEN_DATEI: LEERE_BEKANNTE_WARNUNGEN },
      timeout: 120_000,
      windowsHide: true,
    })
  const a = fahre([REF])
  pruefe('Halt → ALARM-Zeile im Wachlauf, Exit 0', a.status === 0 && /^ALARM Sammelzug steht seit 2026-12-01 10:04 UTC: rote Fahrt abcdef123/m.test(a.stdout), { status: a.status, out: a.stdout.slice(-1500), err: a.stderr.slice(-500) })
  pruefe('Halt → keine Zeile „WACHE ruhig“', !/^WACHE ruhig/m.test(a.stdout))
  const b = fahre([])
  pruefe('kein Halt → Ruhe-Zeile, kein Sammelzug-Alarm', b.status === 0 && /^Sammelzug: kein Halt$/m.test(b.stdout) && !/ALARM Sammelzug/.test(b.stdout), b.stdout.slice(-1500))
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`zug-halt: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-halt: ok (Halt-Zeile rein und über gh, Lesefehler, Halt setzen, Rücknahme mit Konflikt, Ablehnung und Neuversuch, Verdrahtung in laeufe-aufraeumen)')
