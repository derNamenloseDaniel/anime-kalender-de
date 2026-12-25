/** Die Regel des aniSearch-Sammlers, was draußen bleibt (Kennzeichen 18+ am Cover, Hauptgenre Hentai oder das Schlagwort „Keine Jugendfreigabe"). */
export const istHentaiAniSearch = (r: { cover?: { nsfw?: number | null }; genres?: { main?: string[]; tags?: string[] } }): boolean =>
  r.cover?.nsfw === 18 || /hentai/i.test(r.genres?.main?.[0] ?? '') || (r.genres?.tags ?? []).includes('Keine Jugendfreigabe')
