/**
 * Vorfilter der Wächter, die Quelltext als Syntaxbaum lesen (22.12.2026): Kann ein Name oder eine Zeichenkette mit einem der `namen` in `text` stehen?
 * `false` nur, wenn es sicher keine gibt; dann entfällt der Syntaxbaum.
 *
 * Der Syntaxbaum liefert den entschlüsselten Text: `'D\ate'` und `'D\x61te'` heißen beide „Date“. Ein Rückstrich vor einem gewöhnlichen Zeichen fällt darum
 * vor dem Suchen weg. Schreibweisen, die ein Zeichen verschlüsseln (`\u`, `\x`, oktal) oder eine Zeile fortsetzen, werden immer geparst; die übrigen (`\n`,
 * `\t` …) ergeben Steuerzeichen, die in keinem Namen vorkommen.
 */
const VERSCHLUESSELT = /\\(?:[ux0-7]|[\r\n\u2028\u2029])/

export function kannEnthalten(text, namen) {
  if (VERSCHLUESSELT.test(text)) return true
  const roh = text.includes('\\') ? text.replaceAll('\\', '') : text
  return namen.some((n) => roh.includes(n))
}
