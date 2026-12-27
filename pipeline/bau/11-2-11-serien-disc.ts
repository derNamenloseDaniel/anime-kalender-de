import { type Title } from '../../shared/types.ts'
import { log } from '../lib/util.ts'
import { reihenVon, type Reihen } from './11-2-9-folgenlage.ts'
import { PHYSISCHE_SHOPS, type JwEintrag } from './11-2-2-wege-ohne-weg.ts'

/**
 * **Die Disc einer JustWatch-Serie gehört dem ersten Titel der Reihe, nicht jeder Staffel** (26.12.2026, Takagi-san Staffel 2, AniList 107068):
 * JustWatch nennt Disc-Händler nur an der ganzen Serie, nie an einer Staffel. Zeigen mehrere unserer Titel auf dieselbe Serie, stand die Disc der
 * Staffel 1 darum auch an der Folgestaffel. Die Staffelwahl in `11-2-9` verwirft Kauf und Leihe nur, wo erst der Folgenbereich die Staffel bestimmt;
 * wo Nummer und Folgenzahl schon passen (Staffel 2 mit 12 Folgen bei JustWatch 12/12/12), blieb das Angebot stehen.
 *
 * Eine Folgestaffel mit eigener Disc (`hatEigeneDisc`) behält die Händler. Digitale Kaufangebote bleiben: Die Seite im Laden führt mehrere Staffeln.
 */
export function ohneSerienDisc(jw: Record<string, JwEintrag>, titles: ReadonlyMap<number, Title>): Record<string, JwEintrag> {
  const reihen = reihenVon(titles)
  const aus: Record<string, JwEintrag> = { ...jw }
  const funde: number[] = []
  for (const title of titles.values()) {
    const e = jw[String(title.id)]
    const angebote = e?.angebote?.filter((a) => !PHYSISCHE_SHOPS.test(a.anbieter))
    if (!e?.angebote || angebote?.length === e.angebote.length) continue
    if (hatEigeneDisc(title) || !teiltSerieMitFrueherer(jw, title, reihen)) continue
    aus[String(title.id)] = { ...e, angebote }
    funde.push(title.id)
  }
  log(serienDiscZeile(funde))
  return aus
}

/** Eigene Disc: ein Kaufweg, der vor den JustWatch-Runden am Titel steht (`data/disc-ausgaben.json`, `data/watch-links.yaml`). „Ausgabe bei aniSearch“ nennt nur eine Veröffentlichung, auch im Stream. */
const hatEigeneDisc = (title: Title): boolean => (title.watchLinks ?? []).some((w) => w.kind === 'buy' && w.name !== 'Ausgabe bei aniSearch')

/** Trägt ein Titel derselben Reihe mit kleinerer Staffelnummer dieselbe JustWatch-Serie? Ohne Nummer ist die Reihenfolge nicht gewusst. */
function teiltSerieMitFrueherer(jw: Record<string, JwEintrag>, title: Title, reihen: Reihen): boolean {
  const serie = jw[String(title.id)]?.jwId
  const nummer = reihen.nummer(title)
  if (!serie || !nummer) return false
  return reihen.reihe(title).some((x) => jw[String(x.id)]?.jwId === serie && (reihen.nummer(x) ?? nummer) < nummer)
}

/** Die Baulog-Zeile dazu. */
export function serienDiscZeile(funde: readonly number[]): string {
  return `Disc-Händler der ganzen Serie bei Folgestaffeln: ${funde.length} Titel ohne sie${funde.length ? `: ${funde.join(', ')}` : ''}`
}
