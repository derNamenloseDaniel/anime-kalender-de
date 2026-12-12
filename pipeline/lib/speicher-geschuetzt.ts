import ts from 'typescript'

/**
 * Findet Zugriffe auf `localStorage`/`sessionStorage`, die nicht in einem `try` desselben Funktionskörpers stehen. Gesperrte Website-Daten
 * (Safari, Sandbox-iframe) lassen schon das Lesen der Eigenschaft `SecurityError` werfen; ein Zugriff ohne `try` bricht dort die Seite ab.
 * Gezählt wird jede Namensnennung im Code (Aufruf, Standardwert eines Parameters, Weitergabe) — Kommentare und Zeichenketten zählen nicht.
 * Ein `try` außerhalb der Funktion schützt nicht (die Funktion kann später und anderswo laufen). Rückgabe: die Zeilennummern (ab 1).
 */
export function ungeschuetzteSpeicherZugriffe(quelltext: string, dateiname = 'x.ts'): number[] {
  const kind = dateiname.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const quelle = ts.createSourceFile(dateiname, quelltext, ts.ScriptTarget.Latest, true, kind)
  const zeilen: number[] = []
  const besuche = (n: ts.Node): void => {
    if (ts.isIdentifier(n) && (n.text === 'localStorage' || n.text === 'sessionStorage') && istZugriff(n) && !imTry(n)) {
      zeilen.push(quelle.getLineAndCharacterOfPosition(n.getStart()).line + 1)
    }
    ts.forEachChild(n, besuche)
  }
  besuche(quelle)
  return zeilen
}

/** Typnamen, Schlüssel von Objektliteralen und Import-/Exportnamen sind keine Zugriffe. */
function istZugriff(n: ts.Identifier): boolean {
  const p = n.parent
  if (ts.isTypeReferenceNode(p) || ts.isTypeQueryNode(p)) return false
  if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isPropertyDeclaration(p)) && p.name === n) return false
  if (ts.isBindingElement(p) && p.propertyName === n) return false
  if (ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) return false
  return true
}

function imTry(n: ts.Node): boolean {
  for (let k: ts.Node = n; k.parent; k = k.parent) {
    const vater = k.parent
    if (ts.isTryStatement(vater) && vater.tryBlock === k) return true
    if (ts.isFunctionLike(vater)) return false
  }
  return false
}

/**
 * Bewertet den Bestand: je Datei die gefundenen Zeilen gegen die Ausnahmeliste (Höchstzahl je Datei, Dateien ohne Eintrag: 0).
 * `verstoesse` machen den Wächter rot, `warnungen` (Bestand unter der Höchstzahl: Ausnahme senken) nicht.
 */
export function bewerteSpeicherBestand(
  jeDatei: Record<string, number[]>,
  ausnahmen: Record<string, { max: number }>,
): { verstoesse: string[]; warnungen: string[] } {
  const verstoesse: string[] = []
  const warnungen: string[] = []
  for (const [datei, zeilen] of Object.entries(jeDatei)) {
    const erlaubt = ausnahmen[datei]?.max ?? 0
    if (zeilen.length > erlaubt) verstoesse.push(`${datei}: ${zeilen.length} ungeschützte Stelle(n) (erlaubt ${erlaubt}) in Zeile ${zeilen.join(', ')}`)
    else if (zeilen.length < erlaubt) warnungen.push(`${datei}: ${zeilen.length} ungeschützte Stelle(n) unter der Höchstzahl ${erlaubt}, Ausnahme senken`)
  }
  return { verstoesse, warnungen }
}
