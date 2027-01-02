/**
 * Die Naht zwischen `fetch-pruefungen.ts` und den Regeln für Disney+-Seiten mit mehreren Staffeln: welche Meldungen einer Gruppe ihre
 * Staffel gefunden haben, und das Abhaken danach. **Abgehakt wird nur, was angekommen ist** (26.08.2026), hier je Meldung statt je Gruppe.
 */
import type { CartoonStaffel } from '../../shared/cartoon-staffeln-typ.ts'
import { ohneTote } from './cartoon-aufnahme.ts'
import { cartoonJeStaffel, passenderSchnitt, type CartoonTitel, type JeStaffel } from './cartoon-je-staffel.ts'
import type { CartoonEintrag } from './cartoons.ts'
import { versatzUnbekannt, type DisneyStaffel } from './disney-gesamtnummer.ts'
import type { Staffeleintrag } from './folgenbereiche.ts'
import { liegenGeblieben, type OhneZuordnung } from './meldungen-liste.ts'
import type { Pruefung } from './pruefungen-hilfen.ts'
import { readJson } from './util.ts'

export interface GruppeJeStaffel {
  /** Die Bereiche des Cartoons, je Staffel gezählt; fehlt, wo der übliche Weg gilt. */
  cartoon?: JeStaffel<Pruefung>
  /** Meldungen, zu denen keine Folge entstanden ist: sie bleiben im Briefkasten. */
  nichtAngekommen: Pruefung[]
}

type ListenCartoon = CartoonTitel & { id: number }

interface Seite {
  gruppe: Pruefung[]
  ids: number[]
  liste: readonly ListenCartoon[]
  staffeln: Staffeleintrag[]
  anbieterStaffeln: DisneyStaffel[] | undefined
}

/** TMDBs Staffeln eines Cartoons; sie stehen nur in `data/cartoons.json`. */
let cartoons: Record<string, CartoonEintrag> | undefined
export const tmdbStaffeln = (id: number): CartoonStaffel[] | undefined => (cartoons ??= ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {})))[id]?.staffeln

/** Die eigenen Staffelgrößen eines Cartoons, wo ihre Summe zu seiner Folgenzahl passt. */
export const eigenerSchnitt = (titel: ListenCartoon): number[] | undefined => (titel.id < 0 ? passenderSchnitt(titel, () => tmdbStaffeln(titel.id))?.map((s) => s.folgen) : undefined)

/** Nur Disney+ zählt je Staffel neu und meldet dabei eine Liste, in der die Größe fehlen kann. */
export function ordneJeStaffel({ gruppe, ids, liste, staffeln, anbieterStaffeln = [] }: Seite): GruppeJeStaffel {
  if (gruppe.some((m) => m.plattform !== 'disneyplus')) return { nichtAngekommen: [] }
  const titel = liste.find((t) => ids.length === 1 && t.id === ids[0] && t.id < 0)
  const cartoon = titel && cartoonJeStaffel(gruppe, { episodes: titel.episodes, staffeln: passenderSchnitt(titel, () => tmdbStaffeln(titel.id)) }, anbieterStaffeln)
  if (cartoon) return { cartoon, nichtAngekommen: cartoon.offen }
  return { nichtAngekommen: gruppe.filter((m) => m.befund !== 'weg' && versatzUnbekannt(m.staffel, staffeln, anbieterStaffeln)) }
}

/** Hakt die angekommenen Meldungen einer geschriebenen Gruppe ab; die übrigen stehen mit ihren Staffeln in der Arbeitsliste. */
export function hakeAngekommeneAb(o: { gruppe: Pruefung[]; nichtAngekommen: Pruefung[]; erledigteIds: Set<number>; offenGeblieben: string[]; ohneZuordnung: OhneZuordnung[]; ids: number[] }): void {
  const offen = new Set(o.nichtAngekommen)
  for (const m of o.gruppe) if (!offen.has(m)) o.erledigteIds.add(m.id)
  if (!offen.size) return
  const staffeln = [...new Set(o.nichtAngekommen.map((m) => m.staffel))].join(', ')
  liegenGeblieben(o.offenGeblieben, o.ohneZuordnung, o.nichtAngekommen[0]!, `Staffel ${staffeln} nicht zuzuordnen`, o.ids, 'Staffelaufteilung der Seite klären')
}
