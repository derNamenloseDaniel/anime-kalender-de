/** Was die Suche an Tippfehlern verzeiht (aus search.ts ausgelagert, 28.12.2026; Regeln im Kopf von search.ts). */
import { woerter } from './such-text.ts'

/** Buchstabenpaare eines Wortes ohne Doppelte, jedes Paar als eine Zahl, in die Liste `raus` geschrieben. */
function bigramme(w: string, raus: number[]): number[] {
  raus.length = 0
  for (let i = 1; i < w.length; i++) {
    const paar = w.charCodeAt(i - 1) * 65_536 + w.charCodeAt(i)
    if (!raus.includes(paar)) raus.push(paar)
  }
  return raus
}

/** Paare des gerade verglichenen Wortes: eine Liste für alle Vergleiche, sonst entstünde je Titelwort eine neue. */
const wortPaare: number[] = []

/** Dice-Koeffizient über Buchstabenpaare: 0 = nichts gemein, 1 = gleich. `A` sind die Paare des Suchworts, der Aufrufer bildet sie einmal. */
function aehnlichkeit(A: number[], b: string): number {
  const B = bigramme(b, wortPaare)
  let gemeinsam = 0
  for (const paar of A) if (B.includes(paar)) gemeinsam++
  return (2 * gemeinsam) / (A.length + B.length)
}

/** Die eine Tabellenzeile von `abstand`, für jeden Vergleich wiederverwendet. */
const zeile: number[] = []

/**
 * Levenshtein-Abstand, abgebrochen sobald `max` überschritten ist.
 *
 * Der Abbruch ist kein Feinschliff: Die Suche läuft bei jedem Tastendruck über tausende Titel mit je einem halben Dutzend Namensfeldern.
 * Eine Zeile genügt (27.12.2026): Mit einer neuen Liste je Zeile dauerte dieselbe Suche gut dreimal so lang.
 */
function abstand(a: string, b: string, max: number): number {
  const n = b.length
  if (Math.abs(a.length - n) > max) return max + 1
  for (let j = 0; j <= n; j++) zeile[j] = j
  for (let i = 1; i <= a.length; i++) {
    const zeichen = a.charCodeAt(i - 1)
    let schraeg = i - 1
    let links = i
    let zeilenMin = i
    zeile[0] = i
    for (let j = 1; j <= n; j++) {
      const oben = zeile[j]
      const wert = Math.min(links + 1, oben + 1, schraeg + (zeichen === b.charCodeAt(j - 1) ? 0 : 1))
      zeile[j] = wert
      schraeg = oben
      links = wert
      if (wert < zeilenMin) zeilenMin = wert
    }
    if (zeilenMin > max) return max + 1
  }
  return zeile[n]
}

/** Wie viele Tippfehler ein Wort dieser Länge verzeiht. */
function toleranz(laenge: number): number {
  // Zwei Zeichen tragen zu wenig Information: „sa" wäre einen Schritt von „so",
  // „la", „sao" und zwanzig weiteren entfernt.
  if (laenge <= 2) return 0
  if (laenge <= 6) return 1
  return 2
}

const AEHNLICH_AB = 0.6
/**
 * Mindestlänge für den Vergleich gemeinsamer Anfänge — **auf beiden Seiten**.
 *
 * Die Untergrenze stand zunächst nur auf dem Suchwort. Ergebnis: Der sinnlose
 * Begriff „xqzvwkkk" lieferte 33 Titel, weil irgendein Titel ein einbuchstabiges
 * Wort enthielt und „xqzvwkkk".startsWith("x") zutrifft. Ein Präfix ist nur
 * dann ein Hinweis, wenn es selbst etwas aussagt.
 */
const PRAEFIX_AB = 4

/** Trifft ein Suchwort ungefähr auf eines der Wörter im Heuhaufen? */
export function wortTrifftUngefaehr(suchwort: string, heuhaufen: string[]): boolean {
  const tol = toleranz(suchwort.length)
  if (!tol) return false
  const paare = suchwort.length >= 5 ? bigramme(suchwort, []) : undefined
  for (const wort of heuhaufen) {
    // Ein gemeinsamer Anfang ist ein starkes Signal: „aesthetic" gegen
    // „aesthetica".
    if (
      suchwort.length >= PRAEFIX_AB &&
      wort.length >= PRAEFIX_AB &&
      (wort.startsWith(suchwort) || suchwort.startsWith(wort))
    ) {
      return true
    }
    if (abstand(suchwort, wort, tol) <= tol) return true
    if (paare && wort.length >= 5 && aehnlichkeit(paare, wort) >= AEHNLICH_AB) return true
  }
  return false
}

/** Stufe 2: Jedes Suchwort muss einem Titelwort ähneln. */
export function trifftUngefaehr(suchwoerter: string[], titelFelder: string[]): boolean {
  if (!suchwoerter.length) return false
  const heu = titelFelder.flatMap((f) => woerter(f))
  if (!heu.length) return false
  return suchwoerter.every((w) => heu.some((h) => h.includes(w)) || wortTrifftUngefaehr(w, heu))
}

/** Summe der kleinsten Tippabstände je Suchwort zu einem Titelwort — für die Reihenfolge in Stufe 3. */
export function tippAbstand(suchwoerter: string[], titelFelder: string[]): number {
  const heu = titelFelder.flatMap((f) => woerter(f))
  return suchwoerter.reduce((summe, w) => summe + Math.min(...heu.map((h) => abstand(w, h, 3))), 0)
}
