/**
 * Art eines Titels in dem Wort, das Besucher verstehen: Serie, Film, Special. Eine Zuordnung für Panel, Reihenliste und alles Weitere,
 * damit überall dasselbe Wort steht (Issue 7914). „TV“, „ONA“ und „OVA“ nennen den Vertriebsweg, nicht, was man bekommt.
 */
export type Titelart = 'serie' | 'kurzserie' | 'film' | 'special' | 'musikvideo'

export const TITELART_WORT: Record<Titelart, string> = {
  serie: 'Serie',
  kurzserie: 'Kurzserie',
  film: 'Film',
  special: 'Special',
  musikvideo: 'Musikvideo',
}

/** Folgen unter so vielen Minuten machen eine Serie zur Kurzserie (AniList zählt `TV_SHORT` unter 15 Minuten). */
export const KURZSERIE_UNTER_MIN = 16

/** Ohne bekanntes Format `undefined`: die Art wird dann nicht behauptet. */
export function titelartVon(t: { format?: string; episodes?: number; runtimeMin?: number }): Titelart | undefined {
  switch (t.format) {
    case 'MOVIE':
      return 'film'
    case 'SPECIAL':
      return 'special'
    case 'MUSIC':
      return 'musikvideo'
    case 'TV_SHORT':
      return 'kurzserie'
    case 'OVA':
    case 'ONA':
      /* Eine einzelne Folge außerhalb des Fernsehens ist keine Serie; ein Film ist sie nach der Quelle auch nicht. */
      if (t.episodes === 1) return 'special'
      /* Ohne Folgenzahl kann es Einzelstück oder Serie sein: dann steht keine Art da. */
      if (t.episodes === undefined) return undefined
      break
    case 'TV':
      break
    default:
      return undefined
  }
  return t.runtimeMin && t.runtimeMin < KURZSERIE_UNTER_MIN ? 'kurzserie' : 'serie'
}
