import type { Release } from '@shared/types.ts'
import { FolgenBereich } from './folgen-bereich.tsx'
import { erschieneneFuerFolgenliste } from './antwort-regeln.ts'
import type { berechneAntwort } from './antwort-berechnen.ts'

/**
 * Die Folgenliste im `folgen`-Platz des Kastens. Wer noch nachlegt, steht weder hier (Daniel, 27.11.2026: „keine folgen ankündigung info
 * im folgen kasten“) noch im Kopf des Kastens (09.12.2026: „oben in der roten box darf nur allgemeine info stehen“), sondern als
 * Abzeichen „Fg. 24 ab 12.12.“ an der Pille des Anbieters (`pille-naechste-folge.tsx`).
 */
export function FolgenMitNachlegern({ titleId, wege, antwort, releases, today, laufzeitImKopf, serieBelegt }: {
  titleId: number
  serieBelegt?: boolean
  wege: { from: number; to: number }[]
  laufzeitImKopf?: boolean
  antwort: ReturnType<typeof berechneAntwort>
  releases: Release[]
  today: string
}) {
  return <FolgenBereich titleId={titleId} wege={wege} erschienen={erschieneneFuerFolgenliste(antwort)} laufzeitImKopf={laufzeitImKopf} serieBelegt={serieBelegt} releases={releases} today={today} />
}
