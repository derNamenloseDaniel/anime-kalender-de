/**
 * Beleg statt Titel (27.12.2026, Demon Slayer): Gehört die Seite eines Handbelegs einem anderen Titel, stellte der Bestandsbau
 * den ganzen Titel zurück. Jetzt liest der Lader (`dub-confirmed.ts`) nur diesen Block nicht; Weg, Folgen und Termin aus ihm
 * entstehen gar nicht erst. Welche Blöcke, sagt die Prüfung `check-handbeleg-notizseite-bestand.ts` über `BAU_QUARANTAENE`.
 */
import { blockSeiten, type BlockSeite } from './handbeleg-notizseite.ts'
import { ladeBelegSperren } from './quarantaene.ts'
import type { AusgesetzterBeleg } from '../../shared/meta-typ.ts'

/** Erweitert das Sieb der Lader (`weg`) um die ausgesetzten Belege. */
export function oderAusgesetzt<T extends BlockSeite>(weg: (block: T) => boolean, sperren: readonly AusgesetzterBeleg[] = ladeBelegSperren()): (block: T) => boolean {
  if (!sperren.length) return weg
  return (b) =>
    weg(b) || (b.platform === 'primevideo' && sperren.some((s) => s.titleId === b.anilistId && blockSeiten(b).includes(s.beleg)))
}
