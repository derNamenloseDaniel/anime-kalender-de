/**
 * „Part N" als Staffel statt als Teil (Lupin III. Part 1–6: jede Part ist eine eigene Serie).
 * Die Namen kommen schon eingedeutscht herein („Part 6" → „Teil 6", siehe `eindeutschenStaffel`).
 */
const ROEMISCH: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 }

/** „… Teil 6" / „… Part V" am Namensende als Zahl; ein Name mit Staffelangabe („Staffel 2 - Teil 2") liefert nichts. */
export function partNummer(name: string): number | undefined {
  if (/Staffel\s+\d+/i.test(name)) return undefined
  const m = /(?:^|[\s:–—-])(?:Teil\s+(\d+)|Part\s+([IVX]+))\s*$/i.exec(name)
  if (!m) return undefined
  return m[1] ? Number(m[1]) : ROEMISCH[m[2]!.toUpperCase()]
}

/**
 * Zählt die Reihe „Part N" als Staffel? Ja, wenn schon der erste Eintrag „Part 1" heißt und mindestens drei
 * Einträge eine Part-Nummer tragen. Ohne „Part 1" am Anfang bleibt „Part 2" die zweite Hälfte einer Staffel
 * (Kengan Ashura, Saint Seiya: Battle for Sanctuary).
 */
export function zaehltPartAlsStaffel(namenNachAusstrahlung: string[]): boolean {
  if (partNummer(namenNachAusstrahlung[0] ?? '') !== 1) return false
  return namenNachAusstrahlung.filter((n) => partNummer(n) !== undefined).length >= 3
}

/** Ein „Teil N" am Namensende (auch „(Teil 2)", römisch): Basisname davor und Nummer; für die eingedeutschte Form („Part 2", „Cour 2" → „Teil 2"). */
function teilAmEnde(name: string): { basis: string; nr: number } | undefined {
  // Linear statt `^(.*?)[\s:–—(-]*\(?\s*Teil…`: erst das Ende finden, dann Trenner rückwärts abstreifen (Messwerte im PR 16.12.2026).
  const m = TEIL_ENDE.exec(name)
  if (!m) return undefined
  let ende = m.index
  while (ende > 0 && TRENNER.test(name[ende - 1]!)) ende--
  const basis = name.slice(0, ende)
  if (!basis || ZEILENENDE.test(basis)) return undefined // `.` im alten Ausdruck stoppte an Zeilenenden
  const nr = /^\d+$/.test(m[1]!) ? Number(m[1]) : ROEMISCH[m[1]!.toUpperCase()]
  return nr ? { basis, nr } : undefined
}
const TEIL_ENDE = /Teil\s+(\d+|[IVX]+)\s*\)?\s*$/i
const TRENNER = /[\s:–—(-]/
const ZEILENENDE = /[\n\r\u2028\u2029]/

/** Die Wörter eines Namens ohne Reihenfolge und Satzzeichen („Saint Seiya: Knights of the Zodiac" = „Knights of the Zodiac: Saint Seiya"). */
function woerter(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort().join(' ')
}

/**
 * Ist dieser Name der zweite (dritte …) Teil einer früheren Staffel, auch ohne den Reihennamen davor?
 * Ja, wenn er auf „Teil N" (N ≥ 2) endet und sein Basisname dieselben Wörter hat wie ein früherer Eintrag
 * (mit oder ohne dessen eigenes „Teil 1"): „Attack on Titan: Finale Staffel Teil 2" nach „… Finale Staffel".
 * Liefert den jüngsten solchen Eintrag. Staffelangaben im Namen („Staffel 2 Teil 2") gehören zum Basisnamen und müssen beim früheren Eintrag ebenso stehen.
 */
export function teilEinerFrueherenStaffel<T extends { name: string }>(name: string, fruehere: T[]): { eintrag: T; nr: number } | undefined {
  const ende = teilAmEnde(name)
  if (!ende || ende.nr < 2) return undefined
  const gesucht = woerter(ende.basis)
  for (const e of fruehere.slice().reverse()) {
    if (woerter(teilAmEnde(e.name)?.basis ?? e.name) === gesucht) return { eintrag: e, nr: ende.nr }
  }
  return undefined
}

/** Ein abschließendes Teil-Merkmal „- Phase 1“, „Part 2“, „Teil 2-3“ (auch Spanne): Namensstamm davor, erste und letzte Nummer. */
export function teilMerkmal(name: string): { stamm: string; teil: number; bis?: number } | undefined {
  /* Der Stamm endet auf ein Nicht-Trennzeichen (oder ist ein Zeichen lang): derselbe kürzeste Stamm wie `(.+?)`, ohne quadratische Rückverfolgung über Leerraum (tools/regex-last.mjs). */
  const m = /^(.(?:.*?[^\s:–—-])??)[\s:–—-]+(?:Phase|Part|Teil)\s+(\d+)(?:\s*[-–]\s*(\d+))?\s*$/i.exec(name)
  if (!m?.[1]) return undefined
  return { stamm: m[1], teil: Number(m[2]), bis: m[3] ? Number(m[3]) : undefined }
}
