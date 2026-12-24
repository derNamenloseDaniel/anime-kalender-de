/**
 * Seiten-Detektiv, DD-55: Die Karte sagt „Neu bei …“, die Quelle desselben Termins aber „Rückkehr ins Programm“ (DRAMAtical Murder bei aniverse,
 * 21.12.2026). Gelesen wird der Text der echten Kachel und das Zitat im Aussagen-Speicher (`data/proposals/aussagen.json`), nicht das Feld
 * `rueckkehr` des Bauwegs: Geht es dort verloren, fällt es hier auf. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-rueckkehr.md`.
 */
import { artName, kartenArt } from '../../web/src/lib/kachel-folgen.ts'
import { translate } from '../../web/src/lib/i18n.tsx'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

/** Was die Regel aus dem Aussagen-Speicher braucht. */
export interface AussageKurz {
  ergebnis?: { quelle?: { url?: string }; plattformen?: string[]; zitat?: string; zuordnung?: { anilistId?: number } }
}

/** Dieselben zwei Formen wie im Bau (`pipeline/lib/sammelartikel.ts`), je Zeile des Zitats; eine weitere Form wäre hier ein Fund, den der Bau nie behebt. */
const RUECKKEHR = /Rückkehr ins Programm|\bentfernt\b.*\bwieder verfügbar\b/i

const schluessel = (titelId: number, platform: string, url: string): string => `${titelId}|${platform}|${url}`

export function neuTrotzRueckkehr(b: Bestand): Regel {
  const rueckkehrer = new Set<string>()
  for (const { ergebnis: a } of b.aussagen ?? []) {
    if (!a?.zuordnung?.anilistId || !a.quelle?.url || !RUECKKEHR.test(a.zitat ?? '')) continue
    for (const p of a.plattformen ?? []) rueckkehrer.add(schluessel(a.zuordnung.anilistId, p, a.quelle.url))
  }
  const releaseBySlug = new Map(b.releases.map((r) => [r.slug, r]))
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of b.events) {
    if (kartenArt([e], { releaseBySlug }) !== 'imAngebot') continue
    geprueft++
    const quellen = releaseBySlug.get(e.releaseSlug)?.sources ?? []
    const text = artName('imAngebot', [e], translate)
    if (!text.includes('Neu bei') || !quellen.some((url) => rueckkehrer.has(schluessel(e.titleId, e.platform, url)))) continue
    treffer.push({ schluessel: e.id, text: `${e.name}: Karte am ${e.date} sagt „${text}“, die Quelle nennt eine Rückkehr`, ort: `/r/${e.releaseSlug}/` })
  }
  return regel('DD-55', '„Neu bei …“, obwohl die Quelle eine Rückkehr nennt', 'Besucher hält einen alten Titel für einen Neuzugang', geprueft, treffer)
}
