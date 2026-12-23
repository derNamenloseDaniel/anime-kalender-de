/**
 * **Ein Shop-Termin steht erkennbar da.** „ab dem 19. Februar 2027 im polyband-Shop und ab dem 26. Februar 2027 im regulären Handel“:
 * Übernimmt der Bau den Shop-Tag, trägt der Name den Shop („Kill Blue (polyband-Shop)“), sonst sieht er neben dem Handelstermin derselben
 * Ausgabe wie ein zweiter Band aus. Nur wenn der Satz zum Tag selbst den Shop nennt; `discSchluessel` streicht die Klammer beim Vergleichen.
 */
import { monthName } from '../../shared/time.ts'

export function shopZusatz(dates: { iso?: string; context: string }[] | undefined, tag: string): string {
  const [jahr, monat, t] = tag.split('-')
  const satz = new RegExp(`\\b${Number(t)}\\. ${monthName(Number(monat) - 1)} ${jahr} im ([A-Za-zÄÖÜäöü]+-Shop)\\b`)
  for (const d of dates ?? []) {
    const m = d.iso === tag && satz.exec(d.context)
    if (m) return ` (${m[1]})`
  }
  return ''
}
