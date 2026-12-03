/**
 * Zeilen-Hinweise (`zeile`) der Mutationslisten nach einer Einfügung oder Löschung nachziehen: alle Anker einer Zieldatei mit
 * Zeile >= ab um n verschieben (n auch negativ). Danach muss jeder verschobene Anker seinen Suchtext genau an der neuen Zeile treffen.
 * Der Listentext bleibt außer den Zahlen byte-gleich. Aufruf: node tools/mutationsanker.mjs --schieben <datei> <ab> <n>
 */
import { findeStelle, normalisierePfad, zeileVon } from './mutationslaeufer.mjs'

/** Spannen aller Objekte ohne verschachteltes Objekt (Anker-Einträge, flach oder in `aenderungen`); Strings werden übersprungen. */
function blattObjekte(text) {
  const spannen = []
  const stapel = []
  let inString = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (c === '\\') i++
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') {
      if (stapel.length) stapel[stapel.length - 1].hatKind = true
      stapel.push({ start: i, hatKind: false })
    } else if (c === '}') {
      const o = stapel.pop()
      if (o && !o.hatKind) spannen.push([o.start, i + 1])
    }
  }
  return spannen
}

/**
 * Schiebt in einem Listentext die `zeile` aller Anker mit `datei` = ziel und zeile >= ab um um.
 * `lies(pfad)` liefert den Text der Zieldatei (Endstand nach der Einfügung) oder null. Rückgabe: { text, geschoben, fehler }
 * mit geschoben = [{ suche, alt, neu }] und fehler = Zeilen für Anker, die an der neuen Zeile nicht treffen.
 */
export function schiebeListeText(listeText, ziel, ab, um, lies, cwd = process.cwd()) {
  const zielPfad = normalisierePfad(ziel, cwd)
  const geschoben = []
  const fehler = []
  let ergebnis = ''
  let ende = 0
  for (const [von, bis] of blattObjekte(listeText)) {
    const stueck = listeText.slice(von, bis)
    let a
    try {
      a = JSON.parse(stueck)
    } catch {
      continue
    }
    if (typeof a.datei !== 'string' || !Number.isInteger(a.zeile) || a.zeile < ab || normalisierePfad(a.datei, cwd) !== zielPfad) continue
    const neu = a.zeile + um
    geschoben.push({ suche: a.suche, alt: a.zeile, neu })
    const quelle = lies(a.datei)
    const stelle = neu < 1 || quelle === null ? { fehler: 'nicht prüfbar' } : findeStelle(quelle, { ...a, ersetze: a.ersetze ?? '', zeile: neu })
    if (stelle.fehler || zeileVon(quelle, stelle.index) !== neu) fehler.push(`${a.datei}: Anker „${String(a.suche).slice(0, 40)}“ trifft nicht auf Zeile ${neu} (vorher ${a.zeile})`)
    // In Strings steht `"` nur maskiert (`\"zeile\"`), der Schlüssel ist also die einzige Fundstelle.
    ergebnis += listeText.slice(ende, von) + stueck.replace(/("zeile"\s*:\s*)\d+/, (_, kopf) => kopf + neu)
    ende = bis
  }
  return { text: ergebnis + listeText.slice(ende), geschoben, fehler }
}

/** Alle Listen: geänderte schreibt `schreibe(liste, text)`. Rückgabe: { geschoben: Zahl, fehler: Zeilen mit Listenname }. */
export function schiebeAlle(listen, ziel, ab, um, lies, schreibe) {
  let geschoben = 0
  const fehler = []
  for (const name of listen) {
    const text = lies(name)
    if (text === null) continue
    const r = schiebeListeText(text, ziel, ab, um, lies)
    geschoben += r.geschoben.length
    fehler.push(...r.fehler.map((f) => `${name}: ${f}`))
    if (r.text !== text) schreibe(name, r.text)
  }
  return { geschoben, fehler }
}
