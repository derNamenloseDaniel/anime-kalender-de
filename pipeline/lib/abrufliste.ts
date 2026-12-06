/**
 * Welche AniList-Kennungen der Datenlauf für den Kennungs-Weg (`data/cache/anilist-by-id.json`) in Betracht zieht, bevor `zuHolen` die schon
 * gecachten aussortiert: aufgelöste kuratierte Titel plus die Kennungen der Handwege. Reine Einheit, kein Netz.
 */
export function kuratierteAbrufliste(aufgeloest: Record<string, number>, handKennungen: number[]): number[] {
  return [...new Set([...Object.values(aufgeloest), ...handKennungen])]
}
