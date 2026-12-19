/**
 * Quellname einer namenlosen Funktion aus der Quellkarte (Sourcemap) des Bündels, für tools/hauptthread-messen.mjs.
 * Das V8-Profil nennt benannte Pfeilfunktionen und useCallback-Rückgaben „(anonym)“, weil die Funktion erst im Bündeltext einen
 * Namen trägt (`n=(e)=>…`, `n=a.useCallback(()=>…)`), die Position der Funktion aber auf Parameter oder Klammer zeigt.
 * Aufgelöst wird nur, was die Quellkarte belegt (Eintrag in `names` genau an der Stelle der Kennung, sonst die unveränderte Kennung
 * im Quelltext); sonst `undefined`. Ein erfundener Name kommt nie heraus.
 */
import { sourceContentFor, traceSegment } from '@jridgewell/trace-mapping'
import { nameOffset } from './hauptthread-auswertung.mjs'

/** Zeichenabstand im Text zu Zeile (ab 0) und Spalte. */
export function offsetAn(text, zeile, spalte) {
  let von = 0
  for (let z = 0; z < zeile; z++) {
    const naechste = text.indexOf('\n', von)
    if (naechste < 0) return -1
    von = naechste + 1
  }
  return von + spalte
}

/**
 * Quellname der Kennung, die im Bündeltext bei `offset` beginnt: der `names`-Eintrag des Karten-Segments, das genau dort beginnt;
 * ohne Eintrag (nicht umbenannt) die Kennung im Quelltext an der abgebildeten Stelle, wenn sie dem Bündeltext gleicht. Sonst undefined.
 */
export function kennungsName(karte, text, offset) {
  const davor = text.slice(0, offset)
  const zeile = davor.split('\n').length - 1
  const spalte = offset - (davor.lastIndexOf('\n') + 1)
  const seg = traceSegment(karte, zeile, spalte)
  if (!seg || seg[0] !== spalte) return undefined
  if (seg.length >= 5) return karte.names[seg[4]]
  const quelle = karte.sources[seg[1]] && sourceContentFor(karte, karte.resolvedSources[seg[1]])
  const zeilen = quelle?.split('\n')[seg[2]]
  const bundel = /^[\w$]+/.exec(text.slice(offset, offset + 64))?.[0]
  return zeilen !== undefined && /^[\w$]+/.exec(zeilen.slice(seg[3], seg[3] + 64))?.[0] === bundel ? bundel : undefined
}

const FUNKTIONSANFANG = /^(?:async\b\s*)?(?:\(|function\b|[\w$]+\s*=>)/

/**
 * Funktion als erstes Argument von `useCallback` an einer Zuweisung (`n=a.useCallback(()=>…`): Name der Zuweisung, wenn die Karte
 * den Aufruf als „useCallback“ ausweist. Das Ergebnis des Aufrufs ist die Funktion selbst, deshalb trägt sie den Namen der Konstante.
 */
function useCallbackName(karte, text, offset) {
  if (!FUNKTIONSANFANG.test(text.slice(offset, offset + 32))) return undefined
  const von = Math.max(0, offset - 120)
  const m = /([\w$]+)\s*=\s*([\w$]+(?:\.[\w$]+)*)\s*\(\s*$/.exec(text.slice(von, offset))
  if (!m) return undefined
  const aufruf = von + m.index + m[0].indexOf(m[2], m[1].length) + m[2].lastIndexOf('.') + 1
  if (kennungsName(karte, text, aufruf) !== 'useCallback') return undefined
  return kennungsName(karte, text, von + m.index)
}

/**
 * Quellname der Funktion, die im Bündeltext (`text`) an Zeile (ab 1, wie die Quellkarte) und Spalte beginnt, oder undefined.
 * `karte` ist eine TraceMap. Deklaration und Pfeilfunktion an einer Konstante oder Eigenschaft: Kennung dahinter bzw. davor
 * (nameOffset); useCallback-Rückgabe an einer Konstante: die Konstante.
 */
export function quellName(karte, text, zeile1, spalte) {
  const offset = offsetAn(text, zeile1 - 1, spalte)
  if (offset < 0 || offset > text.length) return undefined
  const kennung = nameOffset(text, offset)
  if (kennung !== offset) return kennungsName(karte, text, kennung)
  return useCallbackName(karte, text, offset)
}
