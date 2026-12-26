import '../../lib/i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import { VerpasstKopf, VerpasstNichts } from './VerpasstKopf.tsx'

/** „Verpasst?“ ohne Favoriten: dasselbe Bild wie `VerpasstView` ohne Einträge, ohne deren Rechnung zu laden. */
export function VerpasstLeer() {
  return (
    <section aria-labelledby="verpasst-titel" className="mx-auto max-w-6xl px-4 py-5">
      <VerpasstKopf />
      <VerpasstNichts text="verpasst.keineFavoriten" />
    </section>
  )
}
