import type { Title } from '../../shared/types.ts'
import { anzeigeName } from '../../shared/titles.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { begrenzeBereiche, type Begrenzt } from '../lib/bereich-begrenzen.ts'
import { log } from '../lib/util.ts'

/**
 * Letzter Schritt am Synchro-Bereich der Wege (Regel und Grenze: `lib/bereich-begrenzen.ts`): Zählt der Anbieter eine Zusatzfolge mit, endet
 * der Bereich an unserer Folgenzahl. Steht nach `vermerkeGeteilteAdressen`, weil eine geteilte Seite nicht begrenzt wird, und vor den
 * Folgenlisten, die „deutsch bis“ aus dem Weg lesen. Jeder Fall steht im Baulog.
 */
export function begrenzeBereicheImBau(titles: ReadonlyMap<number, Title>, belege: readonly DubCheck[]): void {
  const { begrenzt, offen } = begrenzeBereiche([...titles.values()], belege)
  const zeile = (b: Begrenzt): string => `${anzeigeName(titles.get(b.titleId)!)} (${b.titleId}), ${b.platform}: gemessen bis Folge ${b.bis}, Titel hat ${b.folgen}`
  for (const b of begrenzt) log(`Bereich begrenzt: ${zeile(b)}`)
  for (const b of offen) log(`Bereich nicht begrenzt (${b.grund}): ${zeile(b)}`)
}
