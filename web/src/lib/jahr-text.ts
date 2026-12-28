/** Die Jahrzehnte des Jahresfilters, wie die Adresse sie schreibt (`jahr-filter.ts`). */
export const JAHRZEHNTE = [199, 198, 197, 196]

/** „2024“, „1990er“, „vor 1970“. */
export const jahrText = (wert: number): string => (wert === 196 ? 'vor 1970' : JAHRZEHNTE.includes(wert) ? `${wert}0er` : String(wert))
