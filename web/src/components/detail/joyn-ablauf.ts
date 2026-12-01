import type { StreamLink } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'
import { joynAblauf } from '../../lib/joyn.ts'

/** Die Warnzeile unter der Joyn-Pille („Folge 1 nur noch bis ≈ 04.12.“) samt Erklärung für den Tooltip; `undefined`, wenn nichts bald abläuft. */
export function joynAblaufZeile(s: Pick<StreamLink, 'platform' | 'fenster'>, t: Translate, jetzt?: string): { text: string; titel: string } | undefined {
  const a = s.platform === 'joyn' ? joynAblauf(s.fenster, jetzt) : undefined
  if (!a) return undefined
  return { text: t(a.mehrere ? 'detail.joynAblaufMehrere' : 'detail.joynAblauf', { bereich: a.bereich, bis: a.bis }), titel: t('detail.joynAblaufTitel') }
}
