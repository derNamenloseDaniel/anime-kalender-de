/**
 * Wächter gegen einen ADN-Abzug, der einer Serie alle deutschen Tonspuren nimmt.
 *
 * Am 29.11.2026 lieferte ein Rohabzug für Serie 561 kein einziges `vde`; Sailor Moon R verlor kurz sein
 * ADN-Urteil, der nächste Abzug heilte es. Der Sprachriegel kennt nur die französische Sicht, dieser Fall
 * trug gar keine Kürzel. Gemessen an der Git-Historie von `data/adn-raw` (300 Commits, 3079 Dateivergleiche):
 * 11 Serien fielen von `vde` > 0 auf 0, alle im Lauf vom 28.10.2026 (französische Sicht, vom Riegel gedeckt).
 *
 * Der alte Stand bleibt, der Abzug wird nicht abgelegt. Das löscht nichts: `adn-vde-historie.ts` hält jedes
 * einmal gesehene `vde` ohnehin fest, ein echter Rückzug durch ADN ändert deshalb kein Urteil im Bau.
 */
type MitSprachen = { languages?: string[] }

const traegtVde = (video: MitSprachen) => (video.languages ?? []).includes('vde')

/** Hatte das alte Archiv mindestens ein `vde`, und trägt der neue, nicht leere Abzug keines mehr? */
export function verliertVde(alt: MitSprachen[] | undefined, neu: MitSprachen[]): boolean {
  return !!alt?.some(traegtVde) && neu.length > 0 && !neu.some(traegtVde)
}
