/**
 * **Eine Prime-Seite, deren Folgen einer anderen Reihe gehören** (02.01.2027, Dragon Quest: The Adventure of Dai mit vier Seiten von
 * Miraculous). Wechselt der Durchgang zum nächsten Titel, während noch die vorige Seite offen ist, geht deren Messung unter dem neuen
 * Auftrag ein. Folgenzahl und gti (`prime-ausgabe-falscher-titel.ts`) finden das nur, wenn ein Titel dieselbe Ausgabe trägt; die Teilseiten von
 * Miraculous trug keiner.
 *
 * Entschieden wird an der ersten Folge der gelesenen Liste (`asin`): Ordnet `data/folgen-zuordnung.json` sie **über ihren Folgentitel** dem
 * Titel einer anderen Reihe zu, gehört die Seite nicht hierher. Jeder andere Grund dort (`einziger-kandidat`, `jahr`) ist geraten und zählt nicht.
 */
import { bestandWarnzeile } from './bestand-warnzeile.ts'
import type { Zugeordnet } from './prime-ausgabe-falscher-titel.ts'
import type { SeitenTitel } from './prime-seite-andere-staffel.ts'

export type FolgenHerkunft = Record<string, { titel?: number; grund?: string }>

export interface FremdeFolgen {
  id: number
  seite: string
  gehoertZu: number
}

export function findeFremdeFolgen(titles: readonly SeitenTitel[], zugeordnet: Zugeordnet, folgen: FolgenHerkunft): FremdeFolgen[] {
  const reihe = new Map(titles.map((t) => [t.id, t.franchiseId ?? t.id]))
  const funde = new Map<string, FremdeFolgen>()
  for (const z of Object.values(zugeordnet)) {
    if (z.plattform !== 'primevideo' || !z.seite) continue
    const f = folgen[`primevideo:${z.asin}`]
    if (f?.grund !== 'titel' || f.titel === undefined) continue
    const eigene = reihe.get(z.titleId)
    const andere = reihe.get(f.titel)
    if (eigene === undefined || andere === undefined || eigene === andere) continue
    funde.set(`${z.titleId} ${z.seite}`, { id: z.titleId, seite: z.seite, gehoertZu: f.titel })
  }
  return [...funde.values()]
}

/** Die Hinweiszeile für den Bestandsbau; gelöst wird ein Fund mit einer Sperre in `data/belege-entfernt.yaml`. */
export function warnungFremdeFolgen(funde: readonly FremdeFolgen[]): string | undefined {
  if (!funde.length) return undefined
  const seiten = funde.map((f) => `${f.id} ${f.seite} (gehört zu ${f.gehoertZu})`).join('; ')
  return bestandWarnzeile('Prime-Seiten', `Titel führen die Folgen einer anderen Reihe [${seiten}]`, [...new Set(funde.map((f) => f.id))])
}
