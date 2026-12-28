/**
 * Test zu tools/pr-nur-erweiterung.mjs (28.12.2026): die Regel, beide Leser (Klon mit echtem git, REST über Attrappe), der Aufruf als Prozess und die Tore, die
 * die Antwort brauchen (Handweg `zugSperre`, Nacht-Merger `nurErweiterungFeld`, `vorabGrund`, `kandidat`). Erwartete Werte stehen fest hier, kein Netz.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { kandidat, vorabGrund } from './nacht-merger-wahl.mjs'
import { echteWelt, nurErweiterungFeld } from './nacht-merger-welt.mjs'
import { zugSperre } from './pr-nachrechnen-zug.mjs'
import { listenZiele, nurErweiterungGit, nurErweiterungPr, pfadArt, urteil } from './pr-nur-erweiterung.mjs'

const WERKZEUG = fileURLToPath(new URL('./pr-nur-erweiterung.mjs', import.meta.url))
const LISTE = 'tools/mutationen/kulisse-900001.json'
const liste = (...ziele) => JSON.stringify([{ name: 'Kontrolle', aenderungen: [] }, ...ziele.map((datei) => ({ name: datei, aenderungen: [{ datei, suche: 'a', ersetze: 'b' }] }))])
const nieListe = () => {
  throw new Error('Liste darf nicht gelesen werden')
}

test('Pfade: Erweiterung, ihr Wissen und Mutantenlisten, sonst nichts', () => {
  for (const p of ['extension/amazon.js', 'extension/unter/x.css', 'extension/offene-notiz.md', 'extension/unter/offene-x.js', 'docs/wissen/erweiterung.md', 'docs/wissen/erweiterung/verzeichnis-3.md']) assert.equal(pfadArt(p), 'kern', p)
  assert.equal(pfadArt(LISTE), 'liste')
  const fremd = ['extension/offene-netflix.js', 'extension/manifest.json', 'extension', 'extensions/x.js', 'web/extension/x.js', 'web/src/x.ts', 'pipeline/build.ts', 'worker/src/x.ts', 'shared/x.ts', 'data/x.json', 'package.json', '.github/workflows/x.yml']
  for (const p of [...fremd, 'docs/wissen/erweiterungen.md', 'docs/wissen/betrieb.md', 'tools/x.mjs', 'tools/mutationen/x.txt', 'tools/mutationen/unter/x.json', 'xtools/mutationen/x.json']) assert.equal(pfadArt(p), null, p)
})

test('Regel: leer, unlesbar oder eine fremde Datei heißt nein', () => {
  assert.deepEqual(urteil(['extension/a.js', 'docs/wissen/erweiterung/x.md'], nieListe), { ja: true, grund: '2 Dateien' })
  for (const leer of [[], null, undefined, 'extension/a.js']) assert.deepEqual(urteil(leer, nieListe), { ja: false, grund: 'keine Dateiliste' })
  for (const f of ['web/src/x.ts', 'pipeline/build.ts']) assert.deepEqual(urteil(['extension/a.js', LISTE, f], nieListe), { ja: false, grund: `${f} gehört nicht zur Erweiterung` })
})

test('Mutantenlisten: jedes Ziel vor und nach der Änderung liegt unter extension/', () => {
  const mit = (...texte) => urteil(['extension/a.js', LISTE], () => texte)
  assert.equal(mit(liste('extension/a.js')).ja, true)
  assert.equal(mit(JSON.stringify([{ name: 'x', datei: 'extension/a.js', suche: 'a', ersetze: 'b' }])).ja, true, 'älteres Format')
  assert.deepEqual(mit(liste('extension/a.js', 'web/src/x.ts')), { ja: false, grund: `${LISTE} zielt auf web/src/x.ts` })
  assert.equal(mit(liste('web/src/x.ts'), liste('extension/a.js')).ja, false, 'vorher auf die Webseite gerichtet')
  assert.equal(mit(liste('extension/../web/src/x.ts')).ja, false)
  assert.equal(mit(liste('extensions/a.js')).ja, false)
  for (const kaputt of ['{', '{}', '[]', '[["a","b"]]', '[null]', '[{"name":"x"}]', '[{"name":"Kontrolle","aenderungen":[]}]', '[{"aenderungen":[{"suche":"a"}]}]']) {
    assert.throws(() => listenZiele(kaputt), kaputt)
    assert.equal(mit(kaputt).ja, false, kaputt)
    assert.match(mit(kaputt).grund, /unlesbar/, kaputt)
  }
  assert.throws(() => listenZiele('[]'), /^Error: Ziel unlesbar$/)
  assert.match(mit().grund, /auf keiner Seite vorhanden/)
  assert.match(urteil([LISTE], () => { throw new Error('HTTP 502\nmehr') }).grund, /unlesbar: HTTP 502$/)
})

const git = (cwd) => (args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 20_000 })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}
/** Wegwerf-Repo; `aendere(schreibe, ordner)` macht den zweiten Commit. Rückgabe { ordner, g, basis }. */
function repo(aendere, nutze) {
  const ordner = mkdtempSync(join(tmpdir(), 'nur-erweiterung-'))
  try {
    const g = git(ordner)
    const schreibe = (datei, text) => {
      mkdirSync(dirname(join(ordner, datei)), { recursive: true })
      writeFileSync(join(ordner, datei), text)
    }
    g(['init', '-q', '-b', 'main'])
    for (const [k, v] of [['user.name', 'T'], ['user.email', 't@example.invalid'], ['commit.gpgsign', 'false']]) g(['config', k, v])
    schreibe('extension/a.js', 'eins\nzwei\ndrei\nvier\n')
    schreibe('web/src/x.js', 'fünf\nsechs\nsieben\nacht\n')
    schreibe(LISTE, liste('extension/a.js'))
    g(['add', '.'])
    g(['commit', '-q', '-m', 'Basis'])
    g(['branch', 'basis'])
    aendere(schreibe, ordner, g)
    g(['add', '-A'])
    g(['commit', '-q', '--allow-empty', '-m', 'Änderung'])
    return nutze(ordner, g)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
const imKlon = (aendere) => repo(aendere, (_, g) => nurErweiterungGit(g, 'basis', 'HEAD'))

test('Klon: Änderung, neue und gelöschte Liste, Umbenennung in beide Richtungen', () => {
  assert.deepEqual(imKlon((s) => s('extension/ä b.js', 'neu')), { ja: true, grund: '1 Dateien' }, 'Umlaut und Leerzeichen im Namen')
  assert.equal(imKlon((s) => s(LISTE, liste('extension/a.js', 'extension/b.js'))).ja, true)
  assert.equal(imKlon((s) => s('tools/mutationen/neu.json', liste('extension/a.js'))).ja, true)
  assert.equal(imKlon((_, o) => rmSync(join(o, LISTE))).ja, true, 'gelöschte Erweiterungs-Liste')
  assert.equal(imKlon((s) => s('tools/mutationen/neu.json', liste('web/src/x.js'))).ja, false)
  assert.equal(imKlon((_, o) => renameSync(join(o, 'web/src/x.js'), join(o, 'extension/x.js'))).grund, 'web/src/x.js gehört nicht zur Erweiterung')
  assert.equal(imKlon((_, o) => renameSync(join(o, 'extension/a.js'), join(o, 'web/src/a.js'))).grund, 'web/src/a.js gehört nicht zur Erweiterung')
  assert.equal(imKlon(() => {}).grund, 'keine Dateiliste', 'leere Änderung')
  assert.deepEqual(nurErweiterungGit(() => { throw new Error('fatal: bad revision') }, 'x', 'y'), { ja: false, grund: 'nicht lesbar: fatal: bad revision' })
})

test('Aufruf: Exit 0 nur bei ja, gegen die gemeinsame Basis', () => {
  const lauf = (o, ...args) => spawnSync(process.execPath, [WERKZEUG, ...args], { cwd: o, encoding: 'utf8', timeout: 20_000 })
  repo((s) => s('extension/b.js', 'b'), (o, g) => {
    // Die Basis ist weitergelaufen: ihre fremde Datei gehört nicht zum Zweig
    g(['checkout', '-q', 'basis'])
    writeFileSync(join(o, 'web/src/x.js'), 'anders\n')
    g(['commit', '-q', '-am', 'Basis weiter'])
    const ja = lauf(o, 'basis', 'main')
    assert.deepEqual([ja.status, ja.stdout], [0, '1 Dateien\n'], ja.stderr)
    const nein = lauf(o, 'main~1', 'basis')
    assert.deepEqual([nein.status, nein.stdout], [1, 'web/src/x.js gehört nicht zur Erweiterung\n'])
    const weg = lauf(o, 'gibt-es-nicht')
    assert.equal(weg.status, 1)
    assert.match(weg.stdout, /^nicht lesbar: git merge-base: fatal: .*gibt-es-nicht/)
    assert.equal(lauf(o).status, 1, 'ohne Basis')
  })
})

const KOPF = 'a'.repeat(40)
/** gh-Attrappe für einen PR: `dateien` als [Name, Status, vorher?], `inhalt['<ref>:<pfad>']` Texte. */
function ghPr({ dateien, zahl = dateien.length, kopf = KOPF, inhalt = {} }) {
  const aufrufe = []
  const gh = (args) => {
    const pfad = args.find((a) => a.startsWith('repos/'))
    aufrufe.push(pfad)
    if (pfad === 'repos/o/r/pulls/900001') return JSON.stringify({ kopf, basis: 'main', zahl })
    if (pfad === 'repos/o/r/pulls/900001/files?per_page=100') {
      assert.ok(args.includes('--paginate'))
      return `${dateien.map(([name, status = 'modified', vorher = null]) => JSON.stringify({ name, status, vorher })).join('\n')}\n`
    }
    const m = /^repos\/o\/r\/contents\/(.+)\?ref=(.+)$/.exec(pfad)
    const text = m && inhalt[`${m[2]}:${m[1]}`]
    if (typeof text !== 'string') throw new Error(`HTTP 404: ${pfad}`)
    assert.ok(args.includes('Accept: application/vnd.github.raw'))
    return text
  }
  return { gh, aufrufe }
}

test('REST: Liste vollständig, beide Namen, Mutantenlisten an Basis und Kopf', () => {
  const frage = (x, kopf = null) => nurErweiterungPr(ghPr(x).gh, 'o/r', 900001, kopf)
  assert.deepEqual(frage({ dateien: [['extension/a.js']] }), { ja: true, grund: '1 Dateien' })
  assert.equal(frage({ dateien: [['extension/a.js']] }, KOPF).ja, true)
  assert.deepEqual(frage({ dateien: [['extension/a.js']] }, 'b'.repeat(40)), { ja: false, grund: 'Kopf hat sich geändert' })
  assert.deepEqual(nurErweiterungPr(ghPr({ dateien: [['extension/a.js'], ['extension/b.js', 'added']] }).gh, 'o/r', 900001), { ja: true, grund: '2 Dateien' }, 'ohne Kopf, zwei Dateien')
  assert.deepEqual(frage({ dateien: [['extension/a.js']], zahl: 101 }), { ja: false, grund: 'Dateiliste unvollständig (1 von 101)' })
  assert.equal(frage({ dateien: [] }).grund, 'keine Dateiliste')
  assert.equal(frage({ dateien: [['extension/x.js', 'renamed', 'web/src/x.js']] }).grund, 'web/src/x.js gehört nicht zur Erweiterung')
  const E = liste('extension/a.js')
  const W = liste('web/src/x.ts')
  assert.equal(frage({ dateien: [[LISTE]], inhalt: { [`main:${LISTE}`]: E, [`${KOPF}:${LISTE}`]: E } }).ja, true)
  assert.equal(frage({ dateien: [[LISTE]], inhalt: { [`main:${LISTE}`]: W, [`${KOPF}:${LISTE}`]: E } }).ja, false, 'Stand auf main zählt')
  assert.equal(frage({ dateien: [[LISTE]], inhalt: { [`main:${LISTE}`]: E, [`${KOPF}:${LISTE}`]: W } }).ja, false, 'Stand am Kopf zählt')
  assert.match(frage({ dateien: [[LISTE]], inhalt: { [`${KOPF}:${LISTE}`]: E } }).grund, /unlesbar: HTTP 404/)
  assert.equal(frage({ dateien: [[LISTE, 'added']], inhalt: { [`${KOPF}:${LISTE}`]: E } }).ja, true)
  assert.equal(frage({ dateien: [[LISTE, 'removed']], inhalt: { [`main:${LISTE}`]: E } }).ja, true)
  assert.equal(frage({ dateien: [[LISTE, 'removed']], inhalt: { [`main:${LISTE}`]: W } }).ja, false, 'gelöschte Liste der Webseite')
  const ALT = 'tools/mutationen/alt.json'
  assert.equal(frage({ dateien: [[LISTE, 'renamed', ALT]], inhalt: { [`main:${ALT}`]: E, [`${KOPF}:${LISTE}`]: E } }).ja, true)
  assert.equal(frage({ dateien: [[LISTE, 'renamed', ALT]], inhalt: { [`main:${ALT}`]: W, [`${KOPF}:${LISTE}`]: E } }).ja, false)
  assert.match(nurErweiterungPr(() => { throw new Error('HTTP 503') }, 'o/r', 900001).grund, /^nicht lesbar: HTTP 503/)
})

test('Handweg (zugSperre): PR auf main nur mit reiner Erweiterung frei, nie aus einem Fork', () => {
  const pr = { number: 900001, baseRefName: 'main', headRefName: 'fix/x', headRefOid: KOPF, isCrossRepository: false, author: { login: 'mensch' }, labels: [] }
  const mit = (dateien, extra = {}) => zugSperre({ ...pr, ...extra }, (a) => ghPr({ dateien }).gh(a.map((x) => x.replace('{owner}/{repo}', 'o/r'))))
  assert.equal(mit([['extension/a.js']]), null)
  assert.equal(mit([['extension/a.js'], ['web/src/x.ts']]).exit, 5)
  assert.equal(mit([['extension/a.js']], { isCrossRepository: true }).exit, 5)
  assert.equal(mit([['extension/a.js']], { headRefOid: 'b'.repeat(40) }).exit, 5, 'anderer Kopf als geprüft')
})

const listenPr = (extra = {}) => ({ nummer: 900001, kopf: KOPF, basis: 'main', zugAktiv: true, entwurf: false, fremd: false, zweig: 'fix/x', labels: [], offen: true, geaenderteDateien: 1, reviewDecision: 'APPROVED', mergeStateStatus: 'CLEAN', ...extra })

test('Nacht-Merger: gelesen wird nur, wenn es entscheidet', () => {
  const frage = (extra, dateien = [['extension/a.js']]) => {
    const { gh, aufrufe } = ghPr({ dateien })
    return { feld: nurErweiterungFeld(gh, 'o/r', listenPr(extra)), abrufe: aufrufe.length }
  }
  assert.deepEqual(frage({}), { feld: { nurErweiterung: { ja: true, grund: '1 Dateien' } }, abrufe: 2 })
  assert.equal(frage({}, [['web/src/x.ts']]).feld.nurErweiterung.ja, false)
  assert.equal(frage({ kopf: 'b'.repeat(40) }).feld.nurErweiterung.ja, false)
  for (const extra of [{ basis: 'zug' }, { basis: 'fix/stapel' }, { entwurf: true }, { fremd: true }, { zweig: 'daten/x' }, { zweig: 'zug-fahrt' }, { labels: ['ausnahme'] }, { zugAktiv: false }]) assert.deepEqual(frage(extra), { feld: {}, abrufe: 0 }, JSON.stringify(extra))
})

test('Nacht-Merger: die Liste der offenen PRs trägt die Antwort', () => {
  const { gh } = ghPr({ dateien: [['extension/a.js']] })
  const roh = { number: 900001, title: 'T', headRefOid: KOPF, headRefName: 'fix/x', baseRefName: 'main', labels: [], isDraft: false, createdAt: '2026-12-28T10:00:00Z', reviewDecision: 'APPROVED', mergeStateStatus: 'CLEAN', changedFiles: 1, isCrossRepository: false }
  const welt = (extra) => echteWelt({ gh: (a) => (a[0] === 'pr' ? JSON.stringify([{ ...roh, ...extra }]) : gh(a)), repo: 'o/r', zeileAus: () => {}, zugAktiv: () => true })
  assert.equal(vorabGrund(welt({}).offene()[0]), null)
  assert.match(vorabGrund(welt({ isCrossRepository: true }).offene()[0]), /^Basis main/)
})

test('Nacht-Merger: ohne Label nur reine Erweiterung; Review, Kette und Prüfer bleiben Pflicht', () => {
  const ja = { nurErweiterung: { ja: true, grund: '1 Dateien' } }
  assert.equal(vorabGrund(listenPr(ja)), null)
  assert.match(vorabGrund(listenPr({ nurErweiterung: { ja: false, grund: 'web/src/x.ts gehört nicht zur Erweiterung' } })), /^Basis main: .* mit Label ausnahme \(nicht nur Erweiterung: web\/src\/x\.ts gehört nicht zur Erweiterung\)$/)
  assert.match(vorabGrund(listenPr()), /^Basis main: .* mit Label ausnahme$/)
  assert.match(vorabGrund(listenPr({ ...ja, fremd: true })), /^Basis main/)
  assert.match(vorabGrund(listenPr({ ...ja, basis: 'fix/stapel' })), /^Basis fix\/stapel/)
  assert.equal(vorabGrund(listenPr({ ...ja, reviewDecision: 'REVIEW_REQUIRED' })), 'Review-Stand REVIEW_REQUIRED, nicht APPROVED')
  const kette = (conclusion) => [{ name: 'PR-Prüfkette', status: 'COMPLETED', conclusion, startedAt: '2026-12-28T10:00:00Z' }]
  const ok = [{ login: 'github-actions[bot]', at: '2026-12-28T11:00:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**` }]
  const voll = (extra) => kandidat(listenPr({ ...ja, stufe: 1, pfade: ['extension/a.js'], checks: kette('SUCCESS'), kommentare: ok, ...extra }))
  assert.equal(voll({}).kandidat, true)
  assert.match(voll({ checks: kette('FAILURE') }).grund, /Check rot: PR-Prüfkette/)
  assert.match(voll({ kommentare: [] }).grund, /kein Prüfer-Urteil/)
})
