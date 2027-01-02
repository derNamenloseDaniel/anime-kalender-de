import { istEigenerTitel } from '../../shared/eigene-titel.ts'

/**
 * Wird `a` beim Verbinden zweier Reihen der Kopf? Die kleinere Kennung gewinnt, in aller Regel die erste Staffel. Ein eigener Titel
 * (`data/eigene-titel.yaml`) wird es nie, solange ein Katalogtitel in der Reihe steht: Seine Kennung liegt unter denen von aniSearch, und
 * unter der Kennung des Kopfes liegen Folgentitel und Reihenname (Miraculous, 02.01.2027: Mit Staffel 5 als Kopf verloren Staffel 2 bis 4 ihre Folgentitel).
 */
export function istKopfVor(a: number, b: number): boolean {
  return istEigenerTitel(a) === istEigenerTitel(b) ? a < b : istEigenerTitel(b)
}
