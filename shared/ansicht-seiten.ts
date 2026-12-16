/**
 * Reiter mit eigener Seite im Bau (`/verpasst/`, 07.12.2026): Crawler sehen nichts hinter dem `#`, `#/verpasst` bekam
 * die Vorschau der Startseite. Der Bau legt je Eintrag `dist/<ansicht>/index.html` an (`pipeline/lib/ansicht-seiten.ts`)
 * mit eigenem Vorschaubild (`public/og/ansicht-<ansicht>.jpg`, `pipeline/lib/og-ansicht.ts`),
 * der Router schreibt beim Reiter diesen Pfad in die Adressleiste (`web/src/lib/router.ts`).
 * Alle Reiter außer Woche (die Startseite mit dem Tagesbild) stehen hier (16.12.2026, Auftrag: Vorschaubild je Unterseite).
 */
export const ANSICHT_SEITEN = ['monat', 'datenbank', 'news', 'saison', 'abo', 'newsletter', 'quellen', 'verpasst', 'entdecken', 'impressum', 'datenschutz'] as const

export type AnsichtMitSeite = (typeof ANSICHT_SEITEN)[number]

/** Der Pfad einer Ansicht mit eigener Seite (ohne Schrägstriche), sonst `undefined`. */
export function ansichtPfad(ansicht: string | undefined): AnsichtMitSeite | undefined {
  return ANSICHT_SEITEN.find((a) => a === ansicht)
}
