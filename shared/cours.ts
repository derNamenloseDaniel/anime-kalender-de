/**
 * **Cours-Tatsache und die Teile 1.1 / 1.2** (Daniel, 20.12.2026, Devils' Crest): Steht belegt, dass eine Serie zwei Cours läuft, zeigt das Panel
 * zwei Teilreiter. Die Zahl je Cour ist eine Schätzung (≈), die Tatsache „zwei Cours“ nicht.
 *
 * Adapter: Das Datenfeld der Cours-Tatsache baut der Auftrag cours-schaetzung-2012; bis dessen Feld im Zweig `zug` liegt, kommt sie aus
 * `data/curated/cours.yaml` (`pipeline/lib/cours.ts`) und steht als `c` in der Detaildatei `folgen/<id>.json`. Nur diese Datei ist anzupassen.
 */

export type CoursBeleg = { name: string; datum: string; url: string; was: string }

/** `fortlaufend`: die Cours laufen am Stück; `geteilt`: nach einer Pause (Split-Cour), der Beginn des zweiten Teils ist offen. */
export type CoursFakt = { art: 'fortlaufend' | 'geteilt'; teile: number; je: number; belege: CoursBeleg[]; tv?: string }

export type CoursTeil = { nr: number; label: string; von: number; bis: number; geplant: boolean }

/** Die Teile eines Titels mit Cours-Tatsache: Teil 1 ist der laufende, jeder weitere „geplant“ (gestrichelt, Zahl geschätzt). */
export function coursTeile(c: CoursFakt): CoursTeil[] {
  if (c.teile < 2 || c.je < 1) return []
  return Array.from({ length: c.teile }, (_, i) => ({ nr: i + 1, label: `1.${i + 1}`, von: i * c.je + 1, bis: (i + 1) * c.je, geplant: i > 0 }))
}

/** Gesamtzahl der Folgen nach Cours-Aussage (geschätzt, ≈); ohne Tatsache 0. */
export function coursGesamt(c: CoursFakt | undefined): number {
  return c && c.teile >= 2 ? c.teile * c.je : 0
}

/** Der Tooltip des geplanten Teils: Ergebnis zuerst, dann Beleg mit Datum; nichts, was keine Quelle sagt. */
export function coursBegruendung(c: CoursFakt): string {
  const belege = c.belege.map((b) => `${b.was} (${b.name}, ${b.datum})`).join('; ')
  const kopf = c.art === 'geteilt' ? `Geschätzt: ${c.teile} Teile, Folgen je Teil ca. ${c.je}, dazwischen Pause.` : `Geschätzt: ${c.teile} Teile, Folgen je Teil ca. ${c.je}, ohne Pause.`
  return [kopf, belege ? `${belege}.` : '', `Üblich sind ${c.je} je Cour.`].filter(Boolean).join(' ')
}
