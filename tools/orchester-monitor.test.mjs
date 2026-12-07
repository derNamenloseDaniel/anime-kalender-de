/**
 * Test zu tools/orchester-monitor.mjs (Vorschlag 2 des Nachtberichts 07.12.2026): DIRTY-PRs und PRs ohne Check-Lauf nach 10 min werden gemeldet, je PR
 * und Kopf einmal; ein gh-Fehler („Server Error“ als Text, Abbruch von gh) wird nie zu einem Kommentar-Ereignis. gh ist eine Attrappe mit festen Antworten.
 */
import { OHNE_CHECK_MIN, PR_ABSTAND_MIN, ghJson, kommentarZeilen, leererStand, prZeilen, starte } from './orchester-monitor.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

const MIN = 60_000
const T0 = Date.parse('2026-12-07T02:36:00Z')
const KOPF = '59d937120aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const kommentar = (id, nummer, body, login = 'github-actions[bot]', at = '2026-12-07T05:44:00Z') => ({ id, issue_url: `https://api.github.com/repos/o/r/issues/${nummer}`, user: { login }, body, created_at: at })
const offenerPr = (n, o = {}) => ({ number: n, state: 'open', draft: false, head: { sha: KOPF, ref: `test/r${n}` }, base: { ref: 'zug' }, ...o })

/** gh-Attrappe: Antworten je Pfad-Anfang; `fehler` = Pfade, an denen gh abbricht, `text` = Pfade mit Klartext-Antwort. */
function ghAttrappe({ kommentare = [], prs = [], status = {}, checks = {}, fehler: abbruch = [], text = {} }) {
  const aufrufe = []
  const gh = (args) => {
    const pfad = args[1]
    aufrufe.push(pfad)
    for (const [anfang, t] of Object.entries(text)) if (pfad.includes(anfang)) return t
    if (abbruch.some((a) => pfad.includes(a))) throw Object.assign(new Error('Command failed: gh api'), { stderr: 'gh: Server Error (HTTP 502)\n' })
    if (pfad.includes('/issues/comments')) return JSON.stringify(kommentare)
    if (pfad.includes('/pulls?state=open')) return JSON.stringify(prs)
    const pr = /\/pulls\/(\d+)$/.exec(pfad)
    if (pr) return JSON.stringify({ mergeable_state: status[pr[1]] ?? 'clean' })
    const c = /\/commits\/([0-9a-f]+)\/check-runs/.exec(pfad)
    if (c) return JSON.stringify({ total_count: checks[c[1]] ?? 1 })
    throw new Error(`unerwarteter Pfad ${pfad}`)
  }
  return { gh, aufrufe }
}

/** Startet über `starte` mit Speicher statt Datei; Rückgabe { exit, aus, fehlerAus, stand }. */
function fahre(attrappe, jetzt, stand = null) {
  const aus = []
  const fehlerAus = []
  let geschrieben = stand
  const exit = starte(['--stand', 'stand.json'], { gh: attrappe.gh, lies: () => geschrieben, schreibe: (_d, t) => (geschrieben = t), aus: (t) => aus.push(t), fehlerAus: (t) => fehlerAus.push(t), jetzt })
  return { exit, aus, fehlerAus, stand: geschrieben }
}

// --- gh-Fehlertext wird nie zum Ereignis (05:44Z: „Server Error“ als Bot-Kommentar an 6202) ------------------------------------
{
  const r = fahre(ghAttrappe({ text: { '/issues/comments': 'Server Error' } }), T0)
  pruefe('Klartext statt JSON: Exit 2', r.exit === 2)
  pruefe('Klartext statt JSON: stdout leer', r.aus.length === 0, JSON.stringify(r.aus))
  pruefe('Klartext statt JSON: Fehler auf stderr mit Hinweis', /Antwort ist kein JSON \(Server Error\).*Stand unverändert/.test(r.fehlerAus.join()), JSON.stringify(r.fehlerAus))
  pruefe('Klartext statt JSON: Stand nicht geschrieben', r.stand === null)
  const r2 = fahre(ghAttrappe({ fehler: ['/issues/comments'] }), T0)
  pruefe('gh bricht ab: Exit 2, stdout leer, stderr nennt HTTP 502', r2.exit === 2 && r2.aus.length === 0 && /HTTP 502/.test(r2.fehlerAus.join()))
  const r3 = fahre(ghAttrappe({ prs: [offenerPr(6202)], fehler: ['/pulls/6202'] }), T0)
  pruefe('gh bricht beim PR-Zustand ab: auch die Kommentare des Laufs entfallen (Stand bleibt alt)', r3.exit === 2 && r3.aus.length === 0 && r3.stand === null)
  let wurf = null
  try {
    ghJson(() => '<html>502</html>', ['api', 'x'])
  } catch (e) {
    wurf = e.message
  }
  pruefe('ghJson: HTML wirft', /kein JSON/.test(wurf ?? ''))
}

// --- Kommentare: je Kennung einmal --------------------------------------------------------------------------------------------
{
  const liste = [kommentar(1, 6202, '**Prüfer-Review** für 499ded8ae - Urteil: **ok**\n\nmehr'), kommentar(2, 4420, '## Ergänzung\nA9', 'derNamenloseDaniel', '2026-12-07T05:50:00Z')]
  const k = kommentarZeilen(liste, leererStand())
  pruefe('Kommentare: zwei Zeilen mit Nummer, Login, Kennung und erster Zeile', k.zeilen.join('|') === 'KOMMENTAR #6202 github-actions[bot] 1: **Prüfer-Review** für 499ded8ae - Urteil: **ok**|KOMMENTAR #4420 derNamenloseDaniel 2: ## Ergänzung', JSON.stringify(k.zeilen))
  pruefe('Kommentare: Marke ist der jüngste', k.seit === '2026-12-07T05:50:00Z')
  pruefe('Kommentare: zweiter Durchgang meldet nichts', kommentarZeilen(liste, { ...leererStand(), ...k }).zeilen.length === 0)
  pruefe('Kommentare: Eintrag ohne Text zählt nicht', kommentarZeilen([{ id: 3, user: { login: 'x' } }], leererStand()).zeilen.length === 0)
}

// --- DIRTY und ohne Check-Lauf --------------------------------------------------------------------------------------------------
{
  const stand = leererStand()
  const dirty = prZeilen([{ number: 6220, head: { sha: KOPF }, mergeable_state: 'dirty', checks: 0 }], stand, T0)
  pruefe('DIRTY: sofort gemeldet', dirty.zeilen.join() === 'PR-DIRTY #6220 Kopf 59d937120: Konflikt mit der Basis; nur Union-Listen zieht der Nacht-Merger nach, sonst Basis einmergen', JSON.stringify(dirty.zeilen))
  pruefe('DIRTY: nicht doppelt', prZeilen([{ number: 6220, head: { sha: KOPF }, mergeable_state: 'dirty', checks: 0 }], { ...stand, ...dirty }, T0 + 30 * MIN).zeilen.length === 0)
  const ohne = (jetzt, s = stand) => prZeilen([{ number: 6203, head: { sha: KOPF }, mergeable_state: 'clean', checks: 0 }], s, jetzt)
  const erst = ohne(T0)
  pruefe('ohne Check-Lauf: beim ersten Blick noch nicht', erst.zeilen.length === 0)
  pruefe(`ohne Check-Lauf: nach ${OHNE_CHECK_MIN - 1} min noch nicht`, ohne(T0 + (OHNE_CHECK_MIN - 1) * MIN, { ...stand, ...erst }).zeilen.length === 0)
  const spaeter = ohne(T0 + OHNE_CHECK_MIN * MIN, { ...stand, ...erst })
  pruefe(`ohne Check-Lauf: nach ${OHNE_CHECK_MIN} min gemeldet`, spaeter.zeilen.join() === `PR-OHNE-CHECK #6203 Kopf 59d937120: seit ${OHNE_CHECK_MIN} min kein Check-Lauf`, JSON.stringify(spaeter.zeilen))
  pruefe('mit Check-Lauf: nie gemeldet', prZeilen([{ number: 6203, head: { sha: KOPF }, mergeable_state: 'clean', checks: 3 }], { ...stand, ...erst }, T0 + 60 * MIN).zeilen.length === 0)
  const neuerKopf = prZeilen([{ number: 6220, head: { sha: 'b'.repeat(40) }, mergeable_state: 'dirty', checks: 0 }], { ...stand, ...dirty }, T0 + 40 * MIN)
  pruefe('neuer Kopf: wieder gemeldet, alter Kopf fällt aus dem Stand', neuerKopf.zeilen.length === 1 && neuerKopf.gemeldet.every((s) => !s.includes(KOPF)))
}

// --- Fristen aus dem Nachtbericht (Vorschlag 2: „ohne Check-Lauf nach 10 min“) ------------------------------------------------
pruefe('Frist ohne Check-Lauf: 10 min', OHNE_CHECK_MIN === 10)
pruefe('Abstand der PR-Abfragen: 10 min', PR_ABSTAND_MIN === 10)

// --- Ablauf über `starte`: Takt der PR-Abfragen, Filter ------------------------------------------------------------------------
{
  const att = ghAttrappe({ prs: [offenerPr(6220), offenerPr(6202, { draft: true }), offenerPr(7000, { head: { sha: KOPF, ref: 'daten/x' } })], status: { 6220: 'dirty' } })
  const r = fahre(att, T0)
  pruefe('starte: Exit 0, DIRTY gemeldet', r.exit === 0 && r.aus.join() === 'PR-DIRTY #6220 Kopf 59d937120: Konflikt mit der Basis; nur Union-Listen zieht der Nacht-Merger nach, sonst Basis einmergen', JSON.stringify(r))
  pruefe('starte: Entwurf und Daten-PR nicht abgefragt', !att.aufrufe.some((p) => /pulls\/(6202|7000)$/.test(p)), JSON.stringify(att.aufrufe))
  const att2 = ghAttrappe({ prs: [offenerPr(6220)] })
  fahre(att2, T0 + (PR_ABSTAND_MIN - 1) * MIN, r.stand)
  pruefe(`starte: vor ${PR_ABSTAND_MIN} min nur Kommentare`, att2.aufrufe.length === 1 && att2.aufrufe[0].includes('/issues/comments'), JSON.stringify(att2.aufrufe))
  const att3 = ghAttrappe({ prs: [offenerPr(6220)] })
  fahre(att3, T0 + PR_ABSTAND_MIN * MIN, r.stand)
  pruefe(`starte: nach ${PR_ABSTAND_MIN} min wieder PR-Zustände`, att3.aufrufe.some((p) => p.includes('/pulls?state=open')))
  pruefe('starte: falscher Aufruf Exit 2', starte([], { fehlerAus: () => {} }) === 2)
}

if (fehler > 0) {
  console.error(`orchester-monitor.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`orchester-monitor.test: ${anzahl} Fälle grün (DIRTY, ohne Check-Lauf, gh-Fehler nie als Ereignis)`)
