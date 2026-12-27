/**
 * Die Naht zwischen `fetch-pruefungen.ts` und den Regeln für Disney+-Seiten mit mehreren Staffeln: welche Meldungen einer Gruppe ihre
 * Staffel gefunden haben, und das Abhaken danach. **Abgehakt wird nur, was angekommen ist** (26.08.2026), hier je Meldung statt je Gruppe.
 */
import type { CartoonStaffel } from '../../shared/cartoon-staffeln-typ.ts'
import { cartoonJeStaffel, passenderSchnitt, type CartoonTitel, type JeStaffel } from './cartoon-je-staffel.ts'
import { versatzUnbekannt, type DisneyStaffel } from './disney-gesamtnummer.ts'
import type { Staffeleintrag } from './folgenbereiche.ts'
import { liegenGeblieben, type OhneZuordnung } from './meldungen-liste.ts'
import type { Pruefung } from './pruefungen-hilfen.ts'
import { readJson } from './util.ts'

export interface GruppeJeStaffel {
  /** Die Bereiche des Cartoons, je Staffel gezählt; `null`: der übliche Weg gilt. */
  cartoon: JeStaffel<Pruefung> | null
  /** Meldungen, zu denen keine Folge entstanden ist: sie bleiben im Briefkasten. */
  nichtAngekommen: Pruefung[]
}

/** Der Cartoon mit dem Schnitt, nach dem gezählt wird; TMDBs Staffeln stehen nur in `data/cartoons.json` und werden erst bei Bedarf gelesen. */
function mitSchnitt(titel: CartoonTitel | undefined): CartoonTitel | undefined {
  if (!titel || titel.id >= 0) return titel
  const tmdb = () => readJson<Record<string, { staffeln?: CartoonStaffel[] }>>('data/cartoons.json', {})[String(titel.id)]?.staffeln
  return { ...titel, staffeln: passenderSchnitt(titel, undefined) ?? passenderSchnitt(titel, tmdb()) }
}

export function ordneJeStaffel(o: { gruppe: Pruefung[]; ids: number[]; liste: readonly CartoonTitel[]; staffeln: Staffeleintrag[]; anbieterStaffeln: DisneyStaffel[] | undefined }): GruppeJeStaffel {
  const anbieter = o.anbieterStaffeln ?? []
  const disney = o.gruppe[0]?.plattform === 'disneyplus'
  const titel = disney && o.ids.length === 1 ? mitSchnitt(o.liste.find((t) => t.id === o.ids[0])) : undefined
  const cartoon = cartoonJeStaffel(o.gruppe, titel, anbieter)
  if (cartoon) return { cartoon, nichtAngekommen: cartoon.offen }
  return { cartoon, nichtAngekommen: o.gruppe.filter((m) => disney && m.befund !== 'weg' && versatzUnbekannt(m.staffel, o.staffeln, anbieter)) }
}

/** Hakt die angekommenen Meldungen einer geschriebenen Gruppe ab; die übrigen stehen mit ihren Staffeln in der Arbeitsliste. */
export function hakeAngekommeneAb(o: { gruppe: Pruefung[]; nichtAngekommen: Pruefung[]; erledigteIds: Set<number>; offenGeblieben: string[]; ohneZuordnung: OhneZuordnung[]; ids: number[] }): void {
  const offen = new Set(o.nichtAngekommen)
  for (const m of o.gruppe) if (!offen.has(m)) o.erledigteIds.add(m.id)
  if (!offen.size) return
  const staffeln = [...new Set(o.nichtAngekommen.map((m) => m.staffel))].join(', ')
  liegenGeblieben(o.offenGeblieben, o.ohneZuordnung, o.nichtAngekommen[0]!, `Staffel ${staffeln} nicht zuzuordnen`, o.ids, 'Staffelaufteilung der Seite klären')
}
