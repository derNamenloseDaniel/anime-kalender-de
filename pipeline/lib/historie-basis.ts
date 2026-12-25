/**
 * Der Git-Stand, gegen den die Wache einen Befund aufschlüsselt (Titel, Wege, Linkprüfung).
 *
 * Läuft der Bau direkt nach einem Bau-Commit, trägt `HEAD` schon die Änderung, die die vorige Zeile noch nicht kannte
 * (10.11.2026 16:55, Sailor Moon Crystal III: Kennzahl rot, aber keine Titelzeile, weil `HEAD` und Arbeitsbaum gleich waren).
 * Deshalb steht in jeder Zeile der `basis`-Commit der Messung, und die nächste Messung schlüsselt gegen diesen auf.
 */
import { execFileSync } from 'node:child_process'

const SHA = /^[0-9a-f]{7,40}$/
const GANZER_SHA = /^[0-9a-f]{40}$/

/** Der ausgelieferte Hauptbestand, relativ zur Wurzel. */
export const TITEL_DATEI = 'public/data/titles.json'

function git(wurzel: string, args: string[]): string | undefined {
  try {
    return execFileSync('git', args, { cwd: wurzel, encoding: 'utf8', timeout: 30000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return undefined
  }
}

/** Der Commit, auf dem gerade gemessen wird; ohne Git undefined. */
export function kopfCommit(wurzel: string): string | undefined {
  return git(wurzel, ['rev-parse', 'HEAD']) || undefined
}

/** Die Prüfsumme, unter der Git den gemessenen Hauptbestand ablegt (`stand` der Zeile); ohne Git oder Datei undefined. */
export function bestandsSumme(wurzel: string): string | undefined {
  return git(wurzel, ['hash-object', TITEL_DATEI]) || undefined
}

/**
 * Liegt der Verweis im Klon? Der Bestandsbau klont flach: Mit `holen` wird genau dieser Inhalt von `origin` nachgeladen (4 MB, unter
 * einer Sekunde), sonst stünde nach jedem Merge zwischen zwei Bauten kein Vergleichsstand bereit.
 */
export function objektDa(wurzel: string, verweis: unknown, holen: boolean): boolean {
  if (typeof verweis !== 'string' || !GANZER_SHA.test(verweis)) return false
  const da = () => git(wurzel, ['cat-file', '-e', verweis]) !== undefined
  if (da()) return true
  return holen && git(wurzel, ['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', 'origin', verweis]) !== undefined && da()
}

/** `basis` der vorigen Zeile, wenn sie gesetzt ist und im Klon vorliegt (flacher Klon!); sonst `HEAD`. */
export function aufschluesselStand(wurzel: string, vorher: object | null): string {
  const basis = (vorher as { basis?: unknown } | null)?.basis
  if (typeof basis !== 'string' || !SHA.test(basis)) return 'HEAD'
  return git(wurzel, ['cat-file', '-e', `${basis}^{commit}`]) === undefined ? 'HEAD' : basis
}
