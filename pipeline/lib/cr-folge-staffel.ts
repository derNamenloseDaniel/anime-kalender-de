/**
 * **Gehört die Folge hinter `/watch/<Kennung>` zu einer anderen Staffel als der Titel?** (23.12.2026)
 *
 * Ein Befund zu einer Folgenadresse gilt für diese eine Folge. „Karakai Jozu no Takagi-san: Staffel 2“ trug `watch/GEVUZE9V9` und damit das
 * Deutsch der ersten Folge von Staffel 1; der deutsche Katalog führt von Staffel 2 nichts.
 *
 * Fremd nur, wo der gespeicherte Abruf es eindeutig sagt: Kein Block der Folge passt zum Titel, die Blöcke nennen eine Staffelnummer, der Titel
 * auch, und keine stimmt überein. Ein Block ohne Nummer, ein Titel ohne Nummer oder eine unbekannte Folge beweisen nichts.
 */
import { gleicherBlock } from './cr-nein-ueberholt.ts'
import { zerlege } from './cr-staffel-nummer.ts'
import type { SerieMitFolgen } from './cr-fremde-serie.ts'
import type { Title } from '../../shared/types.ts'

/** Alle Blocknamen je Folgenkennung: Dieselbe Folge steht je Abruf unter verschiedenen Namen. */
export function blockNamenJeFolge(serien: Iterable<SerieMitFolgen>): Map<string, Set<string>> {
  const aus = new Map<string, Set<string>>()
  for (const serie of serien) {
    for (const block of serie.staffeln ?? []) {
      if (!block.name) continue
      for (const f of block.deutscheFolgen ?? []) if (f.guid) aus.set(f.guid, (aus.get(f.guid) ?? new Set<string>()).add(block.name))
    }
  }
  return aus
}

const nummern = (namen: readonly string[]): number[] => namen.map((n) => zerlege(n).nr).filter((nr): nr is number => nr !== null)

export function folgeAusAndererStaffel(url: string, t: Title, bloecke: ReadonlyMap<string, ReadonlySet<string>>): boolean {
  const kennung = /crunchyroll\.com\/(?:[a-z-]+\/)?watch\/([A-Z0-9]+)/.exec(url)?.[1]
  const namen = [...(bloecke.get(kennung ?? '') ?? [])]
  const eigene = [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))
  if (namen.some((b) => eigene.some((n) => gleicherBlock(b, n)))) return false
  const [beimBlock, beimTitel] = [nummern(namen), nummern(eigene)]
  return beimBlock.length > 0 && beimTitel.length > 0 && !beimBlock.some((nr) => beimTitel.includes(nr))
}
