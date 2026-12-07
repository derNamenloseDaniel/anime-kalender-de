/**
 * Reiter mit eigener Seite im Bau (`/verpasst/`, 07.12.2026): Crawler sehen nichts hinter dem `#`, `#/verpasst` bekam
 * die Vorschau der Startseite. Der Bau legt je Eintrag `dist/<ansicht>/index.html` an (`pipeline/lib/ansicht-seiten.ts`),
 * der Router schreibt beim Reiter diesen Pfad in die Adressleiste (`web/src/lib/router.ts`).
 */
export const ANSICHT_SEITEN = ['verpasst'] as const

export type AnsichtMitSeite = (typeof ANSICHT_SEITEN)[number]

/** Der Pfad einer Ansicht mit eigener Seite (ohne Schrägstriche), sonst `undefined`. */
export function ansichtPfad(ansicht: string | undefined): AnsichtMitSeite | undefined {
  return ANSICHT_SEITEN.find((a) => a === ansicht)
}
