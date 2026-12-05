/**
 * Wochenmessung „Freigabe in Runde 1“: schreibt je ISO-Woche (Europe/Berlin) die Zahl der gemergten PRs mit Prüfer-Urteil, den Anteil mit Freigabe in
 * Runde 1 und den Anteil ohne Mangel nach tools/kennzahlen/wochen-pruefer.json (idempotent: gleiche Woche, gleiche Daten = gleiche Datei).
 * Rechenregeln: tools/wochen-pruefer-rechnen.mjs, Zählweise der Urteile: tools/tageskennzahlen-pruefung.mjs.
 *
 *   node tools/wochen-pruefer-messen.mjs                       Vorwoche messen und eintragen
 *   node tools/wochen-pruefer-messen.mjs --woche=2026-W49      diese Woche messen (auch die laufende; dann unvollständig, nur zum Probieren)
 *   … --urteile-seit=2026-12-04 --datei=<temp>                 Probelauf mit wenigen Abrufen: Urteile erst ab diesem Tag (die Zahl ist dann unvollständig, nie in die echte Datei)
 *
 * Abrufe (nur lesend, REST mit per_page=100): Suche der gemergten PRs in 3-Tage-Fenstern (die Suche liefert höchstens 1000 Treffer je Anfrage, rund
 * 3 Seiten je Fenster, gemessen am 05.12.2026: 9 Abrufe für 799 PRs) und die Prüfer-Kommentare seit einer Woche vor Wochenbeginn (gemessen rund 340 Kommentare
 * am Tag, 100 je Seite). Eine Vorwoche kostet am Montag etwa 60 Abrufe; eine Woche weiter zurück etwa 24 mehr je Woche Abstand zu heute (die Kommentarliste
 * kennt kein „bis“). Die Zahl steht am Ende im Protokoll.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { urteileJePr } from './tageskennzahlen-pruefung.mjs'
import { tagBerlin, tagPlus } from './tageskennzahlen-rechnen.mjs'
import { REPO, ausfuehren, holeUrteile, mitWiederholung } from './urteile-holen.mjs'
import { dateiText, messeWoche, setzeEin, vorwoche, wocheVonKennung } from './wochen-pruefer-rechnen.mjs'

export const AUSGABE = 'tools/kennzahlen/wochen-pruefer.json'
const URTEILE_VORLAUF_TAGE = 7 // ein PR, der vor Wochenbeginn begann, bringt seine ersten Urteile von davor mit
const SUCHE_MAX = 1000

/** Gemergte PRs mit Merge-Zeitpunkt in [von-1, bis] (UTC-Tage: Berlin liegt vor UTC, der Montag beginnt am UTC-Sonntag davor; der Berlin-Tag wird beim Zählen geprüft), in 3-Tage-Fenstern. */
export function holeGemergte(woche, abruf) {
  const jq = '{n:(.items|length),gesamt:.total_count,e:[.items[]|{number,author:.user.login,mergedAt:.pull_request.merged_at}]}|tojson'
  const alle = new Map()
  for (const [a, b] of [[-1, 1], [2, 4], [5, 6]]) {
    const q = `repo:${REPO} is:pr is:merged merged:${tagPlus(woche.von, a)}..${tagPlus(woche.von, b)}`
    for (let seite = 1; ; seite++) {
      const pfad = `search/issues?q=${encodeURIComponent(q)}&per_page=100&page=${seite}`
      const antwort = JSON.parse(mitWiederholung(() => abruf('gh', ['api', pfad, '--jq', jq], { timeout: 60_000 })))
      if (antwort.gesamt > SUCHE_MAX) throw new Error(`Suche ${q}: ${antwort.gesamt} Treffer, über der Grenze ${SUCHE_MAX} (Fenster kürzen)`)
      for (const p of antwort.e) alle.set(p.number, p)
      if (antwort.n < 100) break
    }
  }
  return [...alle.values()]
}

/** Misst eine Woche; `abruf` ist austauschbar (Test). Gibt Eintrag und Zahl der Abrufe zurück. */
export function messen(woche, heute, abruf = ausfuehren, urteileSeit = tagPlus(woche.von, -URTEILE_VORLAUF_TAGE)) {
  let abrufe = 0
  const zaehlend = (...a) => { abrufe++; return abruf(...a) }
  const prs = holeGemergte(woche, zaehlend)
  const urteile = urteileJePr(holeUrteile(urteileSeit, zaehlend))
  return { eintrag: messeWoche(woche, prs, urteile, heute), abrufe }
}

function lies(argv, name) {
  const treffer = argv.find((a) => a.startsWith(`--${name}=`))
  return treffer?.slice(name.length + 3)
}

function main(argv) {
  const heute = lies(argv, 'heute') ?? tagBerlin(Date.now())
  const kennung = lies(argv, 'woche')
  const woche = kennung ? wocheVonKennung(kennung) : vorwoche(heute)
  const { eintrag, abrufe } = messen(woche, heute, ausfuehren, lies(argv, 'urteile-seit'))
  const ziel = resolve(lies(argv, 'datei') ?? AUSGABE)
  const bestand = existsSync(ziel) ? JSON.parse(readFileSync(ziel, 'utf8')) : []
  mkdirSync(dirname(ziel), { recursive: true })
  writeFileSync(ziel, dateiText(setzeEin(bestand, eintrag)))
  console.log(`${woche.kw} (${woche.von} bis ${woche.bis}): ${eintrag.prs} PRs, Runde 1 ${eintrag.runde1Prozent} %, ohne Mangel ${eintrag.ohneMangelProzent} % -> ${ziel}`)
  console.log(`Abrufe: ${abrufe}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
