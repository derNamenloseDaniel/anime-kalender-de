/**
 * Test zu tools/pr-einreichen.sh: das Skript spricht nur REST (`gh api`), nie GraphQL (`gh pr …`, in Cloud-Sitzungen HTTP 403), und fährt die
 * Vorprüfung vor dem Push. Echtes git im Wegwerf-Ordner (Arbeitsrepo plus nacktes Remote), `gh` ist ein Ersatz im PATH, der jeden Aufruf
 * protokolliert und `gh pr …` wie die Cloud mit Exit 1 abweist. Unter Windows übersprungen (der Ersatz ist ein sh-Skript).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform === 'win32') {
  console.log('pr-einreichen.test: unter Windows übersprungen (gh-Ersatz ist ein sh-Skript)')
  process.exit(0)
}

const SKRIPT = join(fileURLToPath(new URL('.', import.meta.url)), 'pr-einreichen.sh')
const ATTRAPPE = `
import { appendFileSync, existsSync, writeFileSync } from 'node:fs'
const [, , ...args] = process.argv
const ablage = process.env.ATTRAPPE_ORDNER
appendFileSync(ablage + '/aufrufe.jsonl', JSON.stringify(args) + '\\n')
if (args[0] === 'pr') {
  console.error('HTTP 403: GitHub GraphQL is not available from Claude Code sessions; use the REST API (gh api repos/{owner}/{repo}/...)')
  process.exit(1)
}
const pfad = args.find((a) => a.startsWith('repos/'))
const basis = process.env.ATTRAPPE_REPO_PFAD
const streng = (bedingung, text) => {
  if (!bedingung) {
    console.error('Attrappe: ' + text + ' (' + args.join(' ') + ')')
    process.exit(1)
  }
}
if (args[1] === 'users/derNamenloseDaniel') {
  if (process.env.ATTRAPPE_KONTO) {
    console.error('gh: Not Found (HTTP ' + process.env.ATTRAPPE_KONTO + ')')
    process.exit(1)
  }
  console.log('{}')
} else if (args.includes('search/issues')) {
  // Repo-weit ohne Daten-Bot (Sammler-PRs), Tagesanfang mit Berliner Offset
  streng(args.some((a) => a.startsWith('q=repo:derNamenloseDaniel/anime-kalender-de type:pr created:>=') && / -author:app\\/anime-kalender-daten$/.test(a) && /T00:00:00\\+0[12]:00 /.test(a)), 'Suche braucht Repo, Tagesanfang und den Ausschluss des Daten-Bots')
  if (process.env.ATTRAPPE_PRS === 'fehler') process.exit(1)
  console.log(process.env.ATTRAPPE_PRS ?? '0')
} else if (pfad && pfad.startsWith(basis + '/branches/')) {
  // Zweige auf origin: ATTRAPPE_ZWEIGE (Komma-Liste), 404 wie GitHub für fehlende
  if (!(process.env.ATTRAPPE_ZWEIGE ?? 'zug').split(',').includes(pfad.slice((basis + '/branches/').length))) {
    console.error('gh: Branch not found (HTTP 404)')
    process.exit(1)
  }
  console.log('{}')
} else if (pfad && pfad.endsWith('/labels')) {
  const ziel = args.find((a) => a.startsWith('labels[]=ziel-'))
  streng(pfad === basis + '/issues/4711/labels' && (args.includes('labels[]=ausnahme') || ziel !== undefined), 'Label ausnahme oder ziel-* an den PR 4711')
  if (process.env.ATTRAPPE_LABEL === 'fehler') {
    console.error('gh: Validation Failed (HTTP 422)')
    process.exit(1)
  }
  if (ziel !== undefined) writeFileSync(ablage + '/ziel', ziel.slice('labels[]='.length))
  else writeFileSync(ablage + '/label', 'ausnahme')
} else if (pfad === basis) {
  console.log('derNamenloseDaniel/anime-kalender-de')
} else if (pfad === basis + '/pulls' && args.includes('-X')) {
  // Ohne Eigner-Präfix ignoriert GitHub den head-Filter (sonst wäre das erste Ergebnis ein fremder PR), mit state=all träfe er geschlossene PRs
  streng(args.includes('-f') && args.includes('head=derNamenloseDaniel:' + process.env.ATTRAPPE_ZWEIG), 'head-Filter muss Eigner:Zweig tragen')
  streng(args.includes('state=open'), 'nur offene PRs')
  const feld = (args.find((a) => a.startsWith('.[0].')) ?? '').replace('.[0].', '').replace(' // empty', '')
  const vorhanden = process.env.ATTRAPPE_PR_VORHANDEN === '1' || existsSync(ablage + '/angelegt')
  const werte = { number: '4711', body: 'Text des alten PR', html_url: 'https://github.com/x/y/pull/4711', 'base.ref': process.env.ATTRAPPE_PR_BASIS || 'main' }
  if (vorhanden) console.log(werte[feld])
} else if (pfad === basis + '/pulls') {
  streng(args.includes('head=' + process.env.ATTRAPPE_ZWEIG) && args.some((a) => a.startsWith('title=')) && args.some((a) => a.startsWith('base=')) && args.some((a) => a.startsWith('body=')), 'Anlegen braucht title, head, base, body')
  writeFileSync(ablage + '/angelegt', '1')
} else {
  console.error('unerwarteter Aufruf: ' + args.join(' '))
  process.exit(1)
}
`

const git = (ordner, ...args) => {
  const r = spawnSync('git', args, { cwd: ordner, encoding: 'utf8', timeout: 20000 })
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}

/**
 * Ein Szenario im frischen Wegwerf-Ordner; Rückgabe: Ausgang des Skripts, gh-Aufrufe, übergebener PR_TEXT und PR_BASIS, Zweige des Remotes, Label.
 * `zug`: 'an'/'aus' legt tools/zug-aktiv.mjs samt Schalterdatei ab (ohne: Werkzeug fehlt, gilt aus); `zweigeOrigin`, `prBasis`, `label` steuern die Attrappe.
 */
function szenario({ zweig = 'fix/test', vorhanden = false, vorpruefungExit = 0, basis, tools = true, repo, konto = '', prs = '0', zug, vorn = [], zweigeOrigin = 'zug', prBasis = '', label = '', ziel = '', titel = 'Titel', text = 'Text', betreff = [], flach = '' } = {}) {
  const wurzel = mkdtempSync(join(tmpdir(), 'pr-einreichen-'))
  try {
    const remote = join(wurzel, 'remote.git')
    const arbeit = join(wurzel, 'arbeit')
    const ablage = join(wurzel, 'ablage')
    const bin = join(wurzel, 'bin')
    for (const o of [remote, arbeit, ablage, bin]) mkdirSync(o)
    git(remote, 'init', '-q', '--bare')
    git(arbeit, 'init', '-q', '-b', zweig)
    git(arbeit, 'config', 'user.email', 't@example.invalid')
    git(arbeit, 'config', 'user.name', 'Test')
    git(arbeit, 'remote', 'add', 'origin', remote)
    mkdirSync(join(arbeit, 'tools'))
    if (tools) copyFileSync(SKRIPT, join(arbeit, 'tools', 'pr-einreichen.sh'))
    copyFileSync(join(dirname(SKRIPT), 'berlin-tagesanfang.mjs'), join(arbeit, 'tools', 'berlin-tagesanfang.mjs'))
    copyFileSync(join(dirname(SKRIPT), 'zweig-kategorien.mjs'), join(arbeit, 'tools', 'zweig-kategorien.mjs'))
    copyFileSync(join(dirname(SKRIPT), 'pr-nur-erweiterung.mjs'), join(arbeit, 'tools', 'pr-nur-erweiterung.mjs'))
    if (zug) {
      copyFileSync(join(dirname(SKRIPT), 'zug-aktiv.mjs'), join(arbeit, 'tools', 'zug-aktiv.mjs'))
      writeFileSync(join(arbeit, 'tools', 'zug-aktiv.json'), JSON.stringify({ aktiv: zug === 'an' }))
    }
    writeFileSync(join(arbeit, 'tools', 'pr-vorpruefung.mjs'), `import { writeFileSync } from 'node:fs'\nwriteFileSync(process.env.ATTRAPPE_ORDNER + '/pr_text', process.env.PR_TEXT ?? '')\nwriteFileSync(process.env.ATTRAPPE_ORDNER + '/pr_basis', process.env.PR_BASIS ?? '(leer)')\nprocess.exit(${vorpruefungExit})\n`)
    writeFileSync(join(arbeit, 'a.txt'), 'a\n')
    git(arbeit, 'add', '.')
    git(arbeit, 'commit', '-q', '-m', 'x')
    if (betreff.length) {
      // Basis auf origin (main und zug) = erster Commit; der Zweig trägt darüber Commits mit den gewünschten Betreffen
      git(arbeit, 'push', '-q', 'origin', `${zweig}:main`, `${zweig}:zug`)
      git(arbeit, 'fetch', '-q', 'origin')
      for (const [i, b] of betreff.entries()) {
        writeFileSync(join(arbeit, `b${i}.txt`), 'b\n')
        git(arbeit, 'add', `b${i}.txt`)
        git(arbeit, 'commit', '-q', '-m', b)
      }
    }
    writeFileSync(join(bin, 'gh-attrappe.mjs'), ATTRAPPE)
    writeFileSync(join(bin, 'gh'), `#!/bin/sh\nexec "${process.execPath}" "${join(bin, 'gh-attrappe.mjs')}" "$@"\n`)
    chmodSync(join(bin, 'gh'), 0o755)
    // Flacher Klon (19.12.2026): git-Ersatz im PATH meldet „flach“, protokolliert fetch-Aufrufe und lässt --unshallow gelingen ('ja') oder scheitern ('scheitert'); alles andere geht ans echte git.
    if (flach) {
      const echtes = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8', timeout: 20000 }).stdout.trim()
      const fehl = flach === 'scheitert' ? 1 : 0
      writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase "$*" in\n  "rev-parse --is-shallow-repository") echo true; exit 0 ;;\n  fetch*) echo "$*" >> "${ablage}/fetch.log"; case "$*" in *--unshallow*) exit ${fehl} ;; *) exit 0 ;; esac ;;\nesac\nexec "${echtes}" "$@"\n`)
      chmodSync(join(bin, 'git'), 0o755)
    }
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, ATTRAPPE_ORDNER: ablage, ATTRAPPE_PR_VORHANDEN: vorhanden ? '1' : '0', ATTRAPPE_ZWEIG: zweig, ATTRAPPE_KONTO: konto, ATTRAPPE_PRS: prs, ATTRAPPE_REPO_PFAD: repo === undefined ? 'repos/{owner}/{repo}' : `repos/${repo.wert}` }
    Object.assign(env, { ATTRAPPE_ZWEIGE: zweigeOrigin, ATTRAPPE_PR_BASIS: prBasis, ATTRAPPE_LABEL: label })
    delete env.PR_BASIS
    delete env.PR_ZIEL
    if (ziel) env.PR_ZIEL = ziel
    delete env.GH_REPO
    delete env.GITHUB_REPOSITORY
    if (repo !== undefined) env[repo.name] = repo.wert
    if (basis) env.PR_BASIS = basis
    const r = spawnSync('bash', ['tools/pr-einreichen.sh', ...vorn, titel, text], { cwd: arbeit, env, encoding: 'utf8', timeout: 60000 })
    const aufrufe = existsSync(join(ablage, 'aufrufe.jsonl')) ? readFileSync(join(ablage, 'aufrufe.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((z) => JSON.parse(z)) : []
    const ablageText = (name) => (existsSync(join(ablage, name)) ? readFileSync(join(ablage, name), 'utf8') : null)
    const zweige = spawnSync('git', ['branch', '--list'], { cwd: remote, encoding: 'utf8', timeout: 20000 }).stdout.trim()
    return { exit: r.status, aus: r.stdout + r.stderr, aufrufe, prText: ablageText('pr_text'), prBasis: ablageText('pr_basis'), label: ablageText('label'), fetches: ablageText('fetch.log'), ziel: ablageText('ziel'), zweige }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const anlegen = (aufrufe) => aufrufe.filter((a) => a.some((x) => /^repos\/.*\/pulls$/.test(x)) && !a.includes('-X'))
const graphql = (aufrufe) => aufrufe.filter((a) => a[0] === 'pr' || a.includes('graphql'))

{
  const s = szenario()
  assert.equal(s.exit, 0, s.aus)
  assert.equal(graphql(s.aufrufe).length, 0, 'kein GraphQL-Aufruf (gh pr …) wie in der Cloud')
  const neu = anlegen(s.aufrufe)
  assert.equal(neu.length, 1, 'genau ein Anlegen')
  for (const feld of ['title=Titel', 'head=fix/test', 'base=main', 'body=Text']) assert.ok(neu[0].includes(feld), `Anlegen trägt ${feld}`)
  assert.equal(s.prText, 'Text', 'Vorprüfung bekommt den Text dieses Aufrufs')
  assert.equal(s.prBasis, 'main', 'Vorprüfung vergleicht gegen main')
  assert.ok(!s.aufrufe.some((a) => a.some((x) => x.includes('/branches/'))), 'Basis main: kein Zweig-Abruf')
  assert.equal(s.label, null, 'ohne --ausnahme kein Label')
  assert.ok(s.zweige.includes('fix/test'), 'Zweig ist gepusht')
  assert.match(s.aus, /PR eingereicht: https:\/\/github\.com\/x\/y\/pull\/4711/)
}
{
  const s = szenario({ basis: 'zug' })
  assert.equal(s.exit, 0, s.aus)
  assert.ok(anlegen(s.aufrufe)[0].includes('base=zug'), 'PR_BASIS=zug setzt die Basis')
  assert.equal(s.prBasis, 'zug', 'PR_BASIS=zug: Vorprüfung gegen zug')
}
{
  const s = szenario({ vorhanden: true })
  assert.equal(s.exit, 0, s.aus)
  assert.equal(anlegen(s.aufrufe).length, 0, 'bestehender PR wird nicht noch einmal angelegt')
  assert.equal(s.prText, 'Text des alten PR', 'bei bestehendem PR gilt dessen Beschreibung')
  assert.equal(graphql(s.aufrufe).length, 0)
}
{
  const s = szenario({ vorpruefungExit: 1 })
  assert.equal(s.exit, 1, s.aus)
  assert.equal(anlegen(s.aufrufe).length, 0, 'rote Vorprüfung legt nichts an')
  assert.equal(s.zweige, '', 'rote Vorprüfung pusht nichts')
  assert.match(s.aus, /Vorprüfung rot/)
}
{
  const s = szenario({ zweig: 'main' })
  assert.equal(s.exit, 1, s.aus)
  assert.equal(s.aufrufe.length, 0, 'auf main kein gh-Aufruf')
}
// Zweigkategorien (10.12.2026): erlaubt nur <kategorie>/<thema> aus tools/zweig-kategorien.mjs; abgelehnt vor jedem gh-Aufruf und Push, Meldung mit Liste und Beispiel
for (const k of ['feat', 'fix', 'data', 'pipeline', 'ci', 'config', 'docs', 'test', 'refactor', 'chore']) {
  const s = szenario({ zweig: `${k}/thema-1012` })
  assert.equal(s.exit, 0, `${k}/: erlaubt\n${s.aus}`)
  assert.ok(s.zweige.includes(`${k}/thema-1012`), `${k}/: gepusht`)
}
for (const zweig of ['prtext/x', 'daten/x', 'bilder/x', 'patchnotes/x', 'claude/x', 'wip/x', 'plan/x', 'doku/x', 'task/x', 'meinzweig']) {
  const s = szenario({ zweig })
  assert.equal(s.exit, 1, `${zweig}: abgelehnt\n${s.aus}`)
  assert.match(s.aus, /Erlaubt ist <kategorie>\/<thema> mit kategorie aus: feat, fix, data, pipeline, ci, config, docs, test, refactor, chore/, `${zweig}: Liste`)
  assert.match(s.aus, /Beispiel: git branch -m config\//, `${zweig}: Beispiel`)
  assert.equal(s.aufrufe.length, 0, `${zweig}: kein gh-Aufruf`)
  assert.equal(s.zweige, '', `${zweig}: nichts gepusht`)
}
assert.match(szenario({ zweig: 'prtext/x' }).aus, /„prtext\/“ ist Automatik/, 'Automatik-Vorsatz wird als solcher benannt')
// Repo aus GH_REPO oder GITHUB_REPOSITORY (Cloud-Remote ist ein Proxy): kein Platzhalter im Pfad, GH_REPO vor GITHUB_REPOSITORY
for (const repo of [{ name: 'GH_REPO', wert: 'eigner/repo' }, { name: 'GITHUB_REPOSITORY', wert: 'andere/sache' }]) {
  const s = szenario({ repo })
  assert.equal(s.exit, 0, s.aus)
  assert.equal(anlegen(s.aufrufe).length, 1, `${repo.name}: ein Anlegen`)
  assert.ok(s.aufrufe.every((a) => !a.some((x) => x.includes('{owner}'))), `${repo.name}: kein Platzhalter im Pfad`)
}
{
  const s = szenario({ repo: { name: 'GITHUB_REPOSITORY', wert: 'andere/sache' } })
  assert.ok(s.aufrufe.some((a) => a.includes('repos/andere/sache/pulls')), 'Pfad aus der Umgebung')
}
// Notbremse: nur 404 auf /users/<Besitzer> bricht ab, nichts gepusht; 403 und 500 lassen weiterlaufen
{
  const s = szenario({ konto: '404' })
  assert.equal(s.exit, 1, s.aus)
  assert.match(s.aus, /404.*Notbremse/)
  assert.equal(s.zweige, '', '404: nichts gepusht')
  assert.equal(anlegen(s.aufrufe).length, 0, '404: nichts angelegt')
  assert.equal(szenario({ konto: '404', vorhanden: true }).exit, 1, '404 gilt auch bei bestehendem PR')
  for (const konto of ['403', '500']) assert.equal(szenario({ konto }).exit, 0, `${konto}: normal weiter`)
}
// Tagesgrenze: Warnung ab 30, Abbruch ab 60, unlesbar: Warnung und weiter; ein bestehender PR zählt nicht neu
{
  const ok = szenario({ prs: '29' })
  assert.equal(ok.exit, 0, ok.aus)
  assert.doesNotMatch(ok.aus, /PR-Tagesgrenze/, '29: keine Warnung')
  const warn = szenario({ prs: '30' })
  assert.equal(warn.exit, 0, warn.aus)
  assert.match(warn.aus, /Warnung ab 30/)
  assert.equal(szenario({ prs: '59' }).exit, 0, '59: noch frei')
  const stop = szenario({ prs: '60' })
  assert.equal(stop.exit, 1, stop.aus)
  assert.match(stop.aus, /Tagesgrenze PRs erreicht/)
  assert.equal(stop.zweige, '', 'Grenze: nichts gepusht')
  const unlesbar = szenario({ prs: 'fehler' })
  assert.equal(unlesbar.exit, 0, unlesbar.aus)
  assert.match(unlesbar.aus, /nicht lesbar/)
  assert.equal(szenario({ prs: '99', vorhanden: true }).exit, 0, 'bestehender PR: kein neuer, Grenze greift nicht')
  assert.equal(szenario({ prs: '60', zug: 'aus' }).exit, 1, 'Schalter aus: Grenze gilt')
}
const suche = (aufrufe) => aufrufe.filter((a) => a.includes('search/issues'))
// Sammelzug an (Daniel, 01.12.2026): Basis zug ohne PR_BASIS, keine Tagesgrenze, zug muss auf origin stehen, main nur mit --ausnahme
{
  const s = szenario({ zug: 'an', prs: '60' })
  assert.equal(s.exit, 0, s.aus)
  assert.ok(anlegen(s.aufrufe)[0].includes('base=zug'), 'Schalter an: Basis zug')
  assert.equal(s.prBasis, 'zug', 'Schalter an: Vorprüfung gegen zug')
  assert.equal(suche(s.aufrufe).length, 0, 'Schalter an: Tagesgrenze nicht abgefragt')
  assert.ok(s.aufrufe.some((a) => a.some((x) => x.endsWith('/branches/zug'))), 'Schalter an: zug auf origin geprüft')
  assert.match(s.aus, /Basis zug\)[\s\S]*Nacht-Merger/, 'Hinweis auf den Weg über den Zug')
  assert.doesNotMatch(s.aus, /gh pr merge/, 'kein Merge-Befehl für einen Zug-PR')
  const ohneZug = szenario({ zug: 'an', zweigeOrigin: '' })
  assert.equal(ohneZug.exit, 1, ohneZug.aus)
  assert.match(ohneZug.aus, /Basis zug fehlt auf origin/)
  assert.equal(ohneZug.zweige, '', 'zug fehlt: nichts gepusht')
  assert.equal(anlegen(ohneZug.aufrufe).length, 0, 'zug fehlt: nichts angelegt')
  const mainOhne = szenario({ zug: 'an', basis: 'main' })
  assert.equal(mainOhne.exit, 1, mainOhne.aus)
  assert.match(mainOhne.aus, /Basis main nur mit --ausnahme/)
  assert.equal(mainOhne.zweige, '', 'main ohne Ausnahme: nichts gepusht')
}
// --ausnahme: Basis main, Label ausnahme am neuen PR, Gründe genannt; Label-Fehler ist laut; nur mit Basis main
{
  const s = szenario({ zug: 'an', vorn: ['--ausnahme'] })
  assert.equal(s.exit, 0, s.aus)
  assert.ok(anlegen(s.aufrufe)[0].includes('base=main'), '--ausnahme: Basis main')
  assert.ok(anlegen(s.aufrufe)[0].includes('title=Titel'), '--ausnahme ist kein Titel')
  assert.equal(s.prBasis, 'main', '--ausnahme: Vorprüfung gegen main')
  assert.equal(s.label, 'ausnahme', 'Label gesetzt')
  assert.match(s.aus, /Ausfall, falschen Daten live oder Sicherheit/)
  assert.equal(suche(s.aufrufe).length, 0, '--ausnahme bei gelegtem Schalter: keine Tagesgrenze')
  const fehler = szenario({ zug: 'an', vorn: ['--ausnahme'], label: 'fehler' })
  assert.equal(fehler.exit, 1, fehler.aus)
  assert.match(fehler.aus, /Label ausnahme fehlt/)
  const zugBasis = szenario({ zug: 'an', vorn: ['--ausnahme'], basis: 'zug' })
  assert.equal(zugBasis.exit, 1, zugBasis.aus)
  assert.match(zugBasis.aus, /--ausnahme geht nur auf main/)
  assert.equal(zugBasis.zweige, '', 'Ausnahme auf zug: nichts gepusht')
  assert.equal(szenario({ zug: 'aus', vorn: ['--ausnahme'] }).label, 'ausnahme', 'Schalter aus: --ausnahme setzt das Label trotzdem')
}
// Offener PR mit Basis main bei gelegtem Schalter: Warnung, Vorprüfung gegen seine Basis, nichts neu angelegt
{
  const s = szenario({ zug: 'an', vorhanden: true, prBasis: 'main' })
  assert.equal(s.exit, 0, s.aus)
  assert.match(s.aus, /offene PR hat Basis main statt zug/)
  assert.equal(s.prBasis, 'main', 'Vorprüfung gegen die Basis des offenen PR')
  assert.equal(anlegen(s.aufrufe).length, 0)
  const gleich = szenario({ zug: 'an', vorhanden: true, prBasis: 'zug' })
  assert.doesNotMatch(gleich.aus, /offene PR hat Basis/, 'gleiche Basis: keine Warnung')
}
// Titel nie stillschweigend der Zweigname (PR 6100): erste Textzeile, sonst erster Commit-Betreff, sonst Abbruch; echte Titel bleiben unberührt
{
  const zweig = 'docs/maengel-filme-zugabe-0712'
  const titelAn = (s) => anlegen(s.aufrufe)[0]?.find((x) => x.startsWith('title='))
  const a = szenario({ zweig, titel: zweig, text: '\n  Mängel Filme: Zugabe\n\nwei tools/a.mjs' })
  assert.equal(a.exit, 0, a.aus)
  assert.equal(titelAn(a), 'title=Mängel Filme: Zugabe', 'Zweigname als Titel: erste Textzeile gilt')
  assert.match(a.aus, /Titel „docs\/maengel-filme-zugabe-0712“ ist der Zweigname/, 'Ersetzung wird gesagt')
  const b = szenario({ zweig, titel: zweig, text: zweig, betreff: ['Erster Betreff des Zweigs', 'Zweiter Betreff'], zug: 'an' })
  assert.equal(b.exit, 0, b.aus)
  assert.equal(titelAn(b), 'title=Erster Betreff des Zweigs', 'Text ist auch der Zweigname: erster Commit-Betreff gilt')
  assert.equal(b.prText, zweig, 'Vorprüfung bekommt den Text unverändert')
  const c = szenario({ zweig, titel: zweig, text: '' })
  assert.equal(c.exit, 1, c.aus)
  assert.match(c.aus, /Titel ist der Zweigname/)
  assert.equal(c.zweige, '', 'nichts gepusht')
  assert.equal(anlegen(c.aufrufe).length, 0, 'nichts angelegt')
  const d = szenario({ zweig: 'fix/test', titel: 'fix/test', text: 'fix/test' })
  assert.equal(d.exit, 1, 'Titel und Text gleich dem Zweignamen: Abbruch')
  const g = szenario({ zweig: 'fix/test', titel: 'docs/anderer-zweig-name', text: 'Echte Zeile' })
  assert.equal(g.exit, 0, g.aus)
  assert.equal(titelAn(g), 'title=Echte Zeile', 'Titel in Zweigform (auch fremder Name): ersetzt')
  for (const titel of ['Mängel Filme: Zugabe', 'tools/a.mjs: Titel mit Leerzeichen']) {
    const e = szenario({ zweig, titel, text: 'Anderer Text' })
    assert.equal(e.exit, 0, e.aus)
    assert.equal(titelAn(e), `title=${titel}`, 'echter Titel bleibt')
    assert.doesNotMatch(e.aus, /ist der Zweigname/, 'echter Titel: keine Ersetzung')
  }
}

// Titel einzeilig und höchstens 120 Zeichen (N-667, PR 7390: der ganze PR-Text ging als Titel durch): sonst gilt der Rückfall (erste Textzeile, Commit-Betreff, Abbruch)
{
  const titelAn = (s) => anlegen(s.aufrufe)[0]?.find((x) => x.startsWith('title='))
  const lang = (n) => 'a'.repeat(n)
  for (const titel of ['Zeile eins\nZeile zwei', 'Kopf des Textes\n\nAbsatz', 'Titel mit Ende\n']) {
    const m = szenario({ titel, text: 'Gute Textzeile\nRest' })
    assert.equal(m.exit, 0, m.aus)
    assert.equal(titelAn(m), 'title=Gute Textzeile', `mehrzeiliger Titel (${JSON.stringify(titel)}): erste Textzeile gilt`)
    assert.match(m.aus, /Titel „.*“ ist der Zweigname; übernommen aus der ersten Zeile des PR-Texts: Gute Textzeile/s, 'Ersetzung wird gesagt')
  }
  for (const n of [121, 300]) {
    const z = szenario({ titel: lang(n), text: 'Kurzer Text' })
    assert.equal(z.exit, 0, z.aus)
    assert.equal(titelAn(z), 'title=Kurzer Text', `Titel mit ${n} Zeichen: erste Textzeile gilt`)
  }
  for (const n of [1, 119, 120]) {
    const g = szenario({ titel: lang(n), text: 'Anderer Text' })
    assert.equal(g.exit, 0, g.aus)
    assert.equal(titelAn(g), `title=${lang(n)}`, `Titel mit ${n} Zeichen bleibt`)
    assert.doesNotMatch(g.aus, /ist der Zweigname/, 'gültiger Titel: keine Ersetzung')
  }
  // vertauscht: der PR-Text steht als Titel, der Titel als Text
  const vollerText = 'Ergebnis in einer Zeile\n\n- Datei a.txt geändert\n- Test ergänzt'
  const v = szenario({ titel: vollerText, text: 'fix: Titel einzeilig' })
  assert.equal(v.exit, 0, v.aus)
  assert.equal(titelAn(v), 'title=fix: Titel einzeilig', 'vertauscht (Text als Titel): erste Textzeile gilt')
  assert.equal(v.prText, 'fix: Titel einzeilig', 'Vorprüfung bekommt den Text unverändert')
  const v2 = szenario({ titel: lang(150) + '\n' + lang(30), text: 'fix: anderer Titel' })
  assert.equal(titelAn(v2), 'title=fix: anderer Titel', 'vertauscht, zweites Glied')
  // erste Textzeile selbst zu lang oder Text leer: Commit-Betreff, sonst Abbruch
  const b = szenario({ titel: 'Zeile eins\nZeile zwei', text: lang(121) + '\nRest', betreff: ['Erster Betreff des Zweigs'], zug: 'an' })
  assert.equal(b.exit, 0, b.aus)
  assert.equal(titelAn(b), 'title=Erster Betreff des Zweigs', 'erste Textzeile über 120 Zeichen: Commit-Betreff gilt')
  const b2 = szenario({ titel: lang(125), text: '', betreff: ['Betreff bei leerem Text'], zug: 'an' })
  assert.equal(titelAn(b2), 'title=Betreff bei leerem Text', 'Titel zu lang, Text leer: Commit-Betreff gilt')
  for (const [titel, text] of [['Zeile eins\nZeile zwei', lang(121)], [lang(121), '']]) {
    const a = szenario({ titel, text })
    assert.equal(a.exit, 1, a.aus)
    assert.equal(a.zweige, '', 'nichts gepusht')
    assert.equal(anlegen(a.aufrufe).length, 0, 'nichts angelegt')
  }
}

// --- Ziel-Tag (Daniel, 13.12.2026): Label ziel-<name> aus der Kategorie, PR_ZIEL überschreibt, unbekanntes PR_ZIEL bricht vor dem Push ab ---
{
  assert.equal(szenario({ zweig: 'fix/test' }).ziel, 'ziel-fehlerfrei', 'fix → fehlerfrei')
  assert.equal(szenario({ zweig: 'data/belege' }).ziel, 'ziel-daten', 'data → daten')
  assert.equal(szenario({ zweig: 'feat/x', ziel: 'schnell-live' }).ziel, 'ziel-schnell-live', 'PR_ZIEL gewinnt')
  const falsch = szenario({ zweig: 'fix/test', ziel: 'irgendwas' })
  assert.equal(falsch.exit, 1, falsch.aus)
  assert.match(falsch.aus, /PR_ZIEL „irgendwas“ unbekannt/)
  assert.equal(falsch.zweige, '', 'unbekanntes PR_ZIEL: nichts gepusht')
  const ohne = szenario({ zweig: 'fix/test', label: 'fehler' })
  assert.equal(ohne.exit, 0, 'Label scheitert: nur Warnung, PR steht')
  assert.match(ohne.aus, /⚠ Label ziel-fehlerfrei an PR 4711 nicht gesetzt/)
}
// --- Flacher Klon (19.12.2026): vor der Vorprüfung einmal --unshallow, danach main und zug; scheitert das, Meldung statt stillem Abbruch ---
{
  const voll = szenario({ zweig: 'fix/test' })
  assert.equal(voll.exit, 0, voll.aus)
  assert.doesNotMatch(voll.fetches ?? '', /unshallow/, 'voller Klon: kein --unshallow')
  const ja = szenario({ zweig: 'fix/test', flach: 'ja' })
  assert.equal(ja.exit, 0, ja.aus)
  assert.deepEqual((ja.fetches ?? '').trim().split('\n'), ['fetch -q --unshallow origin', 'fetch -q origin main zug'], 'flach: erst unshallow, dann main und zug (je einmal)')
  assert.doesNotMatch(ja.aus, /scheiterte/, 'Erfolg: keine Warnung')
  const nein = szenario({ zweig: 'fix/test', flach: 'scheitert' })
  assert.equal(nein.exit, 0, 'Vorprüfung entscheidet weiter')
  assert.match(nein.aus, /flach und 'git fetch --unshallow origin' scheiterte/, 'gescheitertes unshallow wird gemeldet')
  assert.match(nein.fetches ?? '', /fetch -q origin main zug/, 'nach gescheitertem unshallow wird trotzdem aufgefrischt')
}
console.log('pr-einreichen.test: Szenarien grün (nur REST, Vorprüfung vor Push, Basis, bestehender PR, main, Repo aus der Umgebung, Notbremse 404, Tagesgrenze, Sammelzug an/aus, --ausnahme, strenge Attrappe)')
