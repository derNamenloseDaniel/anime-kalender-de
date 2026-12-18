/**
 * Zeilen-Hinweise (`zeile`) der Mutationslisten neu verankern, wenn die Abstände je Anker verschieden sind (mehrere Änderungen an einer Datei):
 * jeder Anker bekommt die Ist-Zeile, die `findeStelle` (tools/mutationslaeufer.mjs, dieselbe Suche wie Läufer und Wächter) für ihn findet.
 * Nur der Wert von `zeile` wird ersetzt, der Listentext bleibt sonst byte-gleich. Anker auf der richtigen Zeile oder in
 * anderen Dateien bleiben; nicht gefundene und mehrdeutige Anker (auch ohne `zeile`, N-485) bleiben ebenfalls unberührt und kommen mit je einer Meldung zurück.
 * Beide Listenformate (Anker mit `datei`/`zeile` oben im Mutanten oder in `aenderungen`) liest dieselbe Objektsuche; auch neue Listen des Zweigs
 * werden nachgezogen (N-485: die Ist-Zeile ist immer die der Suche, ein Anker im Endstand bleibt unberührt).
 * Mehrdeutiger Suchtext (mehrere Fundstellen), dessen `zeile` keine mehr trifft: der Treffer, der der alten `zeile` am nächsten liegt, gilt (N-344);
 * gleich weit davor und danach: keine Wahl, Meldung mit den gleich nahen Zeilen, der Anker bleibt.
 * Aufruf: node tools/mutationsanker.mjs --ankern [<datei>]   (ohne <datei> alle Anker aller Listen; Exit 1, wenn ein Anker nicht verankert werden kann)
 */
import { findeStelle, normalisierePfad, trefferZeilen } from './mutationslaeufer.mjs'
import { objektSpannen, setzeZeile } from './mutationsanker-schieben.mjs'

/** Die Trefferzeilen mit dem kleinsten Abstand zu `soll` (eine = klarer nächster Treffer, mehrere = Gleichstand, keine = keine Treffer). */
export function naechsteZeilen(zeilen, soll) {
  const nah = Math.min(...zeilen.map((z) => Math.abs(z - soll)))
  return zeilen.filter((z) => Math.abs(z - soll) === nah)
}

/** Stelle eines Ankers: findeStelle; trifft die `zeile` bei mehreren Fundstellen keinen Treffer mehr, gilt der der alten `zeile` nächste (Gleichstand: Fehler, nichts wird gewählt). */
function stelleDesAnkers(quelle, a) {
  const stelle = findeStelle(quelle, a)
  if (!stelle.fehler?.startsWith('nicht gefunden auf Zeile')) return stelle
  const nah = naechsteZeilen(trefferZeilen(quelle, a), a.zeile)
  if (nah.length !== 1) return { fehler: `${stelle.fehler}; Gleichstand zwischen den gleich nahen Treffern auf Zeile ${nah.join(', ')}` }
  // Fehler der Stelle (z. B. zwei Treffer auf der nächsten Zeile ohne nr) bleibt im Ergebnis stehen, `verrutscht` wird dann nie gelesen.
  return { ...findeStelle(quelle, { ...a, zeile: nah[0] }), verrutscht: { ist: nah[0] } }
}

/**
 * Verankert die Anker eines Listentexts neu. `lies(pfad)` liefert den Text der Quelldatei oder null; `nurDatei` (optional) beschränkt auf eine Zieldatei.
 * Rückgabe: { text, geaendert, fehler } mit geaendert = Zahl der Anker mit neuer `zeile` und fehler = eine Zeile je Anker, der nicht verankert werden konnte.
 */
export function ankereListeText(listeText, lies, nurDatei = null, cwd = process.cwd()) {
  const nurPfad = nurDatei === null ? null : normalisierePfad(nurDatei, cwd)
  const fehler = []
  let geaendert = 0
  let ergebnis = ''
  let ende = 0
  for (const [von, bis] of objektSpannen(listeText)) {
    const stueck = listeText.slice(von, bis)
    const a = JSON.parse(stueck)
    if (typeof a.datei !== 'string' || typeof a.suche !== 'string' || typeof a.ersetze !== 'string' || (a.zeile !== undefined && !Number.isInteger(a.zeile))) continue
    if (nurPfad !== null && normalisierePfad(a.datei, cwd) !== nurPfad) continue
    const quelle = lies(a.datei)
    const stelle = quelle === null ? { fehler: 'Datei fehlt' } : stelleDesAnkers(quelle, a)
    if (stelle.fehler) {
      fehler.push(`${a.datei}: Anker „${a.suche.slice(0, 60)}“ (${a.zeile === undefined ? 'ohne zeile' : `zeile ${a.zeile}`}) bleibt: ${stelle.fehler}`)
      continue
    }
    if (!stelle.verrutscht) continue
    geaendert++
    ergebnis += listeText.slice(ende, von) + setzeZeile(stueck, stelle.verrutscht.ist)
    ende = bis
  }
  return { text: ergebnis + listeText.slice(ende), geaendert, fehler }
}

/** Alle Listen außer `ausgelassen` (neue Listen des Zweigs): geänderte schreibt `schreibe(liste, text)`. Rückgabe: { geaendert: Zahl, fehler: Zeilen mit Listenname }. */
export function ankereAlle(listen, lies, schreibe, ausgelassen = new Set(), nurDatei = null) {
  let geaendert = 0
  const fehler = []
  for (const name of listen) {
    if (ausgelassen.has(name)) continue
    const text = lies(name)
    if (text === null) continue
    const r = ankereListeText(text, lies, nurDatei)
    geaendert += r.geaendert
    fehler.push(...r.fehler.map((f) => `${name}: ${f}`))
    if (r.text !== text) schreibe(name, r.text)
  }
  return { geaendert, fehler }
}
