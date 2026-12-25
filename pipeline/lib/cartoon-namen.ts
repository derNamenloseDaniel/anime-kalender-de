/**
 * Die Namen einer westlichen Serie (25.12.2026, „Фиксики“ stand nur kyrillisch da): deutscher TMDB-Name, sonst der englische aus den
 * TMDB-Übersetzungen, sonst der Originalname. Nur für Originalnamen ohne einen einzigen lateinischen Buchstaben; der Originalname
 * bleibt dann als `titleNative` am Eintrag, darüber findet die Suche ihn weiter.
 */
export interface Uebersetzung {
  iso_639_1?: string
  iso_3166_1?: string
  data?: { name?: string }
}

export interface CartoonNamen {
  titleDe?: string
  titleEn: string
  titleNative?: string
}

export function istLateinlos(name: string): boolean {
  return /\p{L}/u.test(name) && !/\p{Script=Latin}/u.test(name)
}

/** US vor GB vor den übrigen englischen Fassungen; leere und selbst nichtlateinische Namen zählen nicht. */
function englischerName(uebersetzungen: Uebersetzung[]): string | undefined {
  const rang = (u: Uebersetzung) => (u.iso_3166_1 === 'US' ? 2 : u.iso_3166_1 === 'GB' ? 1 : 0)
  return uebersetzungen
    .filter((u) => u.iso_639_1 === 'en')
    .sort((a, b) => rang(b) - rang(a))
    .map((u) => u.data?.name?.trim())
    .find((n) => n && !istLateinlos(n))
}

/** Ein Eintrag, dessen Namen noch nach dieser Regel geholt werden müssen (Altbestand); `titleNative` markiert „erledigt“. */
export function braucheNamen(e: { titleEn: string; titleNative?: string }): boolean {
  return istLateinlos(e.titleEn) && !e.titleNative
}

/** `holeUebersetzungen` wird nur für nichtlateinische Originalnamen gerufen; `null` (keine Antwort) lässt den Eintrag fällig. */
export async function tmdbNamen(
  j: { id?: number; name?: string; original_name?: string },
  holeUebersetzungen: () => Promise<Uebersetzung[] | null>,
): Promise<CartoonNamen> {
  const titleDe = j.name && j.name !== j.original_name ? j.name : undefined
  const original = j.original_name ?? j.name ?? `#${j.id}`
  if (!istLateinlos(original)) return { titleDe, titleEn: original }
  const uebersetzungen = await holeUebersetzungen()
  if (!uebersetzungen) return { titleDe, titleEn: original }
  return { titleDe, titleEn: englischerName(uebersetzungen) ?? original, titleNative: original }
}
