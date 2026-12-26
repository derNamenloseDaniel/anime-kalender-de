// Test für tools/mutationsprobe-pr.mjs (Mutationsprobe bei Prüfstufe 2): reine Entscheidungen, Start und Warten
// über eine gh-Attrappe mit fester Uhr, und der Kreislauf Start -> Warten -> Datei für den Prüfer.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { legeGhAttrappe } from './gh-attrappe.mjs'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { baueBericht, findeLauf, geaenderteListen, starte, urteilListe, warte, zustandText } from './mutationsprobe-pr.mjs'
import { neuesterFertiger } from './mutationsprobe-vorhanden.mjs'

const KOPF = 'c'.repeat(40)
const ALT = 'd'.repeat(40)
const L1 = 'tools/mutationen/eins.json'
const L2 = 'tools/mutationen/zwei.json'
const mit = JSON.stringify([{ name: 'a', tests: ['t'], aenderungen: [{ datei: 'x', suche: 'a', ersetze: 'b' }] }, { name: 'Kontrolle', aenderungen: [] }])
const ohne = JSON.stringify([{ name: 'a', tests: ['t'] }, { name: 'b' }])

// --- Entscheidungen ---
assert.deepEqual(geaenderteListen([
  { filename: L1, status: 'modified' }, { filename: L2, status: 'added' }, { filename: 'tools/mutationen/weg.json', status: 'removed' },
  { filename: 'tools/mutationen/unter/x.json', status: 'added' }, { filename: 'tools/mutationen/x.md', status: 'added' }, { filename: 'tools/mutationen/a b.json', status: 'added' },
  { filename: 'tools/andere.json', status: 'added' },
]), [L1, L2])

assert.deepEqual(urteilListe(mit), { laufbar: true, grund: '' }, 'Kontrolle ohne tests zählt nicht')
assert.equal(urteilListe(ohne).laufbar, false)
assert.match(urteilListe(ohne).grund, /^1 von 2 Mutanten ohne eigenes „tests“/)
assert.equal(urteilListe(JSON.stringify([{ name: 'a', tests: [] }])).laufbar, false, 'leeres tests zählt nicht')
assert.equal(urteilListe(JSON.stringify([{ name: 'Kontrolle', aenderungen: [] }])).grund, 'keine Mutanten')
assert.equal(urteilListe('[]').grund, 'keine Mutanten')
assert.equal(urteilListe('{').grund, 'Liste nicht lesbar (kein JSON)')
assert.equal(urteilListe('{}').grund, 'Liste ist kein Array')

const lauf = (id, titel, extra = {}) => ({ databaseId: id, displayTitle: titel, status: 'completed', conclusion: 'success', createdAt: `2026-11-12T10:0${id}:00Z`, url: `u${id}`, ...extra })
assert.equal(findeLauf([lauf(1, `Mutationsprobe ${L1} @ ${KOPF}`), lauf(3, `Mutationsprobe ${L1} @ ${KOPF}`), lauf(2, `Mutationsprobe ${L1} @ ${KOPF}`)], KOPF, L1, 0).databaseId, 3, 'neuester')
assert.equal(findeLauf([lauf(1, `Mutationsprobe ${L1} @ ${ALT}`)], KOPF, L1, 0), null, 'anderer Kopf zählt nicht')
assert.equal(findeLauf([lauf(1, `Mutationsprobe ${L2} @ ${KOPF}`)], KOPF, L1, 0), null, 'andere Liste zählt nicht')
assert.equal(findeLauf([lauf(1, `Mutationsprobe ${L2} @ ${KOPF}`)], KOPF, L2, 0).databaseId, 1, 'die zweite Liste wird gefunden')

// Übernommen wird nur der neueste fertige Lauf mit Urteil: kein Aussuchen eines älteren grünen, kein laufender, kein abgebrochener.
{
  const zuL1 = (id, extra) => lauf(id, `Mutationsprobe ${L1} @ ${KOPF}`, extra)
  const laeufe = [zuL1(1), zuL1(3, { conclusion: 'failure' }), zuL1(2), zuL1(5, { status: 'in_progress', conclusion: '' }), zuL1(4, { conclusion: 'cancelled' }), lauf(6, `Mutationsprobe ${L2} @ ${KOPF}`), lauf(7, `Mutationsprobe ${L1} @ ${ALT}`)]
  assert.equal(neuesterFertiger(laeufe, KOPF, L1).databaseId, 3, 'der neueste mit Urteil, auch wenn er rot ist')
  assert.equal(neuesterFertiger(laeufe, ALT, L2), null)
}

// A3: ein alter, fertiger Lauf mit gleichem Titel (Rerun, zweiter Prüferlauf) ist keine Antwort auf den Dispatch von jetzt.
{
  const titel = `Mutationsprobe ${L1} @ ${KOPF}`
  const seit = Date.parse('2026-11-12T10:30:00Z')
  const alt = lauf(1, titel, { createdAt: '2026-11-12T09:00:00Z' })
  const neu = lauf(2, titel, { createdAt: '2026-11-12T10:30:20Z', status: 'in_progress', conclusion: '' })
  assert.equal(findeLauf([alt, neu], KOPF, L1, seit).databaseId, 2, 'alter fertiger und neuer laufender Lauf: der neue')
  assert.equal(findeLauf([alt], KOPF, L1, seit), null, 'nur der alte, fertige Lauf: noch keine Antwort (nicht „grün“ aus dem Altlauf)')
  assert.equal(findeLauf([lauf(3, titel, { createdAt: '2026-11-12T10:29:50Z' })], KOPF, L1, seit).databaseId, 3, 'genau 10 s vor dem Start (Uhrabweichung) zählt noch')
  assert.equal(findeLauf([lauf(3, titel, { createdAt: '2026-11-12T10:29:49.999Z' })], KOPF, L1, seit), null, 'eine Millisekunde früher nicht mehr')
}

assert.match(zustandText(null), /^nicht beurteilt: Lauf nicht gefunden/)
assert.match(zustandText({ status: 'in_progress' }), /^nicht beurteilt: Lauf läuft noch \(in_progress\)/)
assert.match(zustandText({ status: 'completed', conclusion: 'success' }), /^alle Mutanten rot/)
// Lauf grün, aber der Läufer hat Mutanten übersprungen (Mod-Listen ohne claude im Runner, PR 6854): nie „alle Mutanten rot“.
const UEBERSPRUNGEN = '| Nr | Mutant |\n\n**Übersprungen: 2** (claude fehlt im PATH): nicht geprüft, nicht bestanden.\n\n| 1 | a | rot |'
assert.match(zustandText({ status: 'completed', conclusion: 'success' }, UEBERSPRUNGEN), /^nicht beurteilt: Lauf grün, aber 2 Mutanten übersprungen \(claude fehlt im PATH\)/)
assert.ok(!zustandText({ status: 'completed', conclusion: 'success' }, UEBERSPRUNGEN).startsWith('alle Mutanten rot'))
assert.match(zustandText({ status: 'completed', conclusion: 'success' }, '**Übersprungen: 17** (x)'), /aber 17 Mutanten übersprungen/, 'mehrstellige Zahl')
assert.match(zustandText({ status: 'completed', conclusion: 'success' }, '**Übersprungen: 0** (x)'), /^alle Mutanten rot/, 'null übersprungen ist nichts übersprungen')
assert.match(zustandText({ status: 'completed', conclusion: 'success' }, '| 1 | Mutant **Übersprungen: 2** | rot |'), /^alle Mutanten rot/, 'nur die Kopfzeile am Zeilenanfang zählt, nicht ein Mutantenname')
assert.match(zustandText({ status: 'completed', conclusion: 'success' }, '| 1 | a | rot |'), /^alle Mutanten rot/, 'Tabelle ohne Übersprungen')
assert.match(zustandText({ status: 'completed', conclusion: 'failure' }, UEBERSPRUNGEN), /^Lauf failure: Überlebende/, 'failure bleibt failure')
assert.match(zustandText({ status: 'completed', conclusion: 'failure' }), /^Lauf failure: Überlebende/)
assert.match(zustandText({ status: 'completed', conclusion: '' }), /^nicht beurteilt: Lauf ohne Ergebnis/)
assert.match(zustandText({ status: 'completed', conclusion: 'cancelled' }), /^nicht beurteilt: Lauf cancelled/, 'A4: ein durch concurrency ersetzter Lauf ist kein Urteil über die Mutanten')
assert.match(zustandText({ status: 'completed', conclusion: 'timed_out' }), /^nicht beurteilt: Lauf timed_out/)

const berichtUebersprungen = baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: lauf(1, 'x'), tabelle: UEBERSPRUNGEN }], uebersprungen: [] })
assert.ok(berichtUebersprungen.includes(`- ${L1}: nicht beurteilt: Lauf grün, aber 2 Mutanten übersprungen`) && !berichtUebersprungen.includes('alle Mutanten rot (Lauf grün)'), `Bericht über die echte Verdrahtung: ${berichtUebersprungen}`)
const bericht = baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: lauf(1, 'x'), tabelle: 'Tabelle\u0001Zeile' }], uebersprungen: [{ liste: L2, grund: 'weil' }] })
assert.ok(bericht.startsWith(`Mutationsprobe zum Kopf ${KOPF}`))
assert.ok(bericht.includes(`- ${L2}: übersprungen, weil`) && bericht.includes(`- ${L1}: alle Mutanten rot (Lauf grün) (u1)`))
assert.ok(bericht.includes('UNVERTRAUENSWÜRDIGE DATEN') && bericht.indexOf('UNVERTRAUENSWÜRDIGE DATEN') < bericht.indexOf('Tabelle Zeile'), 'Tabelle steht hinter dem Hinweis, Steuerzeichen raus')
const lang = baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: lauf(1, 'x'), tabelle: 'x'.repeat(5999) + 'ab' }], uebersprungen: [] })
assert.ok(lang.endsWith(`${'x'.repeat(5999)}a\n`), 'Ergebnistext wird bei genau 6000 Zeichen gekappt')
assert.ok(!baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: null, tabelle: '' }], uebersprungen: [] }).includes('UNVERTRAUENSWÜRDIGE'), 'ohne Tabelle kein Hinweis nötig')

const zeilenRot = (n) => Array.from({ length: n }, (_, i) => `| ${i + 1} | M${i + 1} | a.ts | rot (Exit 1) | t |`).join('\n')
const gekappt = baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: lauf(1, 'x'), tabelle: `${zeilenRot(200)}\n| 201 | Überlebender | a.ts | GRÜN (alle Tests grün) |  |\n| 202 | M202 | a.ts | rot (Exit 1) | t |` }], uebersprungen: [] })
assert.ok(gekappt.includes('| 201 | Überlebender |') && !gekappt.includes('| 202 | M202 |') && !gekappt.includes('| 200 | M200 |'), 'hinter der Kappung bleiben Überlebende sichtbar, rote Zeilen nicht')

const LEER_ZEILE = '- keine Mutantenliste im Diff: Probe nicht gelaufen, keine Aussage über die Tests dieses PR'
assert.ok(baueBericht({ kopf: KOPF, ergebnisse: [], uebersprungen: [] }).includes(`\n${LEER_ZEILE}\n`), 'leerer Lauf nennt, dass keine Aussage vorliegt')
assert.ok(!baueBericht({ kopf: KOPF, ergebnisse: [], uebersprungen: [{ liste: L2, grund: 'weil' }] }).includes('keine Mutantenliste'), 'übersprungene Liste ist nicht „keine Liste“')
assert.ok(!baueBericht({ kopf: KOPF, ergebnisse: [{ liste: L1, lauf: null, tabelle: '' }], uebersprungen: [] }).includes('keine Mutantenliste'), 'gestartete Liste ist nicht „keine Liste“')
assert.ok(!baueBericht({ kopf: KOPF, ergebnisse: [], uebersprungen: [], fehler: 'HTTP 502' }).includes('keine Mutantenliste'), 'Abruffehler ist nicht „keine Liste“')

// --- Start und Warten mit Attrappe ---
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutprobe-pr-'))
try {
  const dateien = (namen) => JSON.stringify(namen.map(([filename, status]) => ({ filename, status }))) + '\n'
  const baueGh = ({ listen, inhalte, laeufe = () => [], kaputt = {}, ausfaelle = {} }) => {
    const aufrufe = []
    const gh = (args) => {
      aufrufe.push(args)
      if (args[0] === 'api' && args.some((a) => a.includes('/pulls/12/files'))) {
        if (ausfaelle.dateiliste-- > 0) throw new Error('HTTP 502 Dateiliste')
        return listen
      }
      if (args[0] === 'api') {
        const pfad = args.at(-1).replace(/^repos\/o\/r\/contents\//, '').replace(/\?ref=.*/, '')
        if (ausfaelle.inhalt-- > 0) throw new Error('HTTP 502 Inhalt')
        if (kaputt[pfad]) throw new Error(`HTTP 404 ${pfad}\nzweite Zeile`)
        return inhalte[pfad]
      }
      if (args[0] === 'workflow') {
        if (kaputt.dispatch === args.find((a) => a.startsWith('liste='))) throw new Error('HTTP 422')
        return ''
      }
      // Mehr als ein Lauf je Kopf und Liste liegt in den letzten 60: bei kleinerem Limit fände der Prüfer nichts.
      if (args[0] === 'run' && args[1] === 'list' && args[args.indexOf('--limit') + 1] !== '60') return '[]'
      if (args[0] === 'run' && args[1] === 'list') return JSON.stringify(laeufe(aufrufe.filter((a) => a[1] === 'list' && a.includes('60')).length))
      if (args[0] === 'run' && args[1] === 'download') throw new Error('kein Artefakt')
      throw new Error(`unerwartet ${args}`)
    }
    return { gh, aufrufe }
  }
  const pausen = []
  const stuetz = { pr: '12', kopf: KOPF, zweig: 'fix/x', repo: 'o/r', jetzt: () => 1000, pause: (ms) => pausen.push(ms) }

  // zwei Listen laufbar, eine ohne tests, eine gelöscht, eine nicht abrufbar, eine Fremddatei
  {
    const o = path.join(dir, 'start1')
    const { gh, aufrufe } = baueGh({
      listen: dateien([[L1, 'modified'], [L2, 'added'], ['tools/mutationen/ohne.json', 'added'], ['tools/mutationen/weg.json', 'removed'], ['tools/mutationen/fehlt.json', 'added'], ['tools/x.mjs', 'added']]),
      inhalte: { [L1]: mit, [L2]: mit, 'tools/mutationen/ohne.json': ohne },
      kaputt: { 'tools/mutationen/fehlt.json': true },
    })
    const s = starte({ ...stuetz, ordner: o, gh })
    assert.deepEqual(s.gestartet, [L1, L2])
    assert.deepEqual(s.uebersprungen.map((u) => u.liste), ['tools/mutationen/ohne.json', 'tools/mutationen/fehlt.json'])
    assert.match(s.uebersprungen[1].grund, /^Liste nicht abrufbar \(HTTP 404 tools\/mutationen\/fehlt\.json\)$/, 'nur die erste Fehlerzeile')
    const dispatch = aufrufe.filter((a) => a[0] === 'workflow')
    assert.deepEqual(dispatch[0], ['workflow', 'run', 'mutationsprobe.yml', '--repo', 'o/r', '--ref', 'main', '-f', 'zweig=fix/x', '-f', `kopf=${KOPF}`, '-f', `liste=${L1}`])
    assert.ok(dispatch.every((a) => !a.some((x) => x.startsWith('pr='))), 'A5: der Prüfer-Dispatch trägt kein pr= (sonst postet mutationsprobe.yml einen zweiten Kommentar am PR)')
    assert.equal(dispatch.length, 2)
    assert.ok(aufrufe.filter((a) => a[0] === 'api' && a[3]?.includes('contents')).every((a) => a.at(-1).endsWith(`?ref=${KOPF}`)), 'Liste wird am Kopf gelesen, nicht am Zweig')
    assert.equal(JSON.parse(fs.readFileSync(path.join(o, 'mutationsprobe-start.json'), 'utf8')).t0, 1000)
    assert.equal(starte({ ...stuetz, ordner: path.join(dir, 'start-ref'), gh, ref: 'feat/y' }) && aufrufe.filter((a) => a[0] === 'workflow').at(-1)[6], 'feat/y', 'ref ist einstellbar')
  }

  // Obergrenze: fünf starten, der Rest steht mit Grund da; mehrere Seiten der API ("][" zwischen den Seiten)
  {
    const namen = Array.from({ length: 7 }, (_, i) => `tools/mutationen/l${i}.json`)
    const inhalte = Object.fromEntries(namen.map((n) => [n, mit]))
    const seiten = dateien(namen.slice(0, 4).map((n) => [n, 'added'])) + dateien(namen.slice(4).map((n) => [n, 'added']))
    const { gh, aufrufe } = baueGh({ listen: seiten, inhalte })
    const s = starte({ ...stuetz, ordner: path.join(dir, 'start2'), gh })
    assert.equal(s.gestartet.length, 5)
    assert.deepEqual(s.uebersprungen.map((u) => u.liste), namen.slice(5))
    assert.match(s.uebersprungen[0].grund, /^Obergrenze 5 Listen/)
    assert.equal(aufrufe.filter((a) => a[0] === 'workflow').length, 5)
  }

  // Dispatch scheitert (422): übersprungen mit Grund, nächste Liste läuft trotzdem
  {
    const { gh } = baueGh({ listen: dateien([[L1, 'added'], [L2, 'added']]), inhalte: { [L1]: mit, [L2]: mit }, kaputt: { dispatch: `liste=${L1}` } })
    const s = starte({ ...stuetz, ordner: path.join(dir, 'start3'), gh })
    assert.deepEqual(s.gestartet, [L2])
    assert.match(s.uebersprungen[0].grund, /^Lauf nicht gestartet \(HTTP 422\)$/)
  }

  // A7a: ein Aussetzer der API bei Dateiliste oder Listeninhalt wird wiederholt (3 Versuche, Pause 5 s, 10 s); erst dann ist es ein Fehler, und der steht im Bericht
  {
    const z = (ausfaelle) => {
      const { gh, aufrufe } = baueGh({ listen: dateien([[L1, 'added']]), inhalte: { [L1]: mit }, ausfaelle })
      pausen.length = 0
      const s = starte({ ...stuetz, ordner: path.join(dir, 'wdh'), gh })
      return { s, n: aufrufe.filter((a) => a[0] === 'api' && a.some((x) => x.includes('/pulls/12/files'))).length, ni: aufrufe.filter((a) => a[0] === 'api' && a.at(-1).includes('/contents/')).length }
    }
    let r = z({ dateiliste: 1 })
    assert.deepEqual([r.s.gestartet, r.n, pausen, r.s.fehler], [[L1], 2, [5000], ''], 'Dateiliste: ein Aussetzer, zweiter Versuch genügt')
    r = z({ dateiliste: 2 })
    assert.deepEqual([r.s.gestartet, r.n, pausen], [[L1], 3, [5000, 10000]], 'Dateiliste: zwei Aussetzer, dritter Versuch genügt')
    r = z({ dateiliste: 3 })
    assert.deepEqual([r.s.gestartet, r.n, pausen], [[], 3, [5000, 10000]], 'Dateiliste: drei Aussetzer, kein Start, keine vierte Anfrage')
    assert.equal(r.s.fehler, 'HTTP 502 Dateiliste')
    assert.match(baueBericht({ kopf: KOPF, ergebnisse: [], uebersprungen: [], fehler: r.s.fehler }), /- Dateiliste des PR nicht lesbar nach 3 Versuchen \(HTTP 502 Dateiliste\): Probe nicht gestartet, nicht beurteilt/)
    r = z({ inhalt: 1 })
    assert.deepEqual([r.s.gestartet, r.ni, pausen], [[L1], 2, [5000]], 'Listeninhalt: ein Aussetzer, zweiter Versuch genügt')
    r = z({ inhalt: 3 })
    assert.deepEqual([r.s.gestartet, r.ni, r.s.uebersprungen.map((u) => u.grund)], [[], 3, ['Liste nicht abrufbar (HTTP 502 Inhalt)']], 'Listeninhalt: drei Aussetzer, übersprungen mit Grund')
    // Kreislauf: der Fehler überlebt den Weg über den Stand bis in die Datei für den Prüfer
    const { gh } = baueGh({ listen: '', inhalte: {}, ausfaelle: { dateiliste: 3 } })
    starte({ ...stuetz, ordner: path.join(dir, 'wdh-kreis'), gh })
    const text = await warte({ ordner: path.join(dir, 'wdh-kreis'), repo: 'o/r', gh, jetzt: () => 1000, schlafen: async () => {}, hole: () => '' })
    assert.match(text, /Dateiliste des PR nicht lesbar/)
    assert.ok(!text.includes('Läufer (tools/mutationslaeufer.mjs)'), 'ohne gestartete Probe kein Läufer-Hinweis')
  }

  // A3 im Kreislauf: nach dem Dispatch liegt ein alter, fertiger Lauf mit gleichem Titel vor; warte wartet auf den neuen und meldet nie „grün“ aus dem Altlauf
  {
    const o = path.join(dir, 'a3')
    const titel = `Mutationsprobe ${L1} @ ${KOPF}`
    const t0 = Date.parse('2026-11-12T10:30:00Z')
    const { gh } = baueGh({
      listen: dateien([[L1, 'added']]),
      inhalte: { [L1]: mit },
      laeufe: (n) => [lauf(1, titel, { createdAt: '2026-11-12T09:00:00Z' }), ...(n >= 2 ? [lauf(2, titel, { createdAt: '2026-11-12T10:30:30Z', conclusion: 'failure' })] : [])],
    })
    starte({ ...stuetz, jetzt: () => t0, ordner: o, gh })
    let jetzt = t0
    let takte = 0
    const text = await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async (ms) => { takte++; jetzt += ms }, hole: (id) => `Tabelle ${id}` })
    assert.equal(takte, 1, 'erster Abruf: nur der Altlauf, also warten; zweiter Abruf: der neue Lauf')
    assert.ok(text.includes('Lauf failure') && text.includes('Tabelle 2') && !text.includes('alle Mutanten rot'), text)
    assert.ok(text.includes('Läufer (tools/mutationslaeufer.mjs) aus main'), 'A2: der Bericht nennt, woher der Läufer stammt')
  }

  // Keine Liste im Diff: nichts gestartet, Stand trotzdem geschrieben, Warten endet sofort ohne gh-Aufruf zu Läufen
  {
    const o = path.join(dir, 'start4')
    const { gh, aufrufe } = baueGh({ listen: dateien([['a.ts', 'modified']]), inhalte: {} })
    starte({ ...stuetz, ordner: o, gh })
    let schlaf = 0
    const text = await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => 1000, schlafen: async () => { schlaf++ }, hole: () => '' })
    assert.equal(schlaf, 0)
    assert.equal(aufrufe.filter((a) => a[0] === 'run').length, 0)
    assert.equal(text, `Mutationsprobe zum Kopf ${KOPF} (Prüfstufe 2, Mutantenliste im Diff)\n${LEER_ZEILE}\n`, 'Fall 3838: keine Liste im Diff nennt es im Bericht')
  }

  // Warten: läuft zweimal, dann fertig; die Tabelle kommt hinter den Hinweis; Datei liegt im Ordner
  {
    const o = path.join(dir, 'warte1')
    const titel = `Mutationsprobe ${L1} @ ${KOPF}`
    const { gh, aufrufe } = baueGh({
      listen: dateien([[L1, 'added']]),
      inhalte: { [L1]: mit },
      laeufe: (n) => [lauf(1, `Mutationsprobe ${L1} @ ${ALT}`, { conclusion: 'failure' }), n < 3 ? lauf(2, titel, { status: 'in_progress', conclusion: '' }) : lauf(2, titel, { conclusion: 'failure' })],
    })
    starte({ ...stuetz, ordner: o, gh })
    let jetzt = 1000
    const schlafe = []
    const text = await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async (ms) => { schlafe.push(ms); jetzt += ms }, hole: (id) => `Tabelle von ${id}` })
    assert.deepEqual(schlafe, [60000, 60000], 'wartet im 60-s-Takt bis zum Ende des Laufs')
    assert.equal(aufrufe.filter((a) => a[0] === 'run' && a.includes('60')).length, 3)
    assert.ok(text.includes(`- ${L1}: Lauf failure`) && text.includes('Tabelle von 2'), text)
    assert.equal(fs.readFileSync(path.join(o, 'mutationsprobe.txt'), 'utf8'), text)
  }

  // Frist: ein Lauf, der nie endet, wird nach genau 480 s (8 Takte) als „läuft noch“ gemeldet; kein Fehler
  {
    const o = path.join(dir, 'warte2')
    const { gh } = baueGh({ listen: dateien([[L1, 'added']]), inhalte: { [L1]: mit }, laeufe: () => [lauf(5, `Mutationsprobe ${L1} @ ${KOPF}`, { status: 'in_progress', conclusion: '' })] })
    starte({ ...stuetz, ordner: o, gh })
    let jetzt = 1000
    let takte = 0
    const text = await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async (ms) => { takte++; jetzt += ms }, hole: () => 'TABELLE' })
    assert.equal(takte, 8)
    assert.match(text, /nicht beurteilt: Lauf läuft noch \(in_progress\)/)
    assert.ok(!text.includes('TABELLE'), 'für einen offenen Lauf wird kein Ergebnis geholt')
    // Kettenlog hat die Frist schon verbraucht (Uhr bei t0 + 480 s): kein Takt mehr, aber ein Urteil aus einer einzigen Abfrage
    takte = 0
    jetzt = 1000 + 480_000
    await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async () => { takte++ }, hole: () => '' })
    assert.equal(takte, 0)
    jetzt = 1000 + 479_999
    await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async () => { takte++; jetzt += 60_000 }, hole: () => '' })
    assert.equal(takte, 1, 'eine Millisekunde vor der Frist gibt es noch einen Takt')
  }

  // Lauf nie gefunden: „nicht beurteilt“, Datei trotzdem da
  {
    const o = path.join(dir, 'warte3')
    const { gh } = baueGh({ listen: dateien([[L1, 'added']]), inhalte: { [L1]: mit }, laeufe: () => [] })
    starte({ ...stuetz, ordner: o, gh })
    let jetzt = 1000
    const text = await warte({ ordner: o, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async (ms) => { jetzt += ms }, hole: () => '' })
    assert.match(text, /nicht beurteilt: Lauf nicht gefunden/)
  }

  // Schon fertige Läufe (PR 8091: Beleg zur Liste über der Obergrenze war für den Prüfer unlesbar). Alles über starte/warte.
  {
    const name = (i) => `tools/mutationen/v${i}.json`
    const MAIN = 'm'.repeat(40)
    const z = (s) => `2026-12-25T02:58:57.6154570Z ${s}`
    // Format aus dem echten Job-Log (Lauf 51713051583).
    const log = ({ test = '', timeout = '300', pruef = '300' } = {}) => ['##[group]Run case "$KOPF"', 'env:', `  TIMEOUT: ${pruef}`, '##[endgroup]', '##[group]Run mkdir -p "$RUNNER_TEMP/mutation"', 'env:', '  LISTE: x', `  TEST: ${test}`, `  TIMEOUT: ${timeout}`, '  ZWEIG: fix/x', '##[endgroup]'].map(z).join('\n')
    const ergebnis = (liste, kopf = KOPF) => `## Mutationsprobe für \`fix/x\` (\`${liste}\`)\n\nÜberlebende: 0 von 1\n\nExit 0 (0 = alle Mutanten rot). Kopf: \`${kopf}\`. Lauf: u.\n\n| 1 | a | rot |\n`
    const alt = (i, extra = {}) => lauf(1, `Mutationsprobe ${name(i)} @ ${KOPF}`, { databaseId: 100 + i, url: `alt${i}`, event: 'workflow_dispatch', headBranch: 'main', headSha: MAIN, createdAt: '2026-11-12T09:00:00Z', ...extra })
    let ordnerNr = 0
    // faelle: je Liste { lauf, laeufe, log, ergebnis, sha, job }; ohne Eintrag gibt es keinen Lauf.
    const probe = async (anzahl, faelle, { listenFehler = '' } = {}) => {
      const fremd = []
      const meldungen = []
      const namen = Array.from({ length: anzahl }, (_, i) => name(i))
      const alle = Object.entries(faelle).flatMap(([i, f]) => f.laeufe ?? [alt(Number(i), f.lauf)])
      const fall = (id) => faelle[(id - 100) % 100]
      const basis = baueGh({ listen: dateien(namen.map((n) => [n, 'added'])), inhalte: Object.fromEntries(namen.map((n) => [n, mit])) })
      const aufrufe = []
      const gh = (args) => {
        aufrufe.push(args)
        const alles = args.join(' ')
        // Die Aufrufe werden im Prüfling abgefangen: ein falsches Repo wird deshalb gesammelt und unten geprüft.
        fremd.push(...args.filter((a) => typeof a !== 'string' || (a.startsWith('repos/') && !a.startsWith('repos/o/r/'))))
        if (args[0] === 'run' && args[1] === 'list' && args.includes('300')) {
          if (listenFehler) throw new Error(listenFehler)
          return JSON.stringify(alle)
        }
        if (args[0] === 'run' && args[1] === 'list') return '[]'
        if (alles.includes('contents/.github/workflows/mutationsprobe.yml')) {
          const ref = args.find((a) => a.startsWith('ref=')).slice(4)
          if (ref === 'main' || ref === MAIN) return 'blob-main\n'
          return ref.startsWith('gleich') ? 'blob-main\n' : 'blob-fremd\n'
        }
        const jobs = /actions\/runs\/(\d+)\/jobs/.exec(alles)
        if (jobs) return `${fall(Number(jobs[1])).job ?? Number(jobs[1]) + 1000}\n`
        const logs = /actions\/jobs\/([^/]*)\/logs/.exec(alles)
        // Auch ein Log zu keinem bekannten Job ist hier gut: nur die Prüfung der Job-Kennung hält solche Läufe auf.
        if (logs) return fall(Number(logs[1]) - 1000)?.log ?? log()
        return basis.gh(args)
      }
      const ordner = path.join(dir, `vorhanden${ordnerNr++}`)
      const hole = (id) => fall(id).ergebnis ?? ergebnis(name((id - 100) % 100))
      const log0 = console.log
      console.log = (z) => meldungen.push(z)
      let s
      try { s = starte({ ...stuetz, ordner, gh, hole }) } finally { console.log = log0 }
      assert.deepEqual(fremd, [], 'jeder Aufruf geht an das geprüfte Repo')
      let schlaf = 0
      let jetzt = 1000
      const text = await warte({ ordner, repo: 'o/r', gh, jetzt: () => jetzt, schlafen: async (ms) => { schlaf++; jetzt += ms }, hole: () => '' })
      return { s, text, schlaf, aufrufe, meldungen, uebernommen: (s.vorhanden ?? []).map((v) => v.liste) }
    }

    // Zwei grüne und ein roter Lauf werden übernommen, auch jenseits der Obergrenze; fünf Plätze bleiben für die anderen.
    {
      const r = await probe(10, { 1: {}, 7: {}, 9: { lauf: { conclusion: 'failure' } } })
      assert.deepEqual(r.uebernommen, [name(1), name(7), name(9)])
      assert.deepEqual(r.s.gestartet, [0, 2, 3, 4, 5].map(name), 'übernommene Läufe belegen keinen Platz')
      assert.deepEqual(r.s.uebersprungen.map((u) => u.liste), [name(6), name(8)])
      assert.equal(r.aufrufe.filter((a) => a[0] === 'workflow').length, 5)
      assert.ok(r.text.includes(`- ${name(7)}: alle Mutanten rot (Lauf grün) (alt7), schon fertiger Lauf zum selben Kopf übernommen`), r.text)
      assert.ok(r.text.includes(`- ${name(9)}: Lauf failure`) && r.text.includes(`### ${name(1)}`) && r.text.includes('| 1 | a | rot |'), r.text)
      assert.equal(r.aufrufe.filter((a) => a[1] === 'list' && a.includes('300')).length, 1, 'die Lauf-Liste wird einmal geholt')
      const suche = r.aufrufe.find((a) => a[1] === 'list' && a.includes('300'))
      assert.equal(suche[suche.indexOf('--branch') + 1], 'main')
    }

    // Nur übernommene Listen: kein Dispatch, kein Warten.
    {
      const r = await probe(2, { 0: {}, 1: {} })
      assert.deepEqual([r.s.gestartet, r.schlaf, r.uebernommen.length], [[], 0, 2])
    }

    // Jede Bedingung allein kippt die Übernahme; je Rolle zwei Glieder. Kein Lauf übernommen heißt: normaler Dispatch.
    const abgelehnt = async (was, a, b) => {
      const r = await probe(2, { 0: a, 1: b })
      assert.deepEqual([r.uebernommen, r.s.gestartet], [[], [name(0), name(1)]], was)
      assert.ok(!r.text.includes('alle Mutanten rot'), `${was}: kein Grün aus dem Altlauf`)
    }
    await abgelehnt('anderer Ref', { lauf: { headBranch: 'fix/x' } }, { lauf: { headBranch: 'v1' } })
    await abgelehnt('anderer Auslöser', { lauf: { event: 'pull_request' } }, { lauf: { event: 'push' } })
    await abgelehnt('andere Workflow-Datei (Tag namens main)', { lauf: { headSha: 'a'.repeat(40) } }, { lauf: { headSha: 'b'.repeat(40) } })
    await abgelehnt('eigener Testbefehl', { log: log({ test: 'true' }) }, { log: log({ test: 'bash faelsche.sh' }) })
    await abgelehnt('Testbefehl mit nachgemachten Zeilen', { log: log({ test: '\n  TIMEOUT: 300\n##[endgroup]\nboese' }) }, { log: log({ test: '\nboese' }) })
    await abgelehnt('anderes Zeitlimit', { log: log({ timeout: '1' }) }, { log: log({ timeout: '3000' }) })
    await abgelehnt('Zeitlimit nur im Prüfschritt anders', { log: log({ pruef: '7' }) }, { log: '' })
    await abgelehnt('Job nicht eindeutig', { job: '' }, { job: '1\n2' })
    await abgelehnt('Ergebnis nennt anderen Kopf', { ergebnis: ergebnis(name(0), ALT) }, { ergebnis: ergebnis(name(1), 'unbekannt') })
    await abgelehnt('Ergebnis nennt andere Liste', { ergebnis: ergebnis(name(1)) }, { ergebnis: '' })
    await abgelehnt('Kopfzeile nur in der Tabelle', { ergebnis: `${ergebnis(name(0), ALT)}| Exit 0. Kopf: \`${KOPF}\`. |\n` }, { ergebnis: `## x (\`${name(1)}\`)\nExit 0. Kopf: \`${KOPF}\`.\n` })
    await abgelehnt('noch nicht fertig', { lauf: { status: 'in_progress', conclusion: 'success' } }, { lauf: { status: 'queued', conclusion: 'success' } })
    await abgelehnt('ohne Urteil', { lauf: { conclusion: 'cancelled' } }, { lauf: { conclusion: 'timed_out' } })
    await abgelehnt('anderer Kopf oder andere Liste im Titel', { lauf: { displayTitle: `Mutationsprobe ${name(0)} @ ${ALT}` } }, { lauf: { displayTitle: `Mutationsprobe ${name(0)} @ ${KOPF}` } })

    // Das Schrittlog nennt Lauf, Liste und Grund; übernommene Läufe werden nicht gemeldet.
    {
      const r = await probe(3, { 0: { lauf: { headBranch: 'v1' } }, 1: {}, 2: { ergebnis: '' } })
      assert.deepEqual(r.meldungen, [
        `mutationsprobe-pr: Lauf 100 zu ${name(0)} nicht übernommen: nicht per Hand oder Werkzeug auf main gestartet`,
        `mutationsprobe-pr: Lauf 102 zu ${name(2)} nicht übernommen: Ergebnis fehlt oder nennt Liste und Kopf nicht`,
      ])
    }

    // Nur der neueste fertige Lauf zählt: ist er nicht belegt, wird kein älterer grüner hervorgeholt.
    {
      const spaet = { createdAt: '2026-11-12T09:30:00Z' }
      const r = await probe(2, {
        0: { laeufe: [alt(0), alt(0, { ...spaet, databaseId: 200, headBranch: 'fix/x' }), alt(0, { createdAt: '2026-11-12T08:00:00Z' })] },
        1: { laeufe: [alt(1), alt(1, { ...spaet, conclusion: 'failure', url: 'neu' }), alt(1, { createdAt: '2026-11-12T09:45:00Z', conclusion: 'cancelled' })] },
      })
      assert.deepEqual(r.uebernommen, [name(1)])
      assert.ok(r.text.includes(`- ${name(1)}: Lauf failure`) && r.text.includes('(neu), schon fertiger'), r.text)
    }

    // Ohne eigene `hole`-Funktion (so ruft main auf) kommt das Ergebnis aus dem Artefakt des Laufs, je Lauf in eigenem Ordner.
    {
      const basis = baueGh({ listen: dateien([[name(0), 'added'], [name(1), 'added']]), inhalte: { [name(0)]: mit, [name(1)]: mit } })
      const downloads = []
      const gh = (args) => {
        const alles = args.join(' ')
        // Jeder Aufruf der Übernahme geht an das geprüfte Repo.
        if (args[1] === 'list') { assert.equal(args[args.indexOf('--repo') + 1], 'o/r'); return JSON.stringify([alt(0), alt(1)]) }
        if (alles.includes('mutationsprobe.yml') && args[1] === '--method') assert.ok(alles.includes(' repos/o/r/contents/'), alles)
        if (args[1] === 'download') {
          downloads.push(args.slice(2))
          const ziel = args[args.indexOf('-D') + 1]
          fs.mkdirSync(ziel)
          fs.writeFileSync(path.join(ziel, 'ergebnis.md'), ergebnis(name(Number(args[2]) - 100)))
          return ''
        }
        if (alles.includes('mutationsprobe.yml') && args[1] === '--method') return 'blob-main'
        if (/\/runs\/\d+\/jobs/.test(alles)) return '1'
        if (/\/logs$/.test(alles)) return log()
        return basis.gh(args)
      }
      const ordner = path.join(dir, 'vorhanden-artefakt')
      fs.mkdirSync(ordner)
      assert.deepEqual(starte({ ...stuetz, ordner, gh }).vorhanden.map((v) => v.liste), [name(0), name(1)])
      assert.deepEqual(downloads, [100, 101].map((id) => [String(id), '--repo', 'o/r', '-n', 'mutation-ergebnis', '-D', path.join(ordner, `mutation-${id}`)]))
    }

    // API-Aussetzer bei der Suche: nichts übernommen, Probe läuft wie bisher.
    {
      const r = await probe(2, { 0: {}, 1: {} }, { listenFehler: `HTTP 502 ${'x'.repeat(200)}\nzweite Zeile` })
      const kurz = await probe(1, {}, { listenFehler: 'HTTP 404\nzweite Zeile' })
      assert.deepEqual(kurz.meldungen, [`mutationsprobe-pr: kein vorhandener Lauf zu ${name(0)} übernommen (HTTP 404)`])
      // Schrittlog: je Liste eine Zeile, nur die erste Fehlerzeile, höchstens 120 Zeichen.
      assert.deepEqual(r.meldungen, [0, 1].map((i) => `mutationsprobe-pr: kein vorhandener Lauf zu ${name(i)} übernommen (HTTP 502 ${'x'.repeat(111)})`))
      assert.deepEqual([r.uebernommen, r.s.gestartet], [[], [name(0), name(1)]])
    }
  }

  // --- Prozess: ohne gültige Eingabe immer Exit 0 (fail-soft), nie ein Aufruf nach außen ---
  const lauf2 = (args, env = {}) => spawnMitLimit(process.execPath, [path.join(import.meta.dirname, 'mutationsprobe-pr.mjs'), ...args], { encoding: 'utf8', windowsHide: true, env: { ...process.env, GITHUB_REPOSITORY: 'o/r', ...env } })
  const ohneArgs = lauf2([])
  assert.equal(ohneArgs.status, 0)
  assert.match(ohneArgs.stdout, /^Aufruf: start/)
  const schlecht = lauf2(['start', '12; rm', KOPF, 'z', path.join(dir, 'p1')])
  assert.equal(schlecht.status, 0)
  assert.match(schlecht.stdout, /Eingabe unbrauchbar/)
  assert.ok(!fs.existsSync(path.join(dir, 'p1')), 'bei unbrauchbarer Eingabe entsteht kein Stand')
  const kurz = lauf2(['start', '12', 'abc', 'z', path.join(dir, 'p2')])
  assert.match(kurz.stdout, /Eingabe unbrauchbar/)
  // Kaputter Start-Stand wirft im Lauf: Meldung, Exit trotzdem 0 (der Prüfer läuft ohne Datei weiter)
  fs.mkdirSync(path.join(dir, 'p4'))
  fs.writeFileSync(path.join(dir, 'p4', 'mutationsprobe-start.json'), '{kaputt')
  const kaputt = lauf2(['warte', path.join(dir, 'p4')])
  assert.equal(kaputt.status, 0)
  assert.match(kaputt.stdout, /^mutationsprobe-pr: Fehler /)
  // `start` als Prozess mit Ersatz-gh: eine Antwort über 1 MB (so groß kann ein Job-Log sein) kommt an, und die Schlusszeile zählt.
  {
    const bin = fs.mkdtempSync(path.join(dir, 'bin-'))
    const antwort = path.join(bin, 'antwort.json')
    fs.writeFileSync(antwort, JSON.stringify(Array.from({ length: 3000 }, (_, i) => ({ filename: `web/${'x'.repeat(400)}${i}.ts`, status: 'modified' }))))
    const env = legeGhAttrappe(bin, { befehl: 'api --method GET --paginate repos/o/r/pulls/12/files -f per_page=100 -q [.[] | {filename, status}]', antwortDatei: antwort })
    const gross = lauf2(['start', '12', KOPF, 'fix/x', path.join(dir, 'p5')], env)
    assert.equal(gross.stdout, 'mutationsprobe-pr: 0 gestartet, 0 übernommen, 0 übersprungen\n', gross.stderr)
    const fehlt = lauf2(['start', '13', KOPF, 'fix/x', path.join(dir, 'p6')], { ...env, MUTATIONSPROBE_PAUSE_MS: '0' })
    assert.match(fehlt.stdout, /^mutationsprobe-pr: 0 gestartet, 0 übernommen, 0 übersprungen, Dateiliste nicht lesbar \(.+\)\n$/)
  }
  const keinStand = lauf2(['warte', path.join(dir, 'p3')])
  assert.equal(keinStand.status, 0)
  assert.match(keinStand.stdout, /kein Start-Stand/)
} finally {
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log('mutationsprobe-pr.test: ok (Entscheidungen, Start mit 6 Fällen, Übernahme fertiger Läufe, Warten mit fester Uhr an der Frist, Prozess fail-soft)')
