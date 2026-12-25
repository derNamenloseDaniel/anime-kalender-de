/**
 * Marken mit fester Schreibweise: Aus den Kennungen der Quellen wird sonst „Rtl+“ neben dem Kanal „RTL+“ (25.12.2026). Eigene Datei,
 * damit die Seite eine gespeicherte Anbieterwahl angleichen kann, ohne die Anbietertabellen zu laden. „Wow“ nur als ganzer Name
 * („Wow Fiction“ ist ein anderer Kanal).
 */
const GEMISCHT: Record<string, string> = { Zdftivi: 'ZDFtivi', Prosieben: 'ProSieben', 'Apple Tv': 'Apple TV' }

export const markenSchreibweise = (name: string): string =>
  name.replace(/^Wow$|\b(?:Rtl|Hbo|Ard|Zdftivi|Zdf|Prosieben|Kixi|Apple Tv)\b/g, (m) => GEMISCHT[m] ?? m.toUpperCase())
