import { useLang } from '../lib/i18n.tsx'
import { useNeueVersion } from '../lib/neue-version.ts'
import { neuLadenAufWunsch } from '../lib/neu-laden.ts'

/** Reload-Zeichen (zwei Pfeile im Kreis), 12 px, erbt die Textfarbe. */
function NeuLadenZeichen() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M20 12a8 8 0 1 1-2.5-5.8" />
      <path d="M20 4v5h-5" />
    </svg>
  )
}

/**
 * **Hinweis „Neue Version verfügbar"** (Daniel, 15.12.2026): kleines Element in der Markenfarbe, ab md direkt am Logo (16.12.2026), darunter unter dem Kopf; eine Zeile, Reload-Zeichen und Text. Mindesthöhe 24 px (WCAG 2.5.8).
 * `absolute` im Kopf (`sticky` = Bezugsrahmen): verschiebt nichts (CLS 0). Der Rahmen mit `role="status"` steht immer da, damit der Screenreader die
 * Änderung meldet; erst der Knopf erscheint, sobald die Erkennung (`aktualisierung.ts`) eine neue Fassung meldet. Klick = Cache leeren, Lesestelle merken, neu laden.
 */
export function NeueVersionHinweis() {
  const { t } = useLang()
  const da = useNeueVersion()
  return (
    <div role="status" className="pointer-events-none absolute left-4 top-full z-40 mt-1 max-w-[calc(100vw-2rem)] sm:left-6 md:left-0 md:mt-0">
      {da && (
        <button
          type="button"
          onClick={() => void neuLadenAufWunsch()}
          className="group pointer-events-auto flex min-h-6 max-w-full cursor-pointer flex-col items-start whitespace-nowrap rounded-xl border border-ak-neu-rand bg-ak-neu px-2.5 py-1 text-left text-ak-auf-neu shadow-md"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold leading-tight group-hover:underline">
            <NeuLadenZeichen />
            {t('kopf.neueVersion')}
          </span>
          {/* Unterzeile (Daniel, 16.12.2026): wo man nachliest, was neu ist. */}
          <span className="text-[11px] font-normal leading-tight">{t('kopf.neueVersionInfo')}</span>
        </button>
      )}
    </div>
  )
}
