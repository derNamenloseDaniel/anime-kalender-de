import type { Title } from '../../shared/types.ts'
import { eindeutschenStaffel, ohneStaffelEins } from '../../shared/titles.ts'
import { staffelZusatz, zusatzTrenner } from '../../shared/staffel-zusatz.ts'

type Namen = Pick<Title, 'id' | 'titleRomaji' | 'titleEn' | 'titleDe' | 'franchiseId'>
/** Deutscher Name zu einem Originalnamen; `null`: zwei Titel gleichen Namens heißen auf Deutsch verschieden. */
type StammNamen = Map<string, { name: string; reihe: number } | null>

const klein = (name: string): string => name.toLowerCase()
const ohneTrenner = (name: string): string => name.replace(/[:–—-]$/, '').trimEnd()

/** Originalname (Romaji, Englisch) → deutscher Name. Ein deutscher Name, der selbst eine spätere Staffel nennt, ist kein Reihenname. */
export function stammNamen(titel: Iterable<Namen>): StammNamen {
  const karte: StammNamen = new Map()
  for (const t of titel) {
    if (!t.titleDe) continue
    const name = ohneStaffelEins(t.titleDe)
    if (staffelZusatz(name).zusatz) continue
    for (const original of new Set([t.titleRomaji, t.titleEn].flatMap((n) => (n ? [klein(n)] : [])))) {
      const da = karte.get(original)
      karte.set(original, da === undefined || da?.name === name ? { name, reihe: t.franchiseId ?? t.id } : null)
    }
  }
  return karte
}

/** Zusatz ohne Staffelwort: „Titel: Untertitel“ und „Titel 2“. */
function eigenerZusatz(original: string): { kopf: string; zusatz: string } | undefined {
  const doppelpunkt = original.lastIndexOf(': ')
  if (doppelpunkt > 0) return { kopf: original.slice(0, doppelpunkt), zusatz: original.slice(doppelpunkt) }
  const nummer = / \d{1,2}$/.exec(original)
  return nummer ? { kopf: original.slice(0, nummer.index), zusatz: nummer[0] } : undefined
}

/**
 * **Der deutsche Name einer Fortsetzung, die bei uns noch keinen hat.** Der Vorgänger trägt ihn: „Sousou no Frieren 3rd Season“ beginnt genau mit dem
 * Originalnamen von „Frieren: Nach dem Ende der Reise“, also heißt die Karte „Frieren: Nach dem Ende der Reise - Staffel 3“, wie es der Kopf der Titelansicht
 * schon zeigt. Nichts wird übersetzt oder gezählt; passt der Anfang nicht genau, bleibt der Originalname.
 */
export function fortsetzungsName(t: Namen, namen: StammNamen): string | undefined {
  if (t.titleDe) return t.titleDe
  for (const original of [t.titleRomaji, t.titleEn]) {
    if (!original) continue
    const { kopf, zusatz } = staffelZusatz(eindeutschenStaffel(original))
    const reihe = zusatz && namen.get(klein(ohneTrenner(kopf)))
    if (reihe) return `${reihe.name}${zusatzTrenner(reihe.name)}${zusatz}`
  }
  /* Ohne Staffelwort nur in derselben Reihe und nur, wo sonst der japanische Name stünde: Der englische („IruMafia Edition“) sagt mehr als der umgebaute. */
  const eigen = t.titleEn || !t.titleRomaji ? undefined : eigenerZusatz(t.titleRomaji)
  const gleiche = eigen && namen.get(klein(eigen.kopf))
  return gleiche && gleiche.reihe === t.franchiseId ? `${gleiche.name}${eigen.zusatz}` : undefined
}
