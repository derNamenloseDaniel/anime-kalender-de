/**
 * Zeilen-Hinweise (`zeile`) der Mutationslisten nach einer Einfügung oder Löschung nachziehen: alle Anker einer Zieldatei mit
 * Zeile >= ab um n verschieben (n auch negativ). Danach muss jeder verschobene Anker seinen Suchtext genau an der neuen Zeile treffen.
 * Der Listentext bleibt außer den Zahlen byte-gleich. Aufruf: node tools/mutationsanker.mjs --schieben <datei> <ab> <n>
 */
import { findeStelle, normalisierePfad, zeileVon } from './mutationslaeufer.mjs'

/**
 * Spannen [von, bis) aller Objekte im Listentext, nach Ende sortiert (innere vor äußeren). Strings werden als Ganzes übersprungen;
 * ein Anker mit `datei` und `zeile` ist ein Objekt ohne weiteres Objekt darin, äußere Mutanten-Objekte tragen beides nicht.
 */
export function objektSpannen(text) {
  const spannen = []
  const starts = []
  for (const t of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
    if (t[0] === '{') starts.push(t.index)
    else if (t[0] === '}') spannen.push([starts.pop(), t.index + 1])
  }
  return spannen
}

/** Ersetzt im Text eines Anker-Objekts den Wert von `zeile`. In Strings steht `"` nur maskiert (`\"zeile\"`), der Schlüssel ist also die einzige Fundstelle. */
export const setzeZeile = (stueck, neu) => stueck.replace(/("zeile"\s*:\s*)\d+/, (_, kopf) => kopf + neu)

/** Ersetzt im Text eines Anker-Objekts `zeile` und setzt `zeilentext` direkt dahinter; `null` nimmt ein vorhandenes Feld weg. */
export function setzeOrt(stueck, zeile, zeilentext) {
  const ohne = stueck.replace(/\s*,\s*"zeilentext"\s*:\s*"(?:[^"\\]|\\.)*"/, '')
  const feld = zeilentext === null ? '' : `, "zeilentext": ${JSON.stringify(zeilentext)}`
  return ohne.replace(/("zeile"\s*:\s*)\d+/, (_, kopf) => kopf + zeile + feld)
}

/**
 * Schiebt in einem Listentext die `zeile` aller Anker mit `datei` = ziel und zeile >= ab um um.
 * `lies(pfad)` liefert den Text der Zieldatei (Endstand nach der Einfügung) oder null. Rückgabe: { text, geschoben, fehler }
 * mit geschoben = Zahl der verschobenen Anker und fehler = Zeilen für Anker, die an der neuen Zeile nicht treffen.
 */
export function schiebeListeText(listeText, ziel, ab, um, lies, cwd = process.cwd()) {
  const zielPfad = normalisierePfad(ziel, cwd)
  const fehler = []
  let geschoben = 0
  let ergebnis = ''
  let ende = 0
  for (const [von, bis] of objektSpannen(listeText)) {
    const stueck = listeText.slice(von, bis)
    const a = JSON.parse(stueck)
    if (typeof a.datei !== 'string' || !Number.isInteger(a.zeile) || a.zeile < ab || normalisierePfad(a.datei, cwd) !== zielPfad) continue
    const neu = a.zeile + um
    geschoben++
    const quelle = lies(a.datei)
    const stelle = quelle === null ? { fehler: 'Datei fehlt' } : findeStelle(quelle, { ...a, zeile: neu })
    if (stelle.fehler || zeileVon(quelle, stelle.index) !== neu) fehler.push(`${a.datei}: Anker „${a.suche}“ trifft nicht auf Zeile ${neu} (vorher ${a.zeile})`)
    ergebnis += listeText.slice(ende, von) + setzeZeile(stueck, neu)
    ende = bis
  }
  return { text: ergebnis + listeText.slice(ende), geschoben, fehler }
}

/**
 * Listen, die der Zweig neu anlegt: auf der Platte, aber nicht im Baum der Basis (`basisDateien` = Pfade dort). Sie sind erst nach der Einfügung
 * geschrieben und tragen schon die Zeilen des Endstands; Schieben würde sie verrücken.
 */
export const neueListen = (listen, basisDateien) => new Set(listen.filter((name) => !basisDateien.includes(name)))

/**
 * Welche neuen Listen des Zweigs werden bei --ankern/--schieben ausgelassen: ohne Schalter `--mit-neuen` alle neuen (Standard, sicher), mit Schalter keine.
 * `basisDateien` null = keine Basis lesbar (dann nichts auslassen, wie bisher).
 */
export const auszulassende = (listen, basisDateien, mitNeuen) => (basisDateien && !mitNeuen ? neueListen(listen, basisDateien) : new Set())

/** Nachsatz der Ergebniszeile: Zahl der ausgelassenen neuen Listen samt Schalter-Hinweis bzw. Zahl der mitbearbeiteten neuen Listen; leer, wenn es keine neuen gibt. */
export function neueListenNachsatz(ausgelassen, mitgenommen) {
  if (ausgelassen > 0) return `, ${ausgelassen} neue Listen ausgelassen (mit --mit-neuen werden sie mitbearbeitet)`
  if (mitgenommen > 0) return `, ${mitgenommen} neue Listen mitbearbeitet (--mit-neuen)`
  return ''
}

/** Alle Listen außer `ausgelassen` (neue Listen des Zweigs): geänderte schreibt `schreibe(liste, text)`. Rückgabe: { geschoben: Zahl, fehler: Zeilen mit Listenname }. */
export function schiebeAlle(listen, ziel, ab, um, lies, schreibe, ausgelassen = new Set()) {
  let geschoben = 0
  const fehler = []
  for (const name of listen) {
    if (ausgelassen.has(name)) continue
    const text = lies(name)
    if (text === null) continue
    const r = schiebeListeText(text, ziel, ab, um, lies)
    geschoben += r.geschoben
    fehler.push(...r.fehler.map((f) => `${name}: ${f}`))
    if (r.text !== text) schreibe(name, r.text)
  }
  return { geschoben, fehler }
}

/** Zeilen „Liste: Datei: Anker „suche“ auf Zeile N“ für alle Anker der Zieldatei in den Listen (ohne Zeile: „ohne Zeile“); nur lesend, für den Hinweis bei 0 verschobenen Ankern. */
export function ankerDerDatei(listen, ziel, lies, cwd = process.cwd()) {
  const zielPfad = normalisierePfad(ziel, cwd)
  const zeilen = []
  for (const name of listen) {
    const text = lies(name)
    if (text === null) continue
    for (const [von, bis] of objektSpannen(text)) {
      const a = JSON.parse(text.slice(von, bis))
      if (typeof a.datei !== 'string' || normalisierePfad(a.datei, cwd) !== zielPfad) continue
      zeilen.push(`${name}: ${a.datei}: Anker „${a.suche}“ ${Number.isInteger(a.zeile) ? `auf Zeile ${a.zeile}` : 'ohne Zeile'}`)
    }
  }
  return zeilen
}

/**
 * Hinweiszeilen für 0 verschobene Anker: meist ist `ab` größer als die Zeile der Anker (etwa die Zeile NACH der Einfügung statt der
 * Einfügestelle in alter Zählung). Nennt die Anker der Zieldatei mit ihren Zeilen; leer, wenn die Listen keinen Anker der Datei tragen.
 */
export function nullHinweis(ziel, ab, ankerZeilen) {
  if (ankerZeilen.length === 0) return []
  return [`Hinweis: kein Anker in ${ziel} hat Zeile >= ${ab}; ab ist die erste Zeile, die um n rutscht (Einfügestelle, alte Zählung). Anker der Datei:`, ...ankerZeilen.map((u) => `  ${u}`)]
}
