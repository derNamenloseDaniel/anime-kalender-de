import { useLang } from '../lib/i18n.tsx'
import { neuLadenAufWunsch } from '../lib/neu-laden.ts'

/**
 * Knopf „Neue Version verfügbar" anstelle von „Konnte nicht geladen werden", wenn ein Nachlade-Paket fehlt, weil die Seite veraltet ist
 * (16.12.2026: Tab von vor zwei Deploys, `vite:preloadError` hat `neueVersionVerfuegbar()` gesetzt). Gleicher Text und gleiche Wirkung wie der Hinweis im Kopf:
 * Cache leeren, Lesestelle merken, neu laden — nur auf Klick (`neuLadenAufWunsch`). Wer ihn zeigt, entscheidet über `useNeueVersion()`.
 */
export function NeueVersionKnopf() {
  const { t } = useLang()
  return (
    <button
      type="button"
      onClick={() => void neuLadenAufWunsch()}
      className="inline-flex min-h-11 max-w-full cursor-pointer items-center whitespace-nowrap rounded-full border border-ak-neu-rand bg-ak-neu px-4 text-sm font-semibold text-ak-auf-neu hover:underline"
    >
      {t('kopf.neueVersion')}
    </button>
  )
}
