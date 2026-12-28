/**
 * Beleg statt Titel (27.12.2026, Demon Slayer): Gehört die Seite eines Handbelegs einem anderen Titel, stellte der Bestandsbau
 * den ganzen Titel zurück. Jetzt liest der Lader (`dub-confirmed.ts`) nur diesen Block nicht; Weg, Folgen und Termin aus ihm
 * entstehen gar nicht erst. Welche Blöcke, sagt die Prüfung `check-handbeleg-notizseite-bestand.ts` über `BAU_QUARANTAENE`.
 * Den Lader liest auch der Worker-Typlauf; `quarantaene.ts` zöge die News-Kette hinein, darum steht das Lesen der Liste hier.
 */
import { readFileSync } from 'node:fs'
import { blockSeiten, type BlockSeite } from './handbeleg-notizseite.ts'
import type { QuarantaeneEintrag } from '../../tools/quarantaene.mjs'
import type { AusgesetzterBeleg } from '../../shared/meta-typ.ts'

/** Die JSON-Liste in der Datei aus `BAU_QUARANTAENE` (setzt nur `tools/commit-data.sh`); ohne Variable nichts. */
export function ladeBauListe(pfad: string | undefined): QuarantaeneEintrag[] {
  return pfad ? (JSON.parse(readFileSync(pfad, 'utf8')) as QuarantaeneEintrag[]) : []
}

/** Die Handbelege (Titel und Seite), die der Bau nicht verwenden soll. */
export function ladeBelegSperren(pfad = process.env.BAU_QUARANTAENE): AusgesetzterBeleg[] {
  return ladeBauListe(pfad).flatMap(({ titleId, beleg, pruefung, grund }) => (beleg ? [{ titleId, beleg, pruefung, grund }] : []))
}

/** Erweitert das Sieb der Lader (`weg`) um die ausgesetzten Belege. */
export function oderAusgesetzt<T extends BlockSeite>(weg: (block: T) => boolean, sperren: readonly AusgesetzterBeleg[] = ladeBelegSperren()): (block: T) => boolean {
  if (!sperren.length) return weg
  return (b) =>
    weg(b) || (b.platform === 'primevideo' && sperren.some((s) => s.titleId === b.anilistId && blockSeiten(b).includes(s.beleg)))
}
