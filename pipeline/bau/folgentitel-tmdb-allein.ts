import type { Title } from '../../shared/types.ts'
import { FORMATE, echterTitel, lueckenloseStaffeln, reihenfolgeStimmt, serieHeisstGleich, type TmdbEintrag, type TmdbFolge } from './folgentitel-tmdb.ts'

/** Titel-IDs, deren TMDB-Serie kein weiterer unserer Titel beansprucht (Remake, Fortsetzung, Teil 2 am selben Eintrag teilen sich eine). */
export function alleinInhaber(tmdbNamen: Record<string, { tmdbId?: number }>): Set<number> {
  const jeSerie = new Map<number, number[]>()
  for (const [id, e] of Object.entries(tmdbNamen)) if (e.tmdbId) jeSerie.set(e.tmdbId, [...(jeSerie.get(e.tmdbId) ?? []), Number(id)])
  return new Set([...jeSerie.values()].filter((ids) => ids.length === 1).flat())
}

const ohneUntertitel = (s: string | undefined): string | undefined => s?.split(/\s*[:：]\s*/)[0]

/** Sendedaten in Nummernfolge nicht fallend und vollständig: ersetzt die Reihenfolge-Gegenprobe, wo es keine vorhandenen Titel gibt. */
const datenSteigen = (fs: TmdbFolge[]): boolean => fs.every((f, i) => Boolean(f.datum) && (i === 0 || (f.datum as string) >= (fs[i - 1].datum as string)))

/**
 * TMDB-Titel einer Serie, die nur diesem Titel gehört (`alleinInhaber`) und genau eine Staffel mit unserer Folgenzahl hat — auch wenn
 * `tmdbFolgentitel` sie ablehnt: der Name trägt bei uns einen Untertitel („Yosuga no Sora: In Solitude …“) oder das TMDB-Beginnjahr
 * weicht um mehr als eins ab (deutscher Start gegen Erstausstrahlung: Regina Regenbogen 1984 gegen 1990). Das Jahr zählt hier nicht,
 * weil kein zweiter Titel dieselbe Serie meint; die Nummern prüfen vorhandene Titel (`reihenfolgeStimmt`), ohne sie das Sendedatum.
 */
export function tmdbAlleinStaffel(titel: Title, tmdbNameDe: string | undefined, eintrag: TmdbEintrag | undefined, nummern: number[], vorhanden: Map<number, string>): Map<number, string> | undefined {
  if (!eintrag?.folgen || !FORMATE.has(titel.format ?? '') || (titel.episodes ?? 0) < 6) return undefined
  const name = eintrag.nameDe ?? tmdbNameDe
  const ohneZusatz = { ...titel, titleDe: ohneUntertitel(titel.titleDe), titleEn: ohneUntertitel(titel.titleEn), titleRomaji: ohneUntertitel(titel.titleRomaji) } as Title
  if (!serieHeisstGleich(titel, name) && !serieHeisstGleich(ohneZusatz, name)) return undefined
  const staffeln = lueckenloseStaffeln(eintrag.folgen)
  if (staffeln?.length !== 1 || staffeln[0].length !== titel.episodes) return undefined
  const fs = staffeln[0]
  if (!vorhanden.size && !datenSteigen(fs)) return undefined
  if (!reihenfolgeStimmt(new Map(fs.map((f) => [f.e, f])), vorhanden)) return undefined
  const aus = new Map<number, string>()
  for (const f of fs) {
    const t = echterTitel(f)
    if (t && nummern.includes(f.e)) aus.set(f.e, t)
  }
  return aus.size ? aus : undefined
}
