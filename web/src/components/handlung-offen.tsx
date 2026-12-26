import type { Translate } from '../lib/i18n.tsx'

/**
 * Steht statt der Handlung, solange wir keine haben (Daniel, 26.12.2026). Titelschrift, kursiv, in einem gestrichelten blauen Feld (Blau = Auskunft):
 * So liest es niemand als Inhalt des Titels, auch ohne Farbe nicht.
 */
export function HandlungOffen({ t }: { t: Translate }) {
  return (
    <p data-handlung-offen className="m-0 rounded-xl border border-dashed border-ak-info bg-ak-info-grund px-3 py-2.5 font-display text-t3 italic text-ak-info-text">
      {t('detail.plotOffen')}
    </p>
  )
}
