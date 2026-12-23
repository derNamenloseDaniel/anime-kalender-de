/**
 * Test zu F176 (Daniel 11.12.2026: „f176 prs müssen konfliktfrei und fehlerfrei sein, eine 100% commitspitze ist nicht notwendig“): ein PR nach zug
 * darf hinter der Spitze liegen, wenn keine seiner Dateien auf zug seit der Merge-Basis geändert wurde; sonst Nachzug wie bisher. Konfliktfrei
 * (MERGEABLE, nicht DIRTY) und fehlerfrei (Kette SUCCESS und Prüfer-ok am Kopf) bleiben Pflicht. Mehrere Merges je Lauf, die Überschneidung
 * wird nach jedem Merge gegen die neue Spitze neu gerechnet.
 * Läufe über die echte Welt (`echteWelt`) mit der Zähl-Attrappe und ihrem zug-Modell (`nacht-merger-zaehler.mjs`), dazu die reinen Regeln.
 */
import { ZUG_MERGES_JE_LAUF, lauf, mergeRiegel } from './nacht-merger.mjs'
import { echteWelt } from './nacht-merger-welt.mjs'
import { HINTER_ZUG, hinterZugGrund, kandidat, ueberschneidung, unterwegs } from './nacht-merger-wahl.mjs'
import { zaehlerWelt } from './nacht-merger-zaehler.mjs'
import { COMPARE_DATEIEN_MAX, ZUG_ABSTAND_JQ, zugAbstandVon, zugPfadeSeit, zugStandAmKopf } from './pr-nachrechnen-zug.mjs'
import { main as nachrechnenMain } from './pr-nachrechnen.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(true)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`)
  }
}

/** Ein Lauf mit zug-Modell; Rückgabe { z, ergebnis, alle, zeile(n) }. */
function fahre(optionen, laufOptionen = {}) {
  const z = zaehlerWelt(optionen)
  const alle = []
  const welt = echteWelt({ gh: z.gh, git: z.git, stufeAus: z.stufeAus, repo: 'o/r', zeileAus: (t) => alle.push(t), zugAktiv: () => true, zugTests: () => ({ art: 'frei', zeilen: [] }) })
  welt.warte = () => {}
  welt.nachziehen = (n) => {
    alle.push(`NACHZIEHEN-AUFRUF #${n}`)
    return null
  }
  const ergebnis = lauf(welt, laufOptionen)
  return { z, ergebnis, alle, zeile: (n) => alle.find((t) => t.includes(`#${n}:`) || t.includes(`#${n} `)) ?? '' }
}
const gemergt = (r) => JSON.stringify(r.ergebnis.gemergt)

// --- Bedingung 3: hinter der Spitze ohne Überschneidung -> gemergt (vorher: Nachzug) -----------------------------------------------
{
  const r = fahre({ anzahl: 1, zug: { vorab: ['docs/anders.md'] } })
  pruefe('B3: 1 Commit hinter zug, keine gemeinsame Datei -> gemergt', gemergt(r) === '[901]', r.alle)
  pruefe('B3: kein Nachzug angestoßen', !r.alle.some((t) => t.startsWith('NACHZIEHEN-AUFRUF')), r.alle)
  pruefe('B3: zug-Seite über git (fetch + diff), kein zweiter compare', r.z.gitAufrufe.some((a) => a[0] === 'diff') && !r.z.aufrufe.some((a) => a[0] === 'api' && /compare\/e{40}\.\.\.zug/.test(a[1])), r.z.gitAufrufe)
}

// --- Bedingung 3: mit Überschneidung -> nicht gemergt, Nachzug wie bisher, Grund nennt die Datei ------------------------------------
{
  const r = fahre({ anzahl: 1, zug: { vorab: ['web/src/t901.tsx'] } })
  pruefe('B3: hinter zug, gemeinsame Datei -> nicht gemergt', gemergt(r) === '[]', r.alle)
  pruefe('B3: Nachzug für #901 angestoßen', r.alle.includes('NACHZIEHEN-AUFRUF #901'), r.alle)
  pruefe('B3: Grund nennt die überschneidende Datei', r.alle.some((t) => t.includes(`${HINTER_ZUG} (1 Commits dahinter, überschneidet sich mit zug in web/src/t901.tsx)`)), r.alle)
}

// --- Bedingung 1: DIRTY -> nein; der saubere Nachbar ohne Überschneidung geht durch (vorher: keiner) --------------------------------
{
  const r = fahre({ anzahl: 2, zug: { vorab: ['docs/anders.md'], status: { 901: 'DIRTY' } } })
  pruefe('B1: #901 DIRTY nicht gemergt, #902 hinter zug ohne Überschneidung gemergt', gemergt(r) === '[902]', r.alle)
}

// --- Bedingung 2: Kette rot oder kein Urteil -> nein; der grüne Nachbar geht durch ---------------------------------------------------
{
  const rot = fahre({ anzahl: 2, rotKette: [901], zug: { vorab: ['docs/anders.md'] } })
  pruefe('B2: #901 Kette rot nicht gemergt, #902 gemergt', gemergt(rot) === '[902]' && /ÜBERSPRUNGEN #901: Check rot/.test(rot.zeile(901)), rot.alle)
  const ohne = fahre({ anzahl: 2, zug: { vorab: ['docs/anders.md'], ohneUrteil: [902] } })
  pruefe('B2: #902 ohne Prüfer-Urteil nicht gemergt, #901 gemergt', gemergt(ohne) === '[901]' && !ohne.alle.some((t) => t.startsWith('GEMERGT #902')), ohne.alle)
}

// --- Bedingung 4: zwei PRs, der zweite überschneidet sich mit dem ersten -> nur der erste; neu gerechnet nach dem Merge ----------------
{
  const dateien = { 901: ['web/src/gemeinsam.ts', 'web/src/a.ts'], 902: ['web/src/gemeinsam.ts', 'web/src/b.ts'] }
  const r = fahre({ anzahl: 2, zug: { vorab: ['docs/anders.md'], dateien } })
  pruefe('B4: nur #901 gemergt', gemergt(r) === '[901]', r.alle)
  pruefe('B4: #902 nach dem Merge gegen die neue Spitze: 2 Commits dahinter, überschneidet sich in gemeinsam.ts', r.alle.some((t) => t.includes('#902') && t.includes('(2 Commits dahinter, überschneidet sich mit zug in web/src/gemeinsam.ts)')), r.alle)
  const frei = fahre({ anzahl: 3, zug: { vorab: ['docs/anders.md'] } })
  pruefe('B4: drei PRs ohne gemeinsame Datei -> alle drei in einem Lauf', gemergt(frei) === '[901,902,903]', frei.alle)
}

// --- Bedingung 4: Obergrenze je Lauf auf zug (Vorgabe 3 vom Workflow -> ZUG_MERGES_JE_LAUF) ---------------------------------------
{
  const r = fahre({ anzahl: ZUG_MERGES_JE_LAUF + 2 })
  pruefe('B4: Vorgabe -> auf zug höchstens 8 Merges, der Rest wartet', ZUG_MERGES_JE_LAUF === 8 && r.ergebnis.gemergt.length === 8 && r.alle.filter((t) => t.includes('Riegel: höchstens 8 Merges je Lauf')).length === 2, r.alle)
  pruefe('B4: mergeRiegel: zug mit Schalter -> zug-Grenze', mergeRiegel({ zugAktiv: true, basis: 'zug' }, 3, 8) === 8)
  pruefe('B4: mergeRiegel: main (Ausnahme) -> Grenze wie angegeben', mergeRiegel({ zugAktiv: true, basis: 'main' }, 3, 8) === 3)
  pruefe('B4: mergeRiegel: Schalter aus -> Grenze wie angegeben', mergeRiegel({ zugAktiv: false, basis: 'zug' }, 3, 8) === 3)
  const hand = fahre({ anzahl: 4 }, { hoechstens: 2 })
  pruefe('B4: Handstart mit anderem Wert gilt wie angegeben', hand.ergebnis.gemergt.length === 2, hand.alle)
}

// --- reine Regeln (Ziele der Mutationsprobe) --------------------------------------------------------------------------------------
pruefe('ueberschneidung: Schnitt, sortiert, ohne Doppelte', JSON.stringify(ueberschneidung(['b', 'a', 'c', 'a'], ['a', 'b', 'x'])) === '["a","b"]')
pruefe('ueberschneidung: leer, wenn nichts gemeinsam', ueberschneidung(['a'], ['b']).length === 0)
pruefe('hinterZugGrund: 0 dahinter -> frei', hinterZugGrund(0) === null && hinterZugGrund(0, null) === null)
pruefe('hinterZugGrund: dahinter, keine Überschneidung -> frei', hinterZugGrund(4, []) === null)
pruefe('hinterZugGrund: dahinter, Überschneidung unlesbar -> Nachzug-Grund', hinterZugGrund(4, null) === `${HINTER_ZUG} (4 Commits dahinter, Überschneidung unlesbar): zug nachziehen, dann Kette und Urteil am neuen Kopf`)
pruefe('hinterZugGrund: ohne zweites Argument wie unlesbar', hinterZugGrund(1) === hinterZugGrund(1, null))
pruefe('hinterZugGrund: Überschneidung, höchstens 5 Dateien im Grund', hinterZugGrund(2, ['a', 'b', 'c', 'd', 'e', 'f', 'g']) === `${HINTER_ZUG} (2 Commits dahinter, überschneidet sich mit zug in a, b, c, d, e und 2 weitere): zug nachziehen, dann Kette und Urteil am neuen Kopf`)
pruefe('hinterZugGrund: genau 5 ohne „weitere“', !hinterZugGrund(2, ['a', 'b', 'c', 'd', 'e']).includes('weitere'))
pruefe('hinterZugGrund: unlesbares hinter bleibt unlesbar, auch mit leerer Überschneidung', /unlesbar \(compare zug\.\.\.Kopf\)/.test(hinterZugGrund(null, [])) && /unlesbar/.test(hinterZugGrund(-1, [])))

const KOPF = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678'
const BASIS = 'e'.repeat(40)
const kette = { __typename: 'CheckRun', name: 'PR-Prüfkette', workflowName: 'PR-Prüfung', status: 'COMPLETED', conclusion: 'SUCCESS', startedAt: '2026-12-11T00:00:00Z', completedAt: '2026-12-11T00:10:00Z' }
const pr = (o = {}) => ({
  nummer: 7,
  offen: true,
  entwurf: false,
  zweig: 'fix/x',
  geaenderteDateien: 1,
  kopf: KOPF,
  stufe: 1,
  pfade: ['a.ts'],
  checks: [kette],
  kommentare: [{ login: 'github-actions[bot]', assoc: 'NONE', at: '2026-12-11T00:20:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**` }],
  reviewDecision: '',
  mergeStateStatus: 'CLEAN',
  basis: 'zug',
  zugAktiv: true,
  labels: [],
  ...o,
})
pruefe('kandidat: hinter ohne Überschneidung -> Kandidat', kandidat(pr({ hinterZug: 3, zugUeberschneidung: [] })).kandidat === true)
pruefe('kandidat: hinter mit Überschneidung -> nur Nachzug', kandidat(pr({ hinterZug: 3, zugUeberschneidung: ['a.ts'] })).hinterZug === true)
pruefe('kandidat: hinter ohne Überschneidung, aber DIRTY -> nein', kandidat(pr({ hinterZug: 3, zugUeberschneidung: [], mergeStateStatus: 'DIRTY' })).kandidat === false)
pruefe('kandidat: hinter ohne Überschneidung, Kette rot -> nein', kandidat(pr({ hinterZug: 3, zugUeberschneidung: [], checks: [{ ...kette, conclusion: 'FAILURE' }] })).kandidat === false)
pruefe('kandidat: hinter ohne Überschneidung, kein Urteil -> nein', kandidat(pr({ hinterZug: 3, zugUeberschneidung: [], kommentare: [] })).kandidat === false)
pruefe('unterwegs: hinter ohne Überschneidung, Kette läuft -> unterwegs', unterwegs(pr({ hinterZug: 2, zugUeberschneidung: [], checks: [{ ...kette, status: 'IN_PROGRESS', conclusion: '' }] }), Date.parse('2026-12-11T00:30:00Z')).art === 'ja')
pruefe('unterwegs: hinter mit Überschneidung -> nicht unterwegs', unterwegs(pr({ hinterZug: 2, zugUeberschneidung: ['a.ts'] }), Date.parse('2026-12-11T00:30:00Z')).art === 'nein')

// --- zugAbstandVon / zugPfadeSeit / zugStandAmKopf: Abruf, Grenzen, fail closed ------------------------------------------------------
const antwort = (zeilen) => (a) => (a.join(' ') === `api repos/o/r/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}` ? `${zeilen.join('\n')}\n` : 'x')
pruefe('zugAbstandVon: Basis und Dateien (Umbenennung: beide Namen)', JSON.stringify(zugAbstandVon(antwort([2, BASIS, 2, 'neu.ts', 'alt.ts', 'b.ts']), 'o/r', KOPF)) === JSON.stringify({ hinter: 2, basis: BASIS, pfade: ['neu.ts', 'alt.ts', 'b.ts'] }))
pruefe('zugAbstandVon: Grenze erreicht -> Liste unlesbar (auch mit allen Namen)', zugAbstandVon(antwort([2, BASIS, COMPARE_DATEIEN_MAX, ...Array.from({ length: COMPARE_DATEIEN_MAX }, (_, i) => `f${i}`)]), 'o/r', KOPF).pfade === null)
pruefe('zugAbstandVon: Zahl leer -> Liste unlesbar', zugAbstandVon(antwort([2, BASIS, '', 'a.ts']), 'o/r', KOPF).pfade === null)
pruefe('zugAbstandVon: eine Datei unter der Grenze -> lesbar', zugAbstandVon(antwort([2, BASIS, COMPARE_DATEIEN_MAX - 1, ...Array.from({ length: COMPARE_DATEIEN_MAX - 1 }, (_, i) => `f${i}`)]), 'o/r', KOPF).pfade?.length === COMPARE_DATEIEN_MAX - 1)
pruefe('zugAbstandVon: weniger Namen als gezählt -> unlesbar', zugAbstandVon(antwort([2, BASIS, 3, 'a.ts']), 'o/r', KOPF).pfade === null)
pruefe('zugAbstandVon: Basis kein SHA -> unlesbar', zugAbstandVon(antwort([2, 'null', 1, 'a.ts']), 'o/r', KOPF).pfade === null)
{
  let wurf = ''
  try {
    zugAbstandVon(antwort(['null']), 'o/r', KOPF)
  } catch (e) {
    wurf = e.message
  }
  pruefe('zugAbstandVon: behind_by unlesbar wirft', /behind_by „null“ unlesbar/.test(wurf), wurf)
}
{
  const gitAufrufe = []
  const git = (flach) => (a) => {
    gitAufrufe.push(a.join(' '))
    if (a[0] === 'rev-parse') return flach ? 'true\n' : 'false\n'
    if (a[0] === 'fetch') return ''
    return 'x.ts\ny.ts\n'
  }
  pruefe('zugPfadeSeit: git-Diff Basis -> zug-Spitze, ohne Umbenennungserkennung', JSON.stringify(zugPfadeSeit(BASIS, { gh: () => { throw new Error('kein REST') }, git: git(false) })) === '["x.ts","y.ts"]' && gitAufrufe.includes(`diff --name-only --no-renames ${BASIS} refs/remotes/origin/zug`), gitAufrufe)
  gitAufrufe.length = 0
  zugPfadeSeit(BASIS, { gh: () => '', git: git(true) })
  pruefe('zugPfadeSeit: flacher Checkout holt Basis und Spitze mit Tiefe 1', gitAufrufe.includes(`fetch --quiet --no-tags --depth=1 origin ${BASIS} +refs/heads/zug:refs/remotes/origin/zug`), gitAufrufe)
  const kaputt = () => {
    throw new Error('git fehlt')
  }
  const rest = []
  const gh = (a) => {
    rest.push(a.join(' '))
    return '1\nz.ts\n'
  }
  pruefe('zugPfadeSeit: git scheitert -> ein REST-compare Basis...zug', JSON.stringify(zugPfadeSeit(BASIS, { gh, git: kaputt, repoPfad: 'o/r' })) === '["z.ts"]' && rest.length === 1 && rest[0].startsWith(`api repos/o/r/compare/${BASIS}...zug`), rest)
  pruefe('zugPfadeSeit: beides scheitert -> null', zugPfadeSeit(BASIS, { gh: kaputt, git: kaputt }) === null)
  pruefe('zugPfadeSeit: REST an der Grenze -> null', zugPfadeSeit(BASIS, { gh: () => `${COMPARE_DATEIEN_MAX}\nz.ts\n`, git: kaputt }) === null)
}
{
  const gh = antwort([1, BASIS, 1, 'a.ts'])
  const gitMit = (pfade) => (a) => (a[0] === 'rev-parse' ? 'false\n' : a[0] === 'fetch' ? '' : `${pfade.join('\n')}\n`)
  pruefe('zugStandAmKopf: keine gemeinsame Datei -> []', JSON.stringify(zugStandAmKopf(gh, 'o/r', KOPF, gitMit(['b.ts']))) === JSON.stringify({ hinter: 1, ueberschneidung: [] }))
  pruefe('zugStandAmKopf: gemeinsame Datei -> genannt', JSON.stringify(zugStandAmKopf(gh, 'o/r', KOPF, gitMit(['a.ts', 'b.ts']))) === JSON.stringify({ hinter: 1, ueberschneidung: ['a.ts'] }))
  let gitGefragt = false
  zugStandAmKopf(antwort([0, BASIS, 1, 'a.ts']), 'o/r', KOPF, () => {
    gitGefragt = true
    return ''
  })
  pruefe('zugStandAmKopf: Kopf enthält die Spitze -> git nie gefragt', gitGefragt === false)
  pruefe('zugStandAmKopf: PR-Liste unlesbar und git scheitert -> null (fail closed)', zugStandAmKopf(antwort([1, BASIS, COMPARE_DATEIEN_MAX]), 'o/r', KOPF, () => { throw new Error('weg') }).ueberschneidung === null)
  // Anlass 18.12.2026 (PR 7072, über 300 Dateien): compare liefert keine Liste, git liest beide Seiten
  const gross = antwort([1, BASIS, COMPARE_DATEIEN_MAX])
  const grossGit = (prDateien, zugDateien, aufrufe = []) => (a) => {
    aufrufe.push(a.join(' '))
    if (a[0] === 'rev-parse') return 'true\n'
    if (a[0] === 'fetch') return ''
    if (a[0] === 'diff') return `${(a[a.length - 1] === KOPF ? prDateien : zugDateien).join('\n')}\n`
    throw new Error('weg')
  }
  const grossAufrufe = []
  pruefe('zugStandAmKopf: compare ohne Liste (über 300), git ohne gemeinsame Datei -> []', JSON.stringify(zugStandAmKopf(gross, 'o/r', KOPF, grossGit(['a.ts', 'c.ts'], ['b.ts'], grossAufrufe))) === JSON.stringify({ hinter: 1, ueberschneidung: [] }), grossAufrufe)
  pruefe('zugStandAmKopf: PR-Seite im flachen Checkout: Basis und Kopf mit Tiefe 1, Diff Basis → Kopf ohne Umbenennung', grossAufrufe.includes(`fetch --quiet --no-tags --depth=1 origin ${BASIS} ${KOPF}`) && grossAufrufe.includes(`diff --name-only --no-renames ${BASIS} ${KOPF}`), grossAufrufe)
  pruefe('zugStandAmKopf: compare ohne Liste, git mit gemeinsamer Datei -> genannt (Tor bleibt zu)', JSON.stringify(zugStandAmKopf(gross, 'o/r', KOPF, grossGit(['a.ts', 'c.ts'], ['c.ts', 'b.ts'])).ueberschneidung) === '["c.ts"]')
  pruefe('zugStandAmKopf: compare ohne Liste, PR-Diff leer -> null (fail closed)', zugStandAmKopf(gross, 'o/r', KOPF, grossGit([], ['b.ts'])).ueberschneidung === null)
  const ohneKopf = (a) => {
    if (a[0] === 'fetch' && a.includes(KOPF)) throw new Error('Kopf nicht holbar')
    return grossGit(['a.ts'], ['b.ts'])(a)
  }
  pruefe('zugStandAmKopf: compare ohne Liste, Kopf nicht holbar (z. B. Fork) -> null, nicht []', zugStandAmKopf(gross, 'o/r', KOPF, ohneKopf).ueberschneidung === null)
  const lesbar = []
  zugStandAmKopf(antwort([1, BASIS, 1, 'a.ts']), 'o/r', KOPF, (a) => { lesbar.push(a.join(' ')); return a[0] === 'rev-parse' ? 'false\n' : a[0] === 'fetch' ? '' : 'b.ts\n' })
  pruefe('zugStandAmKopf: lesbare compare-Liste -> kein git für die PR-Seite', !lesbar.some((t) => t.includes(KOPF)), lesbar)
  const scheitert = () => {
    throw new Error('weg')
  }
  pruefe('zugStandAmKopf: zug-Seite unlesbar (git und REST) -> null', zugStandAmKopf((a) => (a.includes(ZUG_ABSTAND_JQ) ? `1\n${BASIS}\n1\na.ts\n` : scheitert()), 'o/r', KOPF, scheitert).ueberschneidung === null)
}

// --- merge=union-Dateien zählen nicht als Überschneidung (N-309): `.gitattributes` auf zug entscheidet --------------------------------
const ATTRIBUTE = '* text=auto eol=lf\ntools/check-logic-liste.txt merge=union\ntools/check-bestand-liste.txt merge=union\ntools/text-liste.txt merge=text\n'
{
  const UNION = ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt']
  const gitMit = (pfade, attribute = ATTRIBUTE) => (a) => {
    if (a[0] === 'rev-parse') return 'false\n'
    if (a[0] === 'fetch') return ''
    if (a[0] === 'show') {
      if (a[1] !== 'refs/remotes/origin/zug:.gitattributes') throw new Error(`falscher Ort ${a[1]}`)
      if (attribute === null) throw new Error('git show: kein .gitattributes')
      return attribute
    }
    return `${pfade.join('\n')}\n`
  }
  const stand = (prDateien, zugDateien, attribute) => zugStandAmKopf(antwort([3, BASIS, prDateien.length, ...prDateien]), 'o/r', KOPF, gitMit(zugDateien, attribute))
  const ue = (prDateien, zugDateien, attribute) => JSON.stringify(stand(prDateien, zugDateien, attribute).ueberschneidung)
  pruefe('Union: nur eine Union-Datei gemeinsam, 3 dahinter -> []', ue([UNION[0]], [UNION[0]]) === '[]' && stand([UNION[0]], [UNION[0]]).hinter === 3, ue([UNION[0]], [UNION[0]]))
  pruefe('Union: zwei Union-Dateien gemeinsam -> []', ue(UNION, [...UNION, 'docs/x.md']) === '[]', ue(UNION, UNION))
  pruefe('Union: Union plus echte Datei gemeinsam -> nur die echte', ue([...UNION, 'web/src/x.ts'], [UNION[0], 'web/src/x.ts', UNION[1]]) === '["web/src/x.ts"]', ue([...UNION, 'web/src/x.ts'], UNION))
  pruefe('Union: merge=text zählt weiter', ue(['tools/text-liste.txt', UNION[0]], ['tools/text-liste.txt', UNION[0]]) === '["tools/text-liste.txt"]')
  pruefe('Union: Datei ohne Eintrag zählt weiter', ue(['tools/andere-liste.txt'], ['tools/andere-liste.txt']) === '["tools/andere-liste.txt"]')
  pruefe('Union: .gitattributes unlesbar -> alles zählt (fail closed)', ue(UNION, UNION, null) === JSON.stringify([...UNION].sort()), ue(UNION, UNION, null))
  pruefe('Union: nur eigene Union-Datei, zug ändert sie nicht -> []', ue([UNION[0]], ['docs/x.md']) === '[]')
  // Handweg und Tor: hinterZugGrund meldet für reine Union-Überschneidung frei
  pruefe('Union: hinterZugGrund für die Überschneidung einer Union-Datei -> frei', hinterZugGrund(3, stand([UNION[0]], [UNION[0]]).ueberschneidung) === null)
}

// --- Lauf: ein PR, der nur Union-Dateien mit zug teilt, wird gemergt statt nachgezogen (N-309) -------------------------------------
{
  const dateien = { 901: ['tools/check-logic-liste.txt'], 902: ['tools/check-logic-liste.txt', 'tools/check-bestand-liste.txt'], 903: ['tools/check-bestand-liste.txt', 'web/src/echt.ts'], 904: ['web/src/echt.ts'] }
  const r = fahre({ anzahl: 4, zug: { vorab: ['tools/check-logic-liste.txt'], dateien, attribute: ATTRIBUTE } })
  pruefe('Lauf Union: #901 bis #903 gemergt (nur Union gemeinsam), #904 überschneidet sich in der echten Datei und wird nachgezogen', gemergt(r) === '[901,902,903]' && r.alle.includes('NACHZIEHEN-AUFRUF #904'), r.alle)
  pruefe('Lauf Union: #904 nennt nur die echte Datei', r.alle.some((t) => t.includes('#904') && t.includes('überschneidet sich mit zug in web/src/echt.ts)')), r.alle)
  const ohne = fahre({ anzahl: 2, zug: { vorab: ['tools/check-logic-liste.txt'], dateien } })
  pruefe('Lauf Union: ohne lesbare .gitattributes bleibt die Überschneidung (fail closed), kein Merge', gemergt(ohne) === '[]' && ohne.alle.includes('NACHZIEHEN-AUFRUF #901'), ohne.alle)
}

// --- Handweg (`pr-nachrechnen` → `zugSperre`): dieselbe Regel, git eingespeist -------------------------------------------------------
{
  const ZUG_PR = {
    number: 7,
    state: 'OPEN',
    mergeable: 'MERGEABLE',
    headRefOid: KOPF,
    headRefName: 'fix/x',
    commits: [],
    baseRefName: 'zug',
    isDraft: false,
    statusCheckRollup: [kette],
    labels: [],
    author: { login: 'derNamenloseDaniel', is_bot: false },
    isCrossRepository: false,
    comments: [{ author: { login: 'github-actions' }, createdAt: '2026-12-11T00:30:00Z', body: `**Prüfer-Review** für ${KOPF.slice(0, 9)} - Urteil: **ok**` }],
  }
  const handweg = (pr, zugPfade) => {
    const meldungen = []
    const gh = (args) => {
      const j = args.join(' ')
      if (args[0] === 'pr' && args[1] === 'view') return JSON.stringify(pr)
      if (args[0] === 'pr' && args[1] === 'list') return '[]'
      if (j === `api repos/{owner}/{repo}/commits/${KOPF} --jq .commit.committer.date`) return '2026-12-11T00:00:00Z\n'
      if (j === `api repos/{owner}/{repo}/compare/zug...${KOPF} --jq ${ZUG_ABSTAND_JQ}`) return `2\n${BASIS}\n1\na.ts\n`
      throw new Error(`unbekannt: ${j}`)
    }
    const git = (a) => (a[0] === 'rev-parse' ? 'false\n' : a[0] === 'fetch' ? '' : `${zugPfade.join('\n')}\n`)
    const code = nachrechnenMain(['7'], gh, (t) => meldungen.push(t), true, git)
    return { code, text: meldungen.join(' | ') }
  }
  const frei = handweg(ZUG_PR, ['b.ts'])
  pruefe('Handweg B3: hinter ohne Überschneidung -> Exit 0', frei.code === 0 && /keine Überschneidung\)$/.test(frei.text), frei)
  const ueber = handweg(ZUG_PR, ['a.ts'])
  pruefe('Handweg B3: mit Überschneidung -> Exit 6 mit Datei', ueber.code === 6 && ueber.text.includes('überschneidet sich mit zug in a.ts'), ueber)
  const konflikt = handweg({ ...ZUG_PR, mergeable: 'CONFLICTING' }, ['b.ts'])
  pruefe('Handweg B1: Konflikt -> Exit 2, nie frei', konflikt.code === 2, konflikt)
  const ohne = handweg({ ...ZUG_PR, comments: [] }, ['b.ts'])
  pruefe('Handweg B2: kein Urteil -> Exit 5', ohne.code === 5 && ohne.text.includes('kein Urteil auf dem Kopf'), ohne)
  const rot = handweg({ ...ZUG_PR, statusCheckRollup: [{ ...kette, conclusion: 'FAILURE' }] }, ['b.ts'])
  pruefe('Handweg B2: Kette rot -> Exit 5', rot.code === 5 && rot.text.includes('Kette rot'), rot)
}

console.log(`nacht-merger-ueberschneidung: ${anzahl - fehler}/${anzahl} ok`)
process.exit(fehler > 0 ? 1 : 0)
