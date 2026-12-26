import { useLang } from '../../lib/i18n.tsx'

/** Überschrift und Einleitung von „Verpasst?“. */
export function VerpasstKopf() {
  const { t } = useLang()
  return (
    <>
      <h1 id="verpasst-titel" className="text-xl font-extrabold">
        {t('verpasst.ueberschrift')} – {t('verpasst.ueberschriftDeine')}{' '}
        <span className="text-ak-favorit-text">{t('verpasst.ueberschriftFavoriten')}</span>
      </h1>
      <p className="mt-2 text-ak-leise">{t('verpasst.einleitung')}</p>
    </>
  )
}

/** Statt der Liste: noch kein Favorit bzw. nichts verpasst. */
export function VerpasstNichts({ text }: { text: 'verpasst.leer' | 'verpasst.keineFavoriten' }) {
  const { t } = useLang()
  return <p className="mt-6 text-sm text-ak-leise">{t(text)}</p>
}
