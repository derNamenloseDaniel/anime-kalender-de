/**
 * **Wem gehört Anbieter-Staffel N, wenn die Staffelliste nicht aufgeht?** (01.01.2027, Aufrufer: `pruefungen-staffel-unbekannt.ts`)
 *
 * Drei Zeichen, in dieser Reihenfolge:
 * 1. Die gelesene Seite steht schon an einem Titel: von Hand (`data/verweise-von-hand.yaml`) oder als Beleg, dort nur mit genau passender
 *    Folgenzahl (Demon Slayer: Eine Seite mit 11 Folgen stand an der Staffel mit 8).
 * 2. Die Folgensumme nach der letzten sicheren Staffel (`staffel-nach-summe.ts`).
 * 3. Ein Cartoon führt selbst eine Staffel N, und sein Beleg sagt dafür schon dasselbe (SpongeBob Staffel 2–16).
 * Widersprechen sich Zeichen oder ein vorhandener Beleg, bleibt die Meldung offen.
 */
import { ausstrahlungsZeit } from '../../shared/titles.ts'
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { groesseDerStaffel, type ReiheMeldung } from './anbieterstaffeln-reihe.ts'
import { adressKern, urteilVon, type DubCheck } from './dub-confirmed.ts'
import { titelNachSumme, type SummenTitel } from './staffel-nach-summe.ts'
import { hauptStaffeln, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import { zeilenBeiTeilladung } from './teilladung.ts'

export type ZeichenUrteil =
  /** Diese Titel sind Staffel N; am Beleg fehlt die Seite noch. */
  | { art: 'titel'; ids: number[] }
  /** Die Titel stehen fest, und ihre Belege sagen schon dasselbe. */
  | { art: 'schon'; ids: number[] }
  | { art: 'offen'; grund: string; zuTun: string }

interface ZeichenTitel {
  id: number
  episodes?: number
  staffeln?: { nr: number; folgen: number }[]
}

export interface ZeichenLage {
  gruppe: readonly ReiheMeldung[]
  /** Alle Meldungen der Adresse, auch abgehakte. */
  alle: readonly ReiheMeldung[]
  plattform: string
  url: string
  /** Kennung der gelesenen Seite, sonst leer. */
  kennung: string
  staffelNr: number
  /** Die Titel, an denen die Meldung hängt. */
  ids: readonly number[]
  reihe: Reiheneintrag[]
  liste: readonly ZeichenTitel[]
  belege: readonly DubCheck[]
  /** Titel, deren Weg die gelesene Seite führt. */
  ausWegen: readonly number[]
  handwege: readonly { anilistId?: number; platform?: string; url?: string }[]
}

/** Sagt der Beleg für die Folgen `von` bis `bis` schon `deutsch`? Ohne Bereiche gilt er für alle; ein Ja aus einem Artikel ist keine Messung. */
export function sagtSchon(c: DubCheck, deutsch: boolean, von: number, bis: number): boolean {
  if (c.available === false || c.nurArtikel) return false
  return c.dubRanges?.length ? c.dubRanges.some((r) => r.dub === deutsch && r.from <= von && r.to >= bis) : c.dub === deutsch
}

const nurDeutsch = (gruppe: readonly ReiheMeldung[]): boolean => gruppe.every((m) => m.befund === 'dub')

/** Was der Befund an diesen Titeln noch ändert. Ein „kein Deutsch“ überschreibt kein Ja an anderer Stelle desselben Anbieters. */
function gegenBelege(ids: number[], { gruppe, belege, plattform, liste }: ZeichenLage): ZeichenUrteil {
  const eigene = (id: number) => belege.filter((c) => c.anilistId === id && c.platform === plattform)
  const ganz = (id: number) => eigene(id).some((c) => sagtSchon(c, true, 1, liste.find((t) => t.id === id)?.episodes ?? Infinity))
  if (nurDeutsch(gruppe)) return { art: ids.every(ganz) ? 'schon' : 'titel', ids }
  const gegen = ids.find((id) => eigene(id).some((c) => urteilVon(c) === 'ja'))
  if (gegen === undefined) return { art: 'titel', ids }
  return { art: 'offen', grund: `„kein Deutsch“ widerspräche dem Beleg am Titel ${gegen}`, zuTun: `Beleg am Titel ${gegen} prüfen` }
}

/** Die Titel, an denen die gelesene Seite schon steht; `offen`, wo ihre Folgenzahl zu keinem davon passt. */
function titelDerSeite({ gruppe, kennung, plattform, liste, belege, ausWegen, handwege }: ZeichenLage): number[] | 'offen' | null {
  if (!/^[A-Z0-9]{10,26}$/.test(kennung)) return null
  const kern = adressKern(amazonTitelAdresse(kennung))
  /* Erst der billige Vergleich: Rund 4800 Belege je Meldung sind zu viele für `adressKern`. */
  const anSeite = (c: { platform?: string; url?: string }): boolean => c.platform === plattform && Boolean(c.url?.includes(kennung)) && adressKern(c.url) === kern
  const vonHand = [...new Set(handwege.filter(anSeite).flatMap((h) => h.anilistId ?? []))]
  if (vonHand.length) return vonHand
  const ids = [...new Set([...ausWegen, ...belege.filter(anSeite).map((c) => c.anilistId)])]
  if (!ids.length) return null
  const folgen = ids.reduce((n, id) => n + (liste.find((t) => t.id === id)?.episodes ?? NaN), 0)
  return folgen === groesseDerStaffel(gruppe) ? ids : 'offen'
}

/** Die Reihe bis zum Tag der Meldung: Was noch nicht lief, kann der Anbieter nicht führen. */
function summenKette({ gruppe, reihe, liste }: ZeichenLage): SummenTitel[] {
  const nummern = staffelNummern(reihe)
  /* „… X“ ist nur hinter einer Neun eine Zehn, sonst ein Namenszusatz („My Next Life as a Villainess … X“ ist Staffel 2). */
  const istZehn = [...nummern.values()].includes(9)
  const nummer = (m: Reiheneintrag) => (/ X$/.test(m.name) && !istZehn ? undefined : nummern.get(m.id))
  const tag = gruppe.map((m) => m.gemeldet_am.slice(0, 10)).sort().at(-1)!
  return hauptStaffeln(reihe)
    .filter((m) => ausstrahlungsZeit(m) <= tag)
    .map((m) => ({ id: m.id, folgen: liste.find((t) => t.id === m.id)?.episodes, nummer: nummer(m) }))
}

function groessenJeStaffel({ gruppe, alle, staffelNr }: ZeichenLage): Map<number, number> {
  const aus = new Map<number, number>()
  for (const nr of new Set(alle.flatMap((m) => m.staffel ?? []))) {
    const groesse = groesseDerStaffel(alle.filter((m) => m.staffel === nr))
    if (groesse) aus.set(nr, groesse)
  }
  /* Zwei Ausgaben derselben Staffel können verschieden lang sein: Für die gefragte zählt die gelesene Seite. */
  aus.delete(staffelNr)
  const eigene = groesseDerStaffel(gruppe)
  return eigene ? aus.set(staffelNr, eigene) : aus
}

/** Sagt der Beleg des Cartoons zu allen Folgen seiner Staffel N schon dasselbe? */
function eigeneStaffelBelegt({ gruppe, plattform, url, staffelNr, ids, liste, belege }: ZeichenLage): boolean {
  const titel = liste.find((t) => ids.length === 1 && t.id === ids[0] && t.id < 0)
  const bisher = titel?.staffeln?.filter((s) => s.nr >= 1 && s.nr <= staffelNr) ?? []
  if (!bisher.some((s) => s.nr === staffelNr)) return false
  const eigene = belege.filter((c) => c.anilistId === titel!.id && c.platform === plattform)
  const deutsch = nurDeutsch(gruppe)
  if (deutsch && eigene.some((c) => sagtSchon(c, true, 1, titel!.episodes ?? Infinity))) return true
  /* Ohne jede frühere Staffel steht nicht fest, bei welcher Folge Staffel N beginnt. */
  if (bisher.length !== staffelNr || !(deutsch || gruppe.every((m) => m.befund === 'kein_dub'))) return false
  const bis = bisher.reduce((n, s) => n + s.folgen, 0)
  const von = bis - bisher.find((s) => s.nr === staffelNr)!.folgen + 1
  return eigene.some((c) => Boolean(c.url) && adressKern(c.url) === adressKern(url) && sagtSchon(c, deutsch, von, bis))
}

/** Das erste Zeichen, das trägt; `null`: keines, die Meldung bleibt offen wie bisher. */
export function ordneUeberZeichen(lage: ZeichenLage): ZeichenUrteil | null {
  if (lage.gruppe.some((m) => m.befund === 'weg')) return null
  if (eigeneStaffelBelegt(lage)) return { art: 'schon', ids: [...lage.ids] }
  if (lage.plattform !== 'primevideo') return null
  const ids = titelDerSeite(lage) ?? titelNachSumme({ kette: summenKette(lage), groessen: groessenJeStaffel(lage), staffelNr: lage.staffelNr })
  if (!ids || ids === 'offen') return null
  /* Mehrere Titel an einer halb geladenen Seite: Welcher davon geladen war, weiß niemand. */
  if (ids.length > 1 && lage.gruppe.some((m) => zeilenBeiTeilladung(m.notiz) !== null)) return null
  return gegenBelege(ids, lage)
}
