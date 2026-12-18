/**
 * Doppelfolge „A / B“ (eine Sendung, zwei Folgen; 18.12.2026, Mängelart `tv-sichtung-ohne-folge`, Yuna & Stitch 5027: „Der Riesenstitch / Felix, der
 * Putzteufel“ stehen in der Liste als Folge 4 und 5). Die Sendung trägt die Nummer ihrer **ersten** Hälfte, aber nur, wenn beide Hälften je einzeln in
 * derselben Liste stehen (`nummer`: die Nachschlagefunktion der Liste, `nummerFuer` in `tv-termine.ts`) und unmittelbar aufeinander folgen (b = a + 1);
 * sonst keine Nummer (geraten wird nicht). Das Datenmodell kennt eine Nummer je Sendung (`Release.sendungen[].nr`); die zweite Hälfte steht im
 * Folgentitel der Sendung.
 */
export function doppelfolgeNummer(folge: string, nummer: (haelfte: string) => number | undefined): number | undefined {
  const haelften = folge.split(' / ')
  if (haelften.length !== 2) return undefined
  const [a, b] = haelften.map((h) => nummer(h.trim()))
  return a !== undefined && b !== undefined && b === a + 1 ? a : undefined
}
