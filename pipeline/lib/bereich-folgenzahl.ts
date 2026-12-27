/**
 * Synchro-Bereich (`dubRanges`) eines Weges über der Folgenzahl seines Titels (10.12.2026, N-46).
 * Zweimal live (B-12: Mushoku Tensei Part 2, Kengan Ashura S2), nur per Handlauf der Daten-Detektiv-Regel DD-18 gefunden.
 * Gemeinsame Lesart für `check-bereich-folgenzahl-bestand.ts` und DD-18: Folgen, die der Handbeleg als `sonderfolgen` führt
 * (Oshi no Ko Prime, Folge 12 = Bonus-Recap), zählen nicht; dieselbe Zählung wie `belegeUeberFolgenzahl` (`hoechsteEchteFolge`).
 */
import { hoechsteEchteFolge } from './dub-confirmed.ts'

/** Das, was die Lesart vom Handbeleg braucht (`data/dub-confirmed.yaml`). */
export type BelegSonder = { anilistId?: number; platform?: string; url?: string; sonderfolgen?: number[] }

type Weg = { platform: string; url: string; dubRanges?: { from?: number; to?: number }[] }
type TitelMitWegen = { id: number; episodes?: number; streams?: Weg[] }

export type BereichUeber = { titleId: number; platform: string; url: string; bis: number; folgen: number; weg: Weg }

export type BereichErgebnis = {
  treffer: BereichUeber[]
  /** Wege mit mindestens einem Bereich bei bekannter Folgenzahl. */
  geprueft: number
  /** Wege mit Bereich an einem Titel ohne `episodes` (laufend/unbekannt): nicht gemeldet, nur gezählt. */
  ohneFolgenzahl: number
}

/** Die `sonderfolgen` aller Handbelege, die zu diesem Weg gehören: gleiche Kennung und Plattform, Adresse gleich oder am Beleg nicht genannt. */
export function sonderfolgenDesWegs(belege: readonly BelegSonder[], titleId: number, weg: Pick<Weg, 'platform' | 'url'>): number[] {
  return belege
    .filter((b) => b.anilistId === titleId && b.platform === weg.platform && (!b.url || b.url === weg.url))
    .flatMap((b) => b.sonderfolgen ?? [])
}

/** Wege, deren höchste Bereichsfolge (ohne Sonderfolgen) über `episodes` liegt. Bereich genau bis `episodes` und Titel ohne `episodes` melden nichts. */
export function bereicheUeberFolgenzahl(titel: readonly TitelMitWegen[], belege: readonly BelegSonder[]): BereichErgebnis {
  const mitSonder = belege.filter((b) => b.sonderfolgen?.length)
  const treffer: BereichUeber[] = []
  let geprueft = 0
  let ohneFolgenzahl = 0
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      if (!s.dubRanges?.length) continue
      if (!t.episodes) {
        ohneFolgenzahl++
        continue
      }
      geprueft++
      const sonder = sonderfolgenDesWegs(mitSonder, t.id, s)
      const bis = Math.max(0, ...s.dubRanges.map((r) => hoechsteEchteFolge(r, sonder)))
      if (bis > t.episodes) treffer.push({ titleId: t.id, platform: s.platform, url: s.url, bis, folgen: t.episodes, weg: s })
    }
  }
  return { treffer, geprueft, ohneFolgenzahl }
}
