// Ausnahme-Tor des Sammelzugs (tools/zug-tor.mjs): Regel rein, Abrufe über eine Attrappe, Ereignisdatei im Wegwerf-Ordner.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { AUSNAHME_LABEL, DATEN_BOT, labelsVon, mitWiederholung, schalterAufMain, torHilfe, torLauf, torUrteil } from './zug-tor.mjs'

const REPO = 'eigner/repo'
const nie = (was) => () => {
  throw new Error(`${was} darf nicht abgerufen werden`)
}
const pr = (x) => ({ basis: 'main', kopf: 'fix/x', kopfRepo: REPO, repo: REPO, autor: 'mensch', aktiv: () => true, labels: () => [], nurErweiterung: () => ({ ja: false, grund: 'web/src/x.ts gehört nicht zur Erweiterung' }), ...x })

// Regel
assert.deepEqual(torUrteil(pr({ basis: '' })), { frei: false, grund: 'Basis des PR unbekannt (GITHUB_BASE_REF fehlt)' })
assert.deepEqual(torUrteil(pr({ basis: undefined, aktiv: nie('Schalter') })).frei, false)
assert.deepEqual(torUrteil(pr({ basis: 'zug', aktiv: nie('Schalter'), labels: nie('Labels') })), { frei: true, grund: 'Basis zug' })
assert.deepEqual(torUrteil(pr({ basis: 'fix/stapel', aktiv: nie('Schalter') })), { frei: true, grund: 'Basis fix/stapel' })
assert.deepEqual(torUrteil(pr({ aktiv: () => false, labels: nie('Labels') })), { frei: true, grund: 'Sammelzug aus' })
// Fahrt: Kopf, Repo und Autor (Prüfer A3, PR 5628); der Autor ist der Login, den GitHub für github.token ins Ereignis schreibt.
const FAHRT = 'github-actions[bot]'
assert.deepEqual(torUrteil(pr({ kopf: 'zug-fahrt', autor: FAHRT, aktiv: nie('Schalter'), labels: nie('Labels') })), { frei: true, grund: 'Zugfahrt (zug-fahrt)' })
assert.deepEqual(torUrteil(pr({ kopf: 'zug-probe', autor: FAHRT, labels: nie('Labels') })), { frei: true, grund: 'Zugfahrt (zug-probe)' })
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt', autor: FAHRT, kopfRepo: 'fremd/repo' })).frei, false, 'Fahrt-Kopf aus einem Fork ist keine Fahrt')
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt-2', autor: FAHRT })).frei, false, 'nur genau die Fahrt-Köpfe')
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt' })).frei, false, 'selbst gepushter Fahrt-Kopf mit PR einer Person ist keine Fahrt')
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt', autor: DATEN_BOT })).frei, true, 'Daten-Bot bleibt frei, auch auf einem Fahrt-Kopf (eigene Regel)')
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt', autor: 'github-actions' })).frei, false, 'Fahrt-Autor nur mit [bot]')
assert.equal(torUrteil(pr({ kopf: 'zug-fahrt', autor: 'mensch', labels: () => ['ausnahme'] })).frei, true, 'Person mit Label ausnahme: frei über das Label')
assert.deepEqual(torUrteil(pr({ autor: DATEN_BOT, labels: nie('Labels') })), { frei: true, grund: 'Daten-Bot' })
assert.equal(torUrteil(pr({ autor: 'anime-kalender-daten' })).frei, false, 'Bot nur mit [bot]')
assert.deepEqual(torUrteil(pr({ labels: () => ['bug', AUSNAHME_LABEL, 'nachpruefung-offen'] })), { frei: true, grund: 'Label ausnahme' })
assert.equal(torUrteil(pr({ labels: () => ['Ausnahme', 'ausnahmen'] })).frei, false, 'Label genau „ausnahme“')
const rot = torUrteil(pr({ labels: () => ['bug'] }))
assert.equal(rot.frei, false)
assert.match(rot.grund, /Ausfall, falsche Daten live, Sicherheit/)
assert.equal(AUSNAHME_LABEL, 'ausnahme')
// Nur Erweiterung (28.12.2026): frei ohne Label, aber nie aus einem Fork; gefragt wird erst, wenn sonst nichts frei gibt
const ERW = () => ({ ja: true, grund: '3 Dateien' })
assert.deepEqual(torUrteil(pr({ nurErweiterung: ERW })), { frei: true, grund: 'nur Erweiterung (3 Dateien)' })
assert.deepEqual(torUrteil(pr({ nurErweiterung: ERW, kopfRepo: 'fremd/repo' })).frei, false, 'reine Erweiterung aus einem Fork: gesperrt')
assert.match(torUrteil(pr({ nurErweiterung: nie('Dateiliste'), kopfRepo: undefined })).grund, /hier nicht: Kopf nicht aus diesem Repo/, 'gelöschter Fork: gesperrt, ohne Abruf')
assert.match(rot.grund, /\(hier nicht: web\/src\/x\.ts gehört nicht zur Erweiterung\)$/)
for (const x of [{ basis: 'zug' }, { aktiv: () => false }, { autor: DATEN_BOT }, { labels: () => ['ausnahme'] }]) assert.equal(torUrteil(pr({ ...x, nurErweiterung: nie('Dateiliste') })).frei, true)

// Hilfe nennt beide Wege mit der PR-Nummer
assert.deepEqual(torHilfe(900001), [
  'Normaler PR: gh pr edit 900001 --base zug, dann einen Commit pushen.',
  'Ausnahme (Ausfall, falsche Daten live, Sicherheit): gh pr edit 900001 --add-label ausnahme, dann den Job „PR-Prüfkette“ neu starten.',
])

// Eine Wiederholung, dann geht der Fehler weiter
{
  const aufrufe = []
  const einmalKaputt = (args) => {
    aufrufe.push(args)
    if (aufrufe.length === 1) throw new Error('HTTP 502')
    return 'ok'
  }
  assert.equal(mitWiederholung(einmalKaputt, ['a']), 'ok')
  assert.equal(aufrufe.length, 2)
  let n = 0
  assert.throws(() => mitWiederholung(() => { n += 1; throw new Error(`Fehler ${n}`) }, ['a']), /Fehler 2/)
  assert.equal(n, 2)
  let m = 0
  assert.equal(mitWiederholung(() => { m += 1; return 'gleich' }, ['a']), 'gleich')
  assert.equal(m, 1, 'gelungener Abruf wird nicht wiederholt')
}

// Abrufe: Pfad, Argumente, Dekodierung
{
  const gesehen = []
  const lesen = (antwort) => (args) => {
    gesehen.push(args.join(' '))
    return antwort
  }
  const b64 = (t) => Buffer.from(t).toString('base64')
  assert.equal(schalterAufMain(lesen(`${b64('{ "aktiv": true }\n')}\n`), REPO), true)
  assert.equal(schalterAufMain(lesen(b64('{ "aktiv": false }')), REPO), false)
  assert.equal(schalterAufMain(lesen(b64('{ "aktiv": "true" }')), REPO), false, 'nur echtes true')
  assert.equal(gesehen[0], 'api repos/eigner/repo/contents/tools/zug-aktiv.json?ref=main --jq .content')
  assert.deepEqual(labelsVon(lesen('["bug","ausnahme"]'), REPO, 900002), ['bug', 'ausnahme'])
  assert.equal(gesehen.at(-1), 'api repos/eigner/repo/pulls/900002 --jq [.labels[].name]')
}

// Ganzer Lauf mit Ereignisdatei
const werk = fs.mkdtempSync(path.join(os.tmpdir(), 'zug-tor-'))
try {
  const ereignis = (inhalt) => {
    const datei = path.join(werk, `ereignis-${Math.random().toString(36).slice(2)}.json`)
    fs.writeFileSync(datei, JSON.stringify(inhalt))
    return datei
  }
  const prEreignis = (x = {}) => ({ pull_request: { number: 900003, user: { login: 'mensch' }, head: { repo: { full_name: REPO } }, ...x } })
  const env = (x) => ({ GITHUB_BASE_REF: 'main', GITHUB_HEAD_REF: 'fix/x', GITHUB_REPOSITORY: REPO, GITHUB_EVENT_PATH: ereignis(prEreignis()), ...x })
  const welt = (schalter, labels, dateien = ['extension/amazon.js', 'web/src/x.ts']) => {
    const aufrufe = []
    const lesen = (args) => {
      aufrufe.push(args[1])
      if (args[1].includes('/contents/')) {
        if (schalter instanceof Error) throw schalter
        return Buffer.from(JSON.stringify({ aktiv: schalter })).toString('base64')
      }
      if (args[1].includes('/files?')) return dateien.map((d) => JSON.stringify(typeof d === 'string' ? { name: d, vorher: null, status: 'modified' } : d)).join('\n')
      if (args[3].startsWith('{kopf')) return JSON.stringify({ kopf: 'a'.repeat(40), basis: 'main', zahl: dateien.length })
      if (labels instanceof Error) throw labels
      return JSON.stringify(labels)
    }
    return { lesen, aufrufe }
  }
  const lauf = (e, w) => {
    const zeilen = []
    const code = torLauf(e, (z) => zeilen.push(z), w.lesen)
    return { code, zeilen }
  }

  const ohneLabel = welt(true, ['bug'])
  const r1 = lauf(env(), ohneLabel)
  assert.equal(r1.code, 1)
  assert.equal(r1.zeilen[0], 'zug-tor: rot – Basis main ist bei gelegtem Sammelzug nur für Ausnahmen offen (Ausfall, falsche Daten live, Sicherheit) und für PRs, die nur die Erweiterung ändern (hier nicht: web/src/x.ts gehört nicht zur Erweiterung)')
  assert.equal(r1.zeilen[1], '  Normaler PR: gh pr edit 900003 --base zug, dann einen Commit pushen.')
  assert.match(r1.zeilen[2], /--add-label ausnahme/)
  assert.deepEqual(ohneLabel.aufrufe, ['repos/eigner/repo/contents/tools/zug-aktiv.json?ref=main', 'repos/eigner/repo/pulls/900003', 'repos/eigner/repo/pulls/900003', 'repos/eigner/repo/pulls/900003/files?per_page=100'])

  // Nur Erweiterung: frei ohne Label; daneben eine Datei aus web/ oder pipeline/, ein umbenannter Pfad, ein Fork, eine leere Liste: gesperrt
  const erw = ['extension/amazon.js', 'extension/box.js']
  assert.deepEqual(lauf(env(), welt(true, [], erw)), { code: 0, zeilen: ['zug-tor: frei – nur Erweiterung (2 Dateien)'] })
  for (const [name, dateien] of [['web', [...erw, 'web/src/x.ts']], ['pipeline', [...erw, 'pipeline/build.ts']], ['aus web/ umbenannt', [{ name: 'extension/x.js', vorher: 'web/src/x.js', status: 'renamed' }]], ['nach web/ umbenannt', [{ name: 'web/src/x.js', vorher: 'extension/x.js', status: 'renamed' }]], ['leer', []]]) {
    assert.equal(lauf(env(), welt(true, [], dateien)).code, 1, `${name}: gesperrt`)
  }
  assert.equal(lauf(env({ GITHUB_EVENT_PATH: ereignis(prEreignis({ head: { repo: { full_name: 'fremd/repo' } } })) }), welt(true, [], erw)).code, 1, 'Fork: gesperrt')

  const r2 = lauf(env(), welt(true, ['ausnahme']))
  assert.deepEqual(r2, { code: 0, zeilen: ['zug-tor: frei – Label ausnahme'] })

  const zugWelt = welt(true, [])
  assert.deepEqual(lauf(env({ GITHUB_BASE_REF: 'zug' }), zugWelt), { code: 0, zeilen: ['zug-tor: frei – Basis zug'] })
  assert.deepEqual(zugWelt.aufrufe, [], 'Basis zug fragt nichts ab')

  assert.deepEqual(lauf(env(), welt(false, new Error('nie'))), { code: 0, zeilen: ['zug-tor: frei – Sammelzug aus'] })
  const fahrtEreignis = (x = {}) => ereignis(prEreignis({ user: { login: FAHRT }, ...x }))
  assert.deepEqual(lauf(env({ GITHUB_HEAD_REF: 'zug-fahrt', GITHUB_EVENT_PATH: fahrtEreignis() }), welt(true, new Error('nie'))), { code: 0, zeilen: ['zug-tor: frei – Zugfahrt (zug-fahrt)'] })
  const selbst = lauf(env({ GITHUB_HEAD_REF: 'zug-fahrt' }), welt(true, []))
  assert.equal(selbst.code, 1, 'selbst gepushter Fahrt-Kopf, PR von einer Person, ohne Label: rot')
  assert.match(selbst.zeilen[0], /^zug-tor: rot – Basis main ist bei gelegtem Sammelzug nur für Ausnahmen offen/)
  const fork = lauf(env({ GITHUB_HEAD_REF: 'zug-fahrt', GITHUB_EVENT_PATH: fahrtEreignis({ head: { repo: { full_name: 'fremd/repo' } } }) }), welt(true, []))
  assert.equal(fork.code, 1, 'Fahrt-Kopf aus Fork: rot')
  assert.equal(lauf(env({ GITHUB_EVENT_PATH: ereignis(prEreignis({ user: { login: DATEN_BOT } })) }), welt(true, new Error('nie'))).code, 0)

  // Fehler: rot mit erster Fehlerzeile
  const kaputt = new Error('Command failed')
  kaputt.stderr = 'HTTP 403: Resource not accessible by integration\nzweite Zeile'
  assert.deepEqual(lauf(env(), welt(kaputt, [])), { code: 1, zeilen: ['zug-tor: rot – nicht lesbar: HTTP 403: Resource not accessible by integration'] })
  assert.deepEqual(lauf(env(), welt(true, kaputt)).code, 1, 'Labels unlesbar: rot')
  const ohneDatei = welt(true, ['ausnahme'])
  assert.match(lauf(env({ GITHUB_EVENT_PATH: path.join(werk, 'fehlt.json') }), ohneDatei).zeilen[0], /^zug-tor: rot – nicht lesbar: Ereignis: ENOENT/)
  assert.deepEqual(ohneDatei.aufrufe, [], 'fehlendes Ereignis: rot vor jedem Abruf')
  assert.match(lauf(env({ GITHUB_EVENT_PATH: undefined }), welt(true, ['ausnahme'])).zeilen[0], /^zug-tor: rot – nicht lesbar: Ereignis: /)
  assert.deepEqual(lauf(env({ GITHUB_EVENT_PATH: ereignis({ push: {} }) }), welt(true, ['ausnahme'])), { code: 1, zeilen: ['zug-tor: rot – nicht lesbar: Ereignis: kein pull_request im Ereignis'] })
  assert.deepEqual(lauf(env({ GITHUB_BASE_REF: '', GITHUB_EVENT_PATH: undefined }), welt(true, ['ausnahme'])), { code: 1, zeilen: ['zug-tor: rot – Basis des PR unbekannt (GITHUB_BASE_REF fehlt)'] }, 'ohne Basis rot, ohne Hilfe')
  assert.deepEqual(lauf(env({ GITHUB_BASE_REF: 'zug', GITHUB_EVENT_PATH: undefined }), welt(true, [])), { code: 0, zeilen: ['zug-tor: frei – Basis zug'] }, 'Basis zug braucht kein Ereignis')
} finally {
  fs.rmSync(werk, { recursive: true, force: true })
}

console.log('zug-tor.test: Regel, Hilfe, Wiederholung, Abrufe und Lauf mit Ereignisdatei ok')
