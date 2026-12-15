import { useLang } from '../lib/i18n.tsx'
import { useNeueVersion } from '../lib/neue-version.ts'
import { neuLadenAufWunsch } from '../lib/neu-laden.ts'

/** Reload-Zeichen (zwei Pfeile im Kreis), 16 px, erbt die Textfarbe. */
function NeuLadenZeichen() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M20 12a8 8 0 1 1-2.5-5.8" />
      <path d="M20 4v5h-5" />
    </svg>
  )
}

/**
 * **Hinweis „Neue Version verfügbar"** (Daniel, 15.12.2026): oranges Element direkt unter dem Logo, eine Zeile, Reload-Zeichen und Text.
 * `absolute` im Kopf (`sticky` = Bezugsrahmen): verschiebt nichts (CLS 0). Der Rahmen mit `role="status"` steht immer da, damit der Screenreader die
 * Änderung meldet; erst der Knopf erscheint, sobald die Erkennung (`aktualisierung.ts`) eine neue Fassung meldet. Klick = Cache leeren, Lesestelle merken, neu laden.
 */
export function NeueVersionHinweis() {
  const { t } = useLang()
  const da = useNeueVersion()
  return (
    <div role="status" className="pointer-events-none absolute left-4 top-full z-40 mt-1.5 max-w-[calc(100vw-2rem)] sm:left-6 lg:left-10">
      {da && (
        <button
          type="button"
          onClick={() => void neuLadenAufWunsch()}
          className="pointer-events-auto inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-ak-neu-rand bg-ak-neu px-4 text-sm font-semibold text-ak-auf-neu shadow-lg transition hover:brightness-95"
        >
          <NeuLadenZeichen />
          {t('kopf.neueVersion')}
        </button>
      )}
    </div>
  )
}
