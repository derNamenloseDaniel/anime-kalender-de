/**
 * **Seit wann nennt JustWatch bei einem Anbieter deutschen Ton?** (24.12.2026)
 *
 * Die Prüfliste legt einen Titel wieder vor, wenn unser Beleg „kein Deutsch“ sagt und JustWatch **danach** Deutsch nennt
 * (`widerspruchInDaten` in `tools/verdacht.mjs`). „Danach“ war bis zum 24.12.2026 das Datum des letzten Abrufs. Der Lauf fragt jeden Titel
 * etwa alle vier Wochen neu und bekommt dieselbe Antwort, also stand Descendants nach jedem Abruf wieder auf der Disney+-Liste, obwohl
 * Daniel es viermal gemeldet hatte: JustWatch nennt dort seit dem 16.09. Deutsch, unser Beleg ist vom 11.10.
 *
 * Gemerkt wird deshalb der Tag, an dem die Aussage **neu** war. Eine Wiederholung ändert ihn nicht. Neu ist auch eine Staffel, die vorher
 * keinen deutschen Ton hatte: Dann lohnt das Nachsehen wieder.
 */
import type { JwDateiEintrag } from './jw-eintrag.ts'

/** JustWatchs Anbietername → unsere Plattform; nur Abo-Angebote zählen. */
const JW_PLATTFORM: Record<string, string> = { 'Disney Plus': 'disneyplus', Netflix: 'netflix', 'Amazon Prime Video': 'primevideo' }
export const JW_ABO_PLATTFORMEN = Object.values(JW_PLATTFORM)

type Angebot = { anbieter: string; art: string; audio?: string[] }
type Auskunft = { angebote?: Angebot[]; staffeln?: { nr: number; angebote: Angebot[] }[] }
type MitDatum = Auskunft & Pick<Partial<JwDateiEintrag>, 'geprueftAm' | 'deutschSeit'>

const hatDeutschesAbo = (angebote: Angebot[] | undefined, plattform: string): boolean =>
  (angebote ?? []).some((a) => JW_PLATTFORM[a.anbieter] === plattform && a.art === 'FLATRATE' && (a.audio ?? []).includes('de'))

/** Trägt eine Staffel jetzt deutschen Ton, die ihn in der vorigen Antwort nicht hatte? Ohne Staffeln auf einer Seite: nein. */
function neueDeutscheStaffel(vorher: Auskunft, jetzt: Auskunft, plattform: string): boolean {
  if (!vorher.staffeln || !jetzt.staffeln) return false
  const schon = new Set(vorher.staffeln.filter((s) => hatDeutschesAbo(s.angebote, plattform)).map((s) => s.nr))
  return jetzt.staffeln.some((s) => hatDeutschesAbo(s.angebote, plattform) && !schon.has(s.nr))
}

/** Der Tag, seit dem JustWatch hier Deutsch nennt; ältere Einträge ohne das Feld gelten ab ihrem Abruf. `undefined`: kein deutsches Abo-Angebot. */
export function jwDeutschSeit(eintrag: MitDatum | undefined, plattform: string): string | undefined {
  if (!eintrag || !hatDeutschesAbo(eintrag.angebote, plattform)) return undefined
  return eintrag.deutschSeit?.[plattform] ?? eintrag.geprueftAm
}

/** Der neue Eintrag samt `deutschSeit`: eine wiederholte Aussage behält ihr Datum, eine neue bekommt `heute`, eine weggefallene verschwindet. */
export function mitDeutschSeit(vorher: JwDateiEintrag | undefined, eintrag: JwDateiEintrag, heute: string): JwDateiEintrag {
  const deutschSeit: Record<string, string> = {}
  for (const p of JW_ABO_PLATTFORMEN) {
    if (!hatDeutschesAbo(eintrag.angebote, p)) continue
    const bisher = vorher && !neueDeutscheStaffel(vorher, eintrag, p) ? jwDeutschSeit(vorher, p) : undefined
    deutschSeit[p] = bisher ?? heute
  }
  const { deutschSeit: _alt, ...rest } = eintrag
  return Object.keys(deutschSeit).length ? { ...rest, deutschSeit } : rest
}

/** Ein aus der Geschichte der Datei belegter Beginn (`data/jw-deutsch-seit.yaml`). */
export interface DeutschSeitNachtrag {
  id: number
  platform: string
  seit: string
}

/** Trägt den belegten Beginn in Einträge ein, die das Feld noch nicht haben; der erste Lauf danach schreibt ihn fest. */
export function trageDeutschSeitNach(bestand: Record<string, MitDatum>, nachtrag: DeutschSeitNachtrag[] | null | undefined): void {
  for (const n of nachtrag ?? []) {
    const e = bestand[String(n.id)]
    if (!e || e.deutschSeit?.[n.platform] || !hatDeutschesAbo(e.angebote, n.platform)) continue
    e.deutschSeit = { ...e.deutschSeit, [n.platform]: n.seit }
  }
}
