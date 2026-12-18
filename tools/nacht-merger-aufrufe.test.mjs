/**
 * Test zu `mitLaufSpeicher` und zum Abrufverbrauch des Nacht-Mergers (R3: In der Nacht 05./06.12.2026 riss das Ratenlimit des Merger-Kontos zweimal).
 * Ein Lauf mit 15 offenen PR läuft über die echte Welt (`echteWelt`) mit der Zähl-Attrappe (`nacht-merger-zaehler.mjs`); erwartet werden
 *  - das Urteil je PR (gemergt / abgewiesen mit Grund): fest aus den Kandidaten-Regeln abgeleitet, nicht aus dem Lauf,
 *  - eine Obergrenze der Anfragen (REST samt Seiten, GraphQL): Stand vor R3 war REST 99 und GraphQL 31 (Lauf A, 15 PR, 3 Merges).
 * Erwartete Werte stehen fest im Test.
 */
import { lauf } from './nacht-merger.mjs'
import { echteWelt, mitLaufSpeicher } from './nacht-merger-welt.mjs'
import { zaehlerWelt } from './nacht-merger-zaehler.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(true)

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (!ok) {
    fehler++
    console.error(`✗ ${name} ${info}`)
  }
}

/** Ein Lauf über die echte Welt mit der Zähl-Attrappe; Rückgabe { z, ergebnis, urteil: Map Nummer -> Zeile, alle: Zeilen }. */
function fahre(optionen, laufOptionen = {}) {
  const z = zaehlerWelt(optionen)
  const alle = []
  const welt = echteWelt({ gh: z.gh, stufeAus: z.stufeAus, repo: 'o/r', zeileAus: (t) => alle.push(t), zugAktiv: () => true })
  welt.warte = () => {}
  const ergebnis = lauf(welt, laufOptionen)
  const urteil = new Map()
  for (const t of alle) {
    const m = /^(?:GEMERGT|ÜBERSPRUNGEN) #(\d+): (.*)$/.exec(t)
    if (m) urteil.set(Number(m[1]), t)
  }
  return { z, ergebnis, urteil, alle }
}

const GEMERGT = 'Stufe 1, Kette grün, Prüfer-Urteil ok zum Kopf'
const ROT = 'Check rot: Kette – Logik'

// --- Lauf A: 15 PR, 902 und 906 mit rotem Check, „höchstens 3 Merges“ auch auf zug -----------------------------------------
{
  // Riegel 3 auch auf zug (`zugHoechstens`, F176): dieser Lauf misst die Abrufe bei drei Merges wie bisher
  const a = fahre({ anzahl: 15, rotKette: [902, 906] }, { zugHoechstens: 3 })
  pruefe('A: gemergt werden 901, 903, 904 (die ersten drei grünen nach Alter)', JSON.stringify(a.ergebnis.gemergt) === '[901,903,904]', JSON.stringify(a.ergebnis.gemergt))
  pruefe('A: genau drei gh-Merges, dieselben', JSON.stringify(a.z.merges) === '[901,903,904]', JSON.stringify(a.z.merges))
  for (const n of [901, 903, 904]) pruefe(`A: #${n} gemergt mit Grund`, a.urteil.get(n) === `GEMERGT #${n}: ${GEMERGT}`, a.urteil.get(n))
  pruefe('A: #902 wegen rotem Check abgewiesen, nicht gemergt', a.urteil.get(902) === `ÜBERSPRUNGEN #902: ${ROT}`, a.urteil.get(902))
  const riegel = 'Riegel: höchstens 3 Merges je Lauf, nicht geprüft, kommt im nächsten Lauf dran'
  const rest = [905, 906, 907, 908, 909, 910, 911, 912, 913, 914, 915]
  pruefe('A: alle elf PR nach dem dritten Merge (auch das rote #906) ohne Einzelprüfung zurückgestellt', rest.every((n) => a.urteil.get(n) === `ÜBERSPRUNGEN #${n}: ${riegel}`), JSON.stringify(rest.map((n) => a.urteil.get(n))))
  pruefe('A: Schlusszeile zählt drei Kandidaten und elf ungeprüfte', a.alle.at(-1) === 'Nacht-Merger: 3 gemergt, 0 Fehler, 3 Kandidaten, 11 nach dem Riegel nicht geprüft', a.alle.at(-1))
  // 36 bis 07.12.2026; das Tor am PR nach zug liest `compare/zug...<kopf>` je geprüftem Kandidaten (4) und je Nachrechnen vor dem Merge (3)
  pruefe('A: Anfragen REST höchstens 45 (vorher 99, ohne zug-Tor 36; 43 bis zum Vorladen der Listen N-357: +2 je Lauf für Zweigspitze und Verzeichnis)', a.z.zaehl.rest <= 45, String(a.z.zaehl.rest))
  pruefe('A: zug-Stand genau einmal je geprüftem Kandidaten und je Nachrechnen (4 + 3)', a.z.aufrufe.filter((x) => x[0] === 'api' && x[1].includes('/compare/zug...')).length === 7)
  pruefe('A: Anfragen GraphQL höchstens 18 (vorher 31)', a.z.zaehl.graphql <= 18, String(a.z.zaehl.graphql))
  const seiten = a.z.aufrufe.filter((x) => x[0] === 'api' && x.includes('--paginate'))
  pruefe('A: Dateien und Kommentare mit 100 je Seite, nur für die vier geprüften PR (901 bis 904)', seiten.length === 8 && seiten.every((x) => x[1].includes('?per_page=100')), String(seiten.length))
}

// --- Lauf B: 6 PR, 902 und 905 rot, höchstens 5: alle Fälle werden geprüft, nichts bleibt für den Riegel übrig ---------
{
  const b = fahre({ anzahl: 6, rotKette: [902, 905] }, { hoechstens: 5 })
  pruefe('B: gemergt 901, 903, 904, 906', JSON.stringify(b.ergebnis.gemergt) === '[901,903,904,906]', JSON.stringify(b.ergebnis.gemergt))
  for (const n of [901, 903, 904, 906]) pruefe(`B: #${n} gemergt mit Grund`, b.urteil.get(n) === `GEMERGT #${n}: ${GEMERGT}`, b.urteil.get(n))
  for (const n of [902, 905]) pruefe(`B: #${n} wegen rotem Check abgewiesen`, b.urteil.get(n) === `ÜBERSPRUNGEN #${n}: ${ROT}`, b.urteil.get(n))
  pruefe('B: Schlusszeile', b.alle.at(-1) === 'Nacht-Merger: 4 gemergt, 0 Fehler, 4 Kandidaten', b.alle.at(-1))
}

// --- Lauf C: #901 ersetzt #903 und wird als erster gemergt: danach ist #903 nicht mehr ersetzt (die Liste fragt den Stand ohne den gemergten PR) ---
{
  const c = fahre({ anzahl: 4, beschreibung: { 901: 'ersetzt #903' } }, { hoechstens: 5 })
  pruefe('C: alle vier gemergt, auch #903 nach dem Merge von #901', JSON.stringify(c.ergebnis.gemergt) === '[901,902,903,904]', JSON.stringify(c.ergebnis.gemergt) + c.urteil.get(903))
  pruefe('C: Schlusszeile ohne Ungeprüfte', c.alle.at(-1) === 'Nacht-Merger: 4 gemergt, 0 Fehler, 4 Kandidaten', c.alle.at(-1))
}

// --- Lauf D: vier grüne PR, Riegel 3 auch auf zug: genau ein PR bleibt ungeprüft (Zahl 1 in der Schlusszeile) ---------------
{
  const d = fahre({ anzahl: 4 }, { zugHoechstens: 3 })
  pruefe('D: drei gemergt, #904 ungeprüft zurückgestellt', JSON.stringify(d.ergebnis.gemergt) === '[901,902,903]' && d.urteil.get(904) === 'ÜBERSPRUNGEN #904: Riegel: höchstens 3 Merges je Lauf, nicht geprüft, kommt im nächsten Lauf dran', String(d.urteil.get(904)))
  pruefe('D: Schlusszeile zählt einen ungeprüften PR', d.alle.at(-1) === 'Nacht-Merger: 3 gemergt, 0 Fehler, 3 Kandidaten, 1 nach dem Riegel nicht geprüft', d.alle.at(-1))
}

// --- mitLaufSpeicher ---------------------------------------------------------------------------------------------------
const LISTE = ['pr', 'list', '--state', 'open', '--limit', '200', '--json', 'number,title,body']
const SHA = 'a'.repeat(40)
const COMMIT = ['api', `repos/{owner}/{repo}/commits/${SHA}`, '--jq', '.commit.committer.date']
function mitZaehler(antwort) {
  const innen = []
  const gh = (args) => {
    innen.push(args.join(' '))
    return antwort(args)
  }
  return { gh, innen }
}
{
  const k = mitZaehler((args) => (args[1] === 'list' ? JSON.stringify([{ number: 7, title: 'a', body: '' }, { number: 8, title: 'b', body: 'ersetzt #7' }, { number: 9, title: 'c', body: '' }]) : '2026-12-05T09:00:00Z\n'))
  const gemergt = new Set()
  const gh = mitLaufSpeicher(k.gh, gemergt)
  const erst = JSON.parse(gh(LISTE)).map((p) => p.number)
  const zweit = JSON.parse(gh(LISTE)).map((p) => p.number)
  pruefe('Speicher: Ersetzer-Liste zweimal gefragt, einmal an gh', JSON.stringify([erst, zweit]) === '[[7,8,9],[7,8,9]]' && k.innen.length === 1, k.innen.join(' | '))
  gemergt.add(8)
  pruefe('Speicher: ein in diesem Lauf gemergter PR fällt aus der Liste (ohne neuen Abruf)', JSON.stringify(JSON.parse(gh(LISTE)).map((p) => p.number)) === '[7,9]' && k.innen.length === 1, k.innen.join(' | '))
  pruefe('Speicher: Commit-Zeit zur vollen Kennung einmal geholt', gh(COMMIT) === '2026-12-05T09:00:00Z\n' && gh(COMMIT) === '2026-12-05T09:00:00Z\n' && k.innen.length === 2, k.innen.join(' | '))
  const ohneSet = mitLaufSpeicher(mitZaehler(() => JSON.stringify([{ number: 7, title: 'a', body: '' }])).gh)
  pruefe('Speicher: ohne Menge der gemergten PR gilt die ganze Liste', JSON.stringify(JSON.parse(ohneSet(LISTE)).map((p) => p.number)) === '[7]')
  const anderer = ['api', `repos/{owner}/{repo}/commits/${'b'.repeat(40)}`, '--jq', '.commit.committer.date']
  gh(anderer)
  pruefe('Speicher: eine andere Kennung ist ein eigener Abruf', k.innen.length === 3, k.innen.join(' | '))
  for (const roh of [['api', 'repos/{owner}/{repo}/commits/main', '--jq', '.x'], ['api', `repos/{owner}/{repo}/commits/${SHA.slice(0, 9)}`, '--jq', '.x'], ['api', `repos/{owner}/{repo}/commits/${SHA}`], ['pr', 'view', '7', '--json', 'headRefOid']]) {
    const vorher = k.innen.length
    gh(roh)
    gh(roh)
    pruefe(`Speicher: ${roh.join(' ')} nie gemerkt (zwei Abrufe, zwei Aufrufe an gh)`, k.innen.length === vorher + 2, k.innen.slice(vorher).join(' | '))
  }
}
{
  let n = 0
  const gh = mitLaufSpeicher(() => {
    n++
    throw new Error('HTTP 502')
  })
  for (const args of [LISTE, COMMIT]) {
    const vorher = n
    for (let i = 0; i < 2; i++) {
      try {
        gh(args)
      } catch {
        // erwartet: der Fehler wird durchgereicht
      }
    }
    pruefe(`Speicher: Fehler von ${args[0]} ${args[1]} werden nicht gemerkt`, n === vorher + 2, String(n))
  }
}

// --- Lauf E: Ereignis-Lauf (10.12.2026, REST-Kontingent): 15 PR wie in Lauf A, Vergleich mit dem Vollscan ---------------------------------------
{
  const kopf = (n) => String(n).padStart(40, 'a')
  const kette = (n) => ({ sha: kopf(n), zweig: 'x', titel: 'PR-Prüfkette' })
  const voll = fahre({ anzahl: 15, rotKette: Array.from({ length: 15 }, (_, i) => 901 + i) })
  pruefe('Vollscan, 15 PR, keiner mergebar: 61 REST, 16 GraphQL (Vergleichswert)', voll.z.zaehl.rest === 61 && voll.z.zaehl.graphql === 16, JSON.stringify(voll.z.zaehl))
  const rot = fahre({ anzahl: 15, rotKette: [902, 906] }, { ereignis: kette(906) })
  pruefe('Ereignis zu #906 (roter Check): 5 REST, 2 GraphQL, kein Merge', rot.z.zaehl.rest === 5 && rot.z.zaehl.graphql === 2 && rot.ergebnis.gemergt.length === 0, JSON.stringify(rot.z.zaehl))
  const gut = fahre({ anzahl: 15, rotKette: [902, 906] }, { ereignis: kette(905) })
  pruefe('Ereignis zu #905 (mergebar): genau #905 gemergt, 17 REST (14 bis zum Vorladen N-357; seit N-369 ohne Bau-Abfrage für zug-PRs; +1 Prüfer-Läufe vor dem Merge, 18.12.2026), 7 GraphQL', gut.ergebnis.gemergt.join(',') === '905' && gut.z.zaehl.rest === 17 && gut.z.zaehl.graphql === 7, JSON.stringify(gut.z.zaehl))
  const leer = fahre({ anzahl: 15 }, { ereignis: { sha: 'f'.repeat(40), zweig: 'main', titel: 'x' } })
  pruefe('Ereignis ohne PR: 0 REST, 1 GraphQL (nur die Liste)', leer.z.zaehl.rest === 0 && leer.z.zaehl.graphql === 1, JSON.stringify(leer.z.zaehl))
}

console.log(`nacht-merger-aufrufe.test: ${anzahl} Fälle, ${fehler} Fehler`)
if (fehler > 0) process.exit(1)
