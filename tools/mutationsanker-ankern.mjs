/**
 * Zeilen-Hinweise (`zeile`) der Mutationslisten neu verankern, wenn die Abstände je Anker verschieden sind (mehrere Änderungen an einer Datei):
 * jeder Anker bekommt die Ist-Zeile, die `findeStelle` (tools/mutationslaeufer.mjs, dieselbe Suche wie Läufer und Wächter) für ihn findet.
 * Nur der Wert von `zeile` wird ersetzt, der Listentext bleibt sonst byte-gleich. Anker ohne `zeile`, auf der richtigen Zeile oder in
 * anderen Dateien bleiben; nicht gefundene oder nicht eindeutige Anker bleiben ebenfalls unberührt und kommen mit je einer Meldung zurück.
 * Aufruf: node tools/mutationsanker.mjs --ankern [<datei>]   (ohne <datei> alle Anker aller Listen; Exit 1, wenn ein Anker nicht verankert werden kann)
 */
import { findeStelle, normalisierePfad } from './mutationslaeufer.mjs'
import { objektSpannen, setzeZeile } from './mutationsanker-schieben.mjs'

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
    if (typeof a.datei !== 'string' || !Number.isInteger(a.zeile) || typeof a.suche !== 'string' || typeof a.ersetze !== 'string') continue
    if (nurPfad !== null && normalisierePfad(a.datei, cwd) !== nurPfad) continue
    const quelle = lies(a.datei)
    const stelle = quelle === null ? { fehler: 'Datei fehlt' } : findeStelle(quelle, a)
    if (stelle.fehler) {
      fehler.push(`${a.datei}: Anker „${a.suche.slice(0, 60)}“ (zeile ${a.zeile}) bleibt: ${stelle.fehler}`)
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
