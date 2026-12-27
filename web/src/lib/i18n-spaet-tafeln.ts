import { TEXTE_ANTWORT } from './i18n-antwort.ts'
import { TEXTE_FILTER } from './i18n-filter.ts'
import { TEXTE_HERKUNFT } from './i18n-herkunft.ts'
import { TEXTE_SPRECHER } from './i18n-sprecher.ts'
import { TEXTE_ZEILEN } from './i18n-zeilen.ts'

/** Eigene Tafeln, die nur nachgeladene Ansichten nennen; `i18n-spaet.ts` nimmt sie auf (dort ist die Dateigrenze fast erreicht). */
export const TEXTE_TAFELN = { ...TEXTE_ANTWORT, ...TEXTE_SPRECHER, ...TEXTE_HERKUNFT, ...TEXTE_FILTER, ...TEXTE_ZEILEN }
