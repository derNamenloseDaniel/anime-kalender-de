import type { Release, Title } from '../../shared/types.ts'
import { titelStaffelNr } from './cr-staffel-nummer.ts'
import type { KennungVon } from './cr-kennung-gedaechtnis.ts'

/** Serienkennung aus dem Pfad einer Crunchyroll-Adresse. */
export const kennungImPfad: KennungVon = (url) => /crunchyroll\.com\/(?:[a-z-]+\/)?series\/([A-Z0-9]+)/i.exec(url)?.[1]

/**
 * Crunchyroll-Serienkennung → alle Titel, deren Verweis sie trägt (Staffeln teilen sich eine Kennung). Die alte Adressform (`/de/aoashi`) nennt keine
 * Kennung, `kennungVon` löst sie auf (28.12.2026: sieben Folgen von Aoashi Staffel 2 standen bei Staffel 1). Solche Titel stehen hinten, damit der erste
 * Titel einer Kennung, der Rückfall von `waehleStaffel`, derselbe bleibt.
 */
export function titelNachSerienId(titles: Title[], kennungVon: KennungVon = kennungImPfad): Map<string, Title[]> {
  const karte = new Map<string, Title[]>()
  for (const quelle of [kennungImPfad, kennungVon]) {
    for (const t of titles) {
      for (const s of t.streams) {
        const id = s.platform === 'crunchyroll' || quelle === kennungImPfad ? quelle(s.url) : undefined
        if (!id) continue
        const liste = karte.get(id) ?? []
        if (!liste.includes(t)) karte.set(id, [...liste, t])
      }
    }
  }
  return karte
}

/** Liegen alle Folgennummern im Bereich, den das Release abdeckt? Ohne Folgenzahl gilt nach oben offen. */
function passtInBereich(r: Release, nummern: number[]): boolean {
  const von = r.schedule?.firstEpisodeNumber ?? 1
  const bis = r.schedule?.episodeCount ? von + r.schedule.episodeCount - 1 : Infinity
  return nummern.every((n) => n >= von && n <= bis)
}

/**
 * **Welche Staffel hat die Folgen?** Teilen sich Staffeln eine Crunchyroll-Kennung, gehört der Fund
 * zu der, die dort ein Release hat, am Tag gestartet war und die Folgennummern abdeckt — die jüngste
 * davon. Sonst bleibt es beim ersten Titel (Re:ZERO Staffel 4, 14./15.10.2026: Meldungen hingen an Staffel 3).
 */
export function waehleStaffel(kandidaten: Title[] | undefined, releases: Release[], serienId: string, tag: string, nummern: number[], kennungVon: KennungVon = kennungImPfad): Title | undefined {
  if (!kandidaten || kandidaten.length < 2) return kandidaten?.[0]
  const startVon = (t: Title): string | undefined =>
    releases
      .filter((r) => r.titleId === t.id && r.platform === 'crunchyroll' && (r.platformUrl?.includes(serienId) || kennungVon(r.platformUrl ?? '') === serienId) && r.schedule?.firstEpisodeDate && r.schedule.firstEpisodeDate <= tag && passtInBereich(r, nummern))
      .map((r) => r.schedule!.firstEpisodeDate!)
      .sort()
      .at(-1)
  const passend = kandidaten.map((t) => ({ t, start: startVon(t) })).filter((k) => k.start)
  passend.sort((a, b) => b.start!.localeCompare(a.start!))
  return passend[0]?.t ?? kandidaten[0]
}

/**
 * **Crunchyroll zählt Folgestaffeln durch** (25.12.2026: Black Clover „Staffel 2“ beginnt bei 171, unser Titel zählt 13 Folgen; Apothekerin S3 bei 49).
 * Nennt der Katalog die Staffel N ≥ 2 und passen die Nummern nicht in deren Folgenzahl, gehören sie zum Titel dieser Staffel, umgerechnet um die
 * Folgen der Staffeln davor. `versatz`: Katalognummer = eigene Nummer + Versatz. Fehlt eine Vorstaffel oder ihre Folgenzahl: nichts.
 * Passen alle Nummern auch in die eigene Folgenzahl (S1 12, S2 24, Nummer 14), sind sie mehrdeutig: umgerechnet wird nur, wenn `katalog` (alle Nummern
 * dieser Serie und Staffel) die Durchzählung belegt, also eine Nummer über der Folgenzahl und keine bis zum Versatz führt.
 */
export function durchgezaehlteStaffel(kandidaten: readonly Title[], staffel: number, nummern: number[], katalog: () => number[] = () => []): { titel: Title; versatz: number } | undefined {
  if (!(staffel >= 2) || !nummern.length) return undefined
  const serien = kandidaten.filter((t) => t.format === 'TV' || t.format === 'ONA').map((t) => ({ t, nr: titelStaffelNr(t) ?? 1 }))
  serien.sort((a, b) => a.nr - b.nr || a.t.id - b.t.id)
  if (Array.from({ length: staffel }, (_, i) => i + 1).some((nr) => !serien.some((s) => s.nr === nr))) return undefined
  let versatz = 0
  for (const { t, nr } of serien) {
    if (!t.episodes) return undefined
    if (nr === staffel && nummern.every((n) => n > versatz && n <= versatz + t.episodes!) && zaehltDurch(nummern, katalog, versatz, t.episodes)) return { titel: t, versatz }
    versatz += t.episodes
  }
  return undefined
}

function zaehltDurch(nummern: number[], katalog: () => number[], versatz: number, folgen: number): boolean {
  if (nummern.some((n) => n > folgen)) return true
  const alle = katalog()
  return alle.some((n) => n > folgen && n <= versatz + folgen) && !alle.some((n) => n <= versatz)
}
