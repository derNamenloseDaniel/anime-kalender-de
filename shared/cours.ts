/**
 * **Cours-Tatsache und die Teile 1.1 / 1.2** (Daniel, 20.12.2026, Devils' Crest): Steht belegt, dass eine Serie zwei Cours läuft, zeigt das Panel
 * zwei Teilreiter. Die Zahl je Cour ist eine Schätzung (≈), die Tatsache „zwei Cours“ nicht.
 *
 * Die Tatsache kommt aus `data/curated/cours.yaml` (`pipeline/lib/cours.ts`) und steht als `c` in der Detaildatei `folgen/<id>.json`. Aus derselben
 * Tatsache leitet der Bau die Folgenzahl der Termine ab (`mitCoursZahl`), immer „≈“; woher sie stammt, sagt `coursHinweis`.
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

/**
 * Folgen, die sich planen lassen: am Stück alle, bei einem Split-Cour nur bis zum Ende des Teils, in dem die höchste gesehene Folge liegt.
 * Der nächste Teil hat noch kein Datum; der Wochentakt liefe sonst über die Pause und ergäbe erfundene Termine.
 */
export function coursPlanbar(c: CoursFakt | undefined, gesehen = 0): number {
  const gesamt = coursGesamt(c)
  if (!c || !gesamt || c.art !== 'geteilt') return gesamt
  return Math.min(gesamt, Math.max(1, Math.ceil(gesehen / c.je)) * c.je)
}

/** „2 Cours laut Anime News Network, 10.11.2026“: Tooltip und Kalendereintrag zur „≈“-Zahl. Der erste Beleg trägt die Cours-Aussage. */
export function coursHinweis(c: CoursFakt): string {
  const beleg = c.belege[0]!
  return `${c.teile} Cours${c.art === 'geteilt' ? ' mit Pause' : ''} laut ${beleg.name}, ${beleg.datum}`
}

/** Der Tooltip des geplanten Teils: Ergebnis zuerst, dann Beleg mit Datum; nichts, was keine Quelle sagt. */
export function coursBegruendung(c: CoursFakt): string {
  const belege = c.belege.map((b) => `${b.was} (${b.name}, ${b.datum})`).join('; ')
  const kopf = c.art === 'geteilt' ? `Geschätzt: ${c.teile} Teile, Folgen je Teil ca. ${c.je}, dazwischen Pause.` : `Geschätzt: ${c.teile} Teile, Folgen je Teil ca. ${c.je}, ohne Pause.`
  return [kopf, belege ? `${belege}.` : '', `Üblich sind ${c.je} je Cour.`].filter(Boolean).join(' ')
}
