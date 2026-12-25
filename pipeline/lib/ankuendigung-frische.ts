import type { Release } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'

/** Eine Quelle gilt als frisch, wenn sie (oder ihre letzte Sichtung) höchstens so viele Tage zurückliegt. */
export const FRISCHE_TAGE = 90

/** Ein künftiger Termin, dessen Quellen alle älter als `FRISCHE_TAGE` sind und keine als „aktuell“ frisch gesehen wurde. */
export interface FrischeTreffer {
  slug: string
  name: string
  platform: string
  termin: string
  /** Jüngstes Datum aller Quellen (`aktualisiertAm`, sonst `veroeffentlichtAm`, sonst `gesehenAm`); fehlt ohne Quellen. */
  juengste?: string
  quellen: number
}

export interface FrischeMessung {
  /** Künftige, nicht widerlegte Termine: auf sie trifft die Regel zu. */
  geprueft: number
  treffer: FrischeTreffer[]
}

/**
 * DD-20 des Daten-Detektivs (Fehlerklasse „verschobene Ankündigung bleibt als Termin stehen“): ein Termin nach `heute`, nicht widerlegt,
 * dessen jüngste Quelle vor dem Frischetag liegt und dem keine Quelle mit `stand: 'aktuell'` und frischem `gesehenAm` zur Seite steht.
 * `heute` kommt von außen (nie die Uhr), damit Test und Wache dasselbe rechnen.
 */
export function ankuendigungOhneFrischeQuelle(releases: readonly Release[], heute: string): FrischeMessung {
  const treffer: FrischeTreffer[] = []
  const grenze = addDays(heute, -FRISCHE_TAGE)
  let geprueft = 0
  for (const r of releases) {
    if (r.schedule.firstEpisodeDate <= heute || r.widerlegt) continue
    geprueft++
    const juengste = (r.quellen ?? []).map((q) => q.aktualisiertAm ?? q.veroeffentlichtAm ?? q.gesehenAm).sort().at(-1)
    if (juengste && juengste >= grenze) continue
    if ((r.quellen ?? []).some((q) => q.stand === 'aktuell' && q.gesehenAm >= grenze)) continue
    treffer.push({ slug: r.slug, name: r.name, platform: r.platform, termin: r.schedule.firstEpisodeDate, juengste, quellen: r.sources.length })
  }
  return { geprueft, treffer }
}

/** Letzter Tag, an dem eine Quelle den Termin trug: ihr jüngstes Datum oder die Sichtung einer „aktuellen“; leer ohne Quellen. */
function zuletztBestaetigt(r: Release): string {
  const tage = (r.quellen ?? []).flatMap((q) => [q.aktualisiertAm ?? q.veroeffentlichtAm ?? q.gesehenAm, ...(q.stand === 'aktuell' ? [q.gesehenAm] : [])])
  return tage.sort().at(-1) ?? ''
}

/**
 * Trennt die Treffer: `gealtert` hat gegen den ausgelieferten Stand `vorher` keine Bestätigung verloren, nur die 90 Tage sind um. Das passiert jeder
 * Ankündigung mit fernem Termin und ist kein Fehler des Laufs: Am 31.12.2026 hätte die Quarantäne drei Titel samt Terminen aus dem Bestand genommen, ab
 * dem 01.01.2027 (fünf Titel, höchstens drei gehen) wäre jeder Bestandsbau stehen geblieben. `verloren` bleibt rot: neu ohne frische Quelle, oder die frischere Quelle ist weg.
 */
export function trenneGealtert(treffer: FrischeTreffer[], jetzt: readonly Release[], vorher: readonly Release[]): { gealtert: FrischeTreffer[]; verloren: FrischeTreffer[] } {
  const stand = (liste: readonly Release[]) => new Map(liste.map((r) => [r.slug, zuletztBestaetigt(r)]))
  const [neu, alt] = [stand(jetzt), stand(vorher)]
  const nurAlter = (t: FrischeTreffer): boolean => {
    const damals = alt.get(t.slug)
    return Boolean(damals) && damals! <= neu.get(t.slug)!
  }
  return { gealtert: treffer.filter(nurAlter), verloren: treffer.filter((t) => !nurAlter(t)) }
}
