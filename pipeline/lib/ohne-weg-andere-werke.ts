/**
 * **Verworfene Namenstreffer** (19.11.2026, `data/jw-namenstreffer-andere-werke.json`): Findet JustWatch unter unserem Namen nur ein anderes Werk (`namenTreffer.gleicherName`,
 * Film statt Serie, anderes Jahr), von Hand als „anderes Werk“ belegt, gilt der Befund wie `ohneTreffer` ohne Namensvetter (Grund `kein-angebot` bzw. `nur-disc`).
 * Seit dem 27.12.2026 ordnet auch der Abruf die gelistete Seite dem Titel nicht mehr zu (`ohneVerworfenen`: JustWatch führte die Barbie-Serie von 2018 an der von 2026).
 * Der Eintrag gilt nur für genau diesen Kandidaten (`jwId`); nennt der nächste Abruf einen anderen, ist der Titel wieder `offen` und wird neu geprüft.
 */
import type { JwBefund } from './jw-vertrauen.ts'
import { readJson } from './util.ts'

export interface AndereWerke {
  anilistId: number
  /** JustWatch-Kennung des verworfenen Kandidaten (`namenTreffer.jwId`). */
  jwId: string
  jwPfad: string
  /** Woran das andere Werk erkannt ist (unser Format/Jahr gegen Art/Jahr des Kandidaten). */
  grund: string
  geprueftAm: string
}

/** Die Handliste; liegt hier und nicht im Bauschritt, weil `check-workflows` jedes `data/…`-Literal in einer schreibenden Datei als Schreibziel zählt. */
export const ladeAndereWerke = (): AndereWerke[] => readJson('data/jw-namenstreffer-andere-werke.json', [])

/** Die Seite, die der Abruf einem Titel nicht zuordnen darf: `undefined`, wenn sie für ihn als „anderes Werk“ gelistet ist. */
export function ohneVerworfenen<T extends { id: string }>(liste: readonly AndereWerke[], anilistId: number, knoten: T | undefined): T | undefined {
  return knoten && liste.some((e) => e.anilistId === anilistId && e.jwId === knoten.id) ? undefined : knoten
}

export type BefundMitKennung = JwBefund & { tmdbId?: number; ueberName?: boolean }

/**
 * **Wächter (30.11.2026): „anderes Werk“ ist falsch, wenn JustWatch die Seite unter unserer TMDB-Kennung führt und dort deutschen Ton hat.** Der Befund trägt dann dieselbe `jwId`
 * wie der Eintrag, ist über die TMDB-Kennung unseres Titels (`tmdbVon`) zugeordnet (nicht `ueberName`) und hat ein Angebot mit `de`; `ohneAndereWerke` würde ihm sein Angebot nehmen.
 * Ein alter Befund mit fremder Kennung (Negi: JustWatch 16950, unser 8859) trägt nie unsere Kennung und fällt nicht darunter.
 */
export function widerlegteAndereWerke(justwatch: Record<string, BefundMitKennung>, liste: readonly AndereWerke[], tmdbVon: (anilistId: number) => number | undefined): AndereWerke[] {
  return liste.filter((e) => {
    const b = justwatch[String(e.anilistId)]
    const unsere = tmdbVon(e.anilistId)
    return !!b && !b.ohneTreffer && !b.ueberName && b.jwId === e.jwId && unsere !== undefined && Number(b.tmdbId) === unsere && b.angebote.some((a) => a.audio?.includes('de'))
  })
}

/** Eine Kopie des Bestands, in der die verworfenen Namenstreffer fehlen; der Bestand selbst bleibt unverändert. */
export function ohneAndereWerke(justwatch: Record<string, JwBefund>, liste: readonly AndereWerke[]): Record<string, JwBefund> {
  const aus = { ...justwatch }
  for (const e of liste) {
    const b = aus[String(e.anilistId)]
    if (b?.ohneTreffer && b.namenTreffer?.jwId === e.jwId) {
      const { namenTreffer: _verworfen, ...rest } = b
      aus[String(e.anilistId)] = rest
    } else if (b && !b.ohneTreffer && b.jwId === e.jwId) {
      /* Der alte Befund trägt das andere Werk selbst (Negi: JustWatch 16950 statt TMDB 8859, bis der nächste Abruf ihn ersetzt); sein Prüftag bleibt. */
      aus[String(e.anilistId)] = { geprueftAm: b.geprueftAm, angebote: [], ohneTreffer: true }
    }
  }
  return aus
}
