import { formatDate } from '@shared/time.ts'
import type { Translate } from '../../lib/i18n.tsx'

/**
 * Das Abzeichen „ab ≈ 10.12.“ einer Pille ohne deutsche Fassung: nur ein künftiger Tag, kurz ohne Jahr (das Abzeichen ist schmal),
 * vorgelesen mit Jahr und „etwa“ statt „≈“.
 * Die Vorgabe `geschaetzt = false` ist nur Wahrheitswert-Vorgabe (`geschaetzt ?` liest sie); jeder andere falsche Wert gäbe dieselbe Ausgabe.
 */
export function abBlasenAngabe(datum: string | undefined, today: string, t: Translate, geschaetzt = false): { text: string; vorlesen: string } | undefined {
  if (!datum || datum <= today) return undefined
  const voll = formatDate(datum)
  return {
    text: t('detail.abDatum', { d: `${geschaetzt ? '≈ ' : ''}${voll.slice(0, 6)}` }),
    vorlesen: t(geschaetzt ? 'detail.abEtwaVorlesen' : 'detail.abVorlesen', { d: voll }),
  }
}

/** „ab“ oder „seit“ — ein nacktes Datum sagt beides nicht; ohne Datum nichts. Ein geschätzter Tag trägt „≈“ vor dem Datum. */
export function seitAbText(datum: string | undefined, today: string, t: Translate, geschaetzt = false): string | undefined {
  return datum ? t(datum > today ? 'detail.abDatum' : 'detail.seitDatum', { d: `${geschaetzt ? '≈ ' : ''}${formatDate(datum)}` }) : undefined
}
