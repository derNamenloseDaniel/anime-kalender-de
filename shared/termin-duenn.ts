import { gleicheFelder } from './titel-rest.ts'
import type { Release, ReleaseEvent } from './types.ts'

/**
 * **Termine ohne das, was ihr Release schon trägt** (`events-duenn.json`, nur für die Webseite).
 *
 * `releases.json` kommt immer mit den Terminen zusammen an. Jeder Termin wiederholte daraus Titelkennung, Art, Plattform und Name; seine `id` ist fast immer
 * `<Release>@<Tag>`. Eine dünne Zeile lässt weg, was genau so herauskommt, und `fuelleTermine` setzt es vor jeder Benutzung wieder ein. Ein abweichender Wert
 * (eigener Name) bleibt an der Zeile. `events.json` bleibt vollständig: Datenbau, Worker und Kalender-Dateien lesen sie.
 */
export const TERMIN_DUENN_DATEI = 'events-duenn'

const VOM_RELEASE = ['titleId', 'releaseType', 'platform', 'name'] as const
type VomRelease = (typeof VOM_RELEASE)[number]

/** `null`: Dieser Termin hat das Feld nicht, obwohl sein Release es führt (oder das Release fehlt). */
export type DuennerTermin = Omit<ReleaseEvent, VomRelease | 'id'> & { id?: string } & { [F in VomRelease]?: ReleaseEvent[F] | null }

export interface DuenneTermine {
  /** Fingerabdruck der Releases, gegen die ausgedünnt wurde (`releaseStempel`). */
  releases: string
  termine: DuennerTermin[]
}

/** Zahl der Releases und Länge der Werte, die Termine von ihnen übernehmen: Stammen beide Dateien aus verschiedenen Bauten (Zwischenspeicher), passt er in aller Regel nicht. */
export function releaseStempel(releases: readonly Release[]): string {
  let laenge = 0
  for (const r of releases) laenge += r.slug.length + r.name.length + r.platform.length + r.releaseType.length
  return `${releases.length}:${laenge}`
}

const nachSlug = (releases: readonly Release[]): Map<string, Release> => new Map(releases.map((r) => [r.slug, r]))
const kennung = (e: { releaseSlug: string; date: string }): string => `${e.releaseSlug}@${e.date}`

/** Schneidet die dünne Liste: gleiche Termine in gleicher Reihenfolge, die Vorlage bleibt unberührt. */
export function duenneTermine(events: readonly ReleaseEvent[], releases: readonly Release[]): DuenneTermine {
  const je = nachSlug(releases)
  const termine = events.map((e) => {
    const r = je.get(e.releaseSlug)
    const zeile: DuennerTermin = { ...e }
    if (e.id === kennung(e)) delete zeile.id
    for (const f of VOM_RELEASE) {
      if (!(f in e)) {
        if (!r || f in r) zeile[f] = null
      } else if (r && r[f] === e[f]) delete zeile[f]
    }
    return zeile
  })
  return { releases: releaseStempel(releases), termine }
}

/**
 * Die ganzen Termine wieder, an den Zeilen selbst ergänzt (Kopien kosteten am Handy doppelt). `undefined`, wenn die Releases nicht zur Liste passen oder einer
 * Zeile ihr Release fehlt: dann gilt die Liste als Ganzes nicht, nie ein halber Termin.
 */
export function fuelleTermine(liste: DuenneTermine, releases: readonly Release[]): ReleaseEvent[] | undefined {
  if (liste.releases !== releaseStempel(releases)) return undefined
  const je = nachSlug(releases)
  for (const zeile of liste.termine as Record<string, unknown>[]) {
    const r = je.get(zeile.releaseSlug as string)
    for (const f of VOM_RELEASE) {
      if (zeile[f] === null) delete zeile[f]
      else if (zeile[f] === undefined) {
        if (!r) return undefined
        if (f in r) zeile[f] = r[f]
      }
    }
    zeile.id ??= kennung(zeile as unknown as ReleaseEvent)
  }
  return liste.termine as ReleaseEvent[]
}

/** Widersprüche zwischen dünner und voller Liste (leer = in Ordnung): Aufgefüllt muss jeder Termin genau der volle sein, kein Feld mehr und keines weniger. */
export function pruefeDuenneTermine(liste: DuenneTermine, events: readonly ReleaseEvent[], releases: readonly Release[]): string[] {
  const ganze = fuelleTermine(structuredClone(liste), releases)
  if (!ganze) return ['Dünne Termine passen nicht zu releases.json (Stempel oder fehlendes Release)']
  const fehler = ganze.length === events.length ? [] : [`Dünne Termine: ${ganze.length} statt ${events.length}`]
  events.forEach((e, i) => {
    const g = ganze[i]
    if (!g || !gleicheFelder(g, e)) fehler.push(`Dünne Termine: Stelle ${i} (${e.id}) weicht aufgefüllt ab`)
  })
  return fehler.slice(0, 20)
}
