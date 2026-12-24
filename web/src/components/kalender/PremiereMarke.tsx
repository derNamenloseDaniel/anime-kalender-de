import type { PlatformId } from '@shared/types.ts'
import { premiereHinweis, premiereLabel, type PremiereVorher } from '@shared/premiere.ts'
import { Tooltip } from '../ui.tsx'

/** „Premiere“ bzw. „Premiere*“ (mit Tooltip, wenn es die Fassung vorher auf Disc oder im Kino gab). */
export function PremiereMarke({ platform, vorher, vorherDatum, className }: { platform: PlatformId; vorher?: PremiereVorher; vorherDatum?: string; className: string }) {
  const marke = (
    <span className={`rounded-full bg-ak-akzent text-[11px] font-extrabold uppercase tracking-wider text-ak-auf-akzent ${className}`}>
      {premiereLabel(vorher)}
    </span>
  )
  return vorher ? (
    <Tooltip text={premiereHinweis(platform, vorher, vorherDatum)} seite="oben">
      {marke}
    </Tooltip>
  ) : (
    marke
  )
}
