/**
 * Marken mit fester Schreibweise: Aus den Kennungen der Quellen wird sonst „Rtl+“ neben dem Kanal „RTL+“ (25.12.2026). Eigene Datei,
 * damit die Seite eine gespeicherte Anbieterwahl angleichen kann, ohne die Anbietertabellen zu laden.
 */
const MARKEN: Record<string, string> = { Rtl: 'RTL', Hbo: 'HBO', Ard: 'ARD', Zdf: 'ZDF', Zdftivi: 'ZDFtivi', Prosieben: 'ProSieben', Kixi: 'KIXI', 'Apple Tv': 'Apple TV' }
const MARKEN_MUSTER = new RegExp(`\\b(?:${Object.keys(MARKEN).join('|')})\\b`, 'g')

/** „Wow“ nur als ganzer Name: „Wow Fiction“ ist ein anderer Kanal. */
export const markenSchreibweise = (name: string): string => (name === 'Wow' ? 'WOW' : name.replace(MARKEN_MUSTER, (m) => MARKEN[m]!))
