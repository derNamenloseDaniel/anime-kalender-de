import { useLang } from '../../lib/i18n.tsx'
import { anteilStufe, bezugFolgen, type AnteilStufe } from '../../lib/verpasst-anteil.ts'

/* Ganze Klassennamen, damit Tailwind sie findet; Farben je Stufe in `styles.css` (`--ak-anteil-1…4`, gelb bis rot). */
const ZAHL: Record<AnteilStufe, string> = { 1: 'text-ak-anteil-1', 2: 'text-ak-anteil-2', 3: 'text-ak-anteil-3', 4: 'text-ak-anteil-4' }
const BALKEN: Record<AnteilStufe, string> = { 1: 'bg-ak-anteil-1', 2: 'bg-ak-anteil-2', 3: 'bg-ak-anteil-3', 4: 'bg-ak-anteil-4' }

/**
 * **Die wertvolle Information der Karte** (Daniel, 15.12.2026): wie viele Folgen offen sind („11 Folgen verpasst“), mit Bezug und Anteil
 * („von 7 erschienenen“, Balken), gefärbt nach Stufe (`anteilStufe`). Bedeutung nie nur über Farbe: Zahl, Wort, Balkenlänge; der Vorlesetext nennt Anzahl und Bezug,
 * Balken und Bezug sind dafür stumm. Ohne Bezug (`bezugFolgen`) bleibt die Zahl ohne Balken und ohne Stufenfarbe.
 */
export function VerpasstMarke({ anzahl, gesamt, erschienen }: { anzahl: number; gesamt?: number; erschienen: number }) {
  const { t } = useLang()
  const bezug = bezugFolgen(gesamt, erschienen)
  const stufe = anteilStufe(anzahl, bezug)
  const prozent = bezug ? Math.min(100, Math.max(6, Math.round((anzahl / bezug.zahl) * 100))) : 0
  return (
    <span data-stufe={stufe} className="flex min-w-0 flex-col gap-1">
      <span className="flex items-baseline gap-1.5">
        <b className={`text-2xl font-extrabold leading-none tabular-nums ${stufe ? ZAHL[stufe] : 'text-ak-text'}`} aria-hidden="true">{anzahl}</b>
        <span className="whitespace-nowrap text-[11px] font-bold" aria-hidden="true">{t(anzahl === 1 ? 'verpasst.anzahlEins' : 'verpasst.anzahlMehr')}</span>
        <span className="sr-only">
          {bezug ? t(bezug.art === 'gesamt' ? 'verpasst.anteilGesamt' : 'verpasst.anteilErschienen', { a: anzahl, n: bezug.zahl }) : `${anzahl} ${t(anzahl === 1 ? 'verpasst.anzahlEins' : 'verpasst.anzahlMehr')}`}
        </span>
      </span>
      {bezug && stufe && (
        /* Spur in eigener Zeile: Neben dem Bezug bekam sie nur den Rest (5 bis 84 px bei je 100 %). */
        <span className="flex flex-col gap-0.5" aria-hidden="true">
          <span className="h-1.5 w-full overflow-hidden rounded-full bg-ak-flaeche-3">
            <span data-anteil={prozent} className={`block h-full rounded-full ${BALKEN[stufe]}`} style={{ width: `${prozent}%` }} />
          </span>
          <span className="whitespace-nowrap text-[11px] text-ak-leise">{t(bezug.art === 'gesamt' ? 'verpasst.vonGesamt' : 'verpasst.vonErschienen', { n: bezug.zahl })}</span>
        </span>
      )}
    </span>
  )
}
