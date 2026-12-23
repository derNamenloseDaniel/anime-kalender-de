/**
 * **Wann beginnt eine Disc-Reihe?** Der früheste Tag der Liste ist nur dann ihr Beginn, wenn sie auch einen Beginn führt: Band 1, eine Gesamtausgabe
 * oder eine Ausgabe ohne Bandnummer (Film). Boruto steht bei aniSearch erst ab „Vol. 09“ (20.04.2023); der Tag galt als „Auf Deutsch seit“,
 * obwohl die deutsche Fassung Jahre älter ist (Issue 7875, 23.12.2026: 57 Titel ohne Beginn in der Liste, 16 davon mit diesem Tag als Angabe).
 *
 * Gezählt wird, was auf der Ausgabe steht: Teil 2 mit eigener Zählung („Vol. 1/2“) hat einen Beginn, Teil 2 mit fortlaufender („Vol. 3/4“) nicht.
 */
import type { Ausgabe } from '../extract-disc-ausgaben.ts'

export type DiscAusgabe = Pick<Ausgabe, 'edition' | 'datum' | 'kurz'>

const BAND = /\b(?:Vol|Volume|Band|Box|Part|Teil)\.?\s*(\d+)(\s*[-–+]\s*\d+)?/gi
const BRUCH = /\b(\d+)\s*\/\s*\d+\b/

/**
 * Trägt die Ausgabe den Anfang der Reihe? Entscheidend ist die letzte Bandangabe („Teil 2 - Vol. 1/2“ ist Band 1). Ein Sammelpack aus mehreren
 * Boxen („Set: Box 1-5“, Black Clover, 2026) ist eine Neuauflage und belegt keinen Beginn.
 */
export function istReihenbeginn(a: Pick<DiscAusgabe, 'edition' | 'kurz'>): boolean {
  const name = a.kurz || a.edition
  const band = [...name.matchAll(BAND)].at(-1)
  if (band?.[2]) return false
  const nummer = band?.[1] ?? BRUCH.exec(name)?.[1]
  return nummer === undefined || Number(nummer) <= 1
}

/** Der früheste Tag der Liste und ob er als Beginn der Reihe taugt; `undefined` ohne einen einzigen Tag. */
export function discBeginn(ausgaben: readonly DiscAusgabe[]): { tag: string; belegt: boolean } | undefined {
  let tag: string | undefined
  let belegt = false
  for (const a of ausgaben) {
    if (!a.datum) continue
    if (tag === undefined || a.datum < tag) tag = a.datum
    belegt ||= istReihenbeginn(a)
  }
  return tag === undefined ? undefined : { tag, belegt }
}
