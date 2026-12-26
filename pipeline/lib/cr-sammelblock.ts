/**
 * **Ein Crunchyroll-Block, mehrere unserer Titel** (22.12.2026, `data/termine-ausgelassen.json`).
 *
 * Crunchyroll führt zwei Cours oft als eine Staffel („The Case Study of Vanitas“, 24 Folgen), bei uns sind es zwei Titel zu je 12.
 * Dazu hängen die Titel oft an verschiedenen Adressen derselben Serienkennung. Die Paarung „ein Block, ein Titel“ verwarf deshalb
 * die ganze Serie („24 datiert, 12 laut Bestand“). Diese Datei teilt den Block an den Folgenzahlen der Titel.
 *
 * Geraten wird nicht. Geteilt wird nur, wenn **alle** datierten Blöcke der Serie restlos in **alle** belegten Titel aufgehen:
 * Titel in der Reihenfolge ihres japanischen Endes, Blöcke nach ihrem ersten deutschen Tag, jede Summe exakt. In einem geteilten Block
 * zählen die Folgen lückenlos, die Titel gehören zur selben Reihe und haben dasselbe Format. Verschiedene Formate (Serie und OVA) gehen
 * nur, wenn der Block an einem einzigen Tag kam: Dann ist gleich, welche Folge die OVA ist.
 */
import type { Title } from '../../shared/types.ts'
import type { CrSerie, CrStaffel } from './crunchyroll-dub.ts'

type Folgen = NonNullable<CrStaffel['deutscheFolgen']>
export type TitelBlock = { titel: Title; block: CrStaffel }

const datierte = (b: CrStaffel): Folgen => (b.deutscheFolgen ?? []).filter((f) => Boolean(f.verfuegbarAb))
const ersterTag = (b: CrStaffel): string => datierte(b).map((f) => f.verfuegbarAb!).sort()[0]!

/** Die Folgen in ihrer Reihenfolge, wenn eine Zählung (Folgennummer, sonst Stelle im Block) jede genau einmal und ohne Lücke nennt — sonst `null`. */
function inReihenfolge(folgen: Folgen): Folgen | null {
  for (const art of ['nummer', 'laufend'] as const) {
    const sortiert = [...folgen].sort((a, b) => (a[art] ?? 0) - (b[art] ?? 0))
    const ab = sortiert[0]?.[art]
    if (ab !== undefined && sortiert.every((f, i) => f[art] === ab + i)) return sortiert
  }
  return null
}

/** Dürfen diese Titel sich einen Block teilen? */
function teilbar(titel: Title[], folgen: Folgen): boolean {
  const eins = titel[0]!
  if (titel.some((t) => t.franchiseId !== eins.franchiseId || !t.jpEnd)) return false
  return titel.every((t) => t.format === eins.format) || new Set(folgen.map((f) => f.verfuegbarAb!.slice(0, 10))).size === 1
}

/** Ein Block, aufgeteilt auf seine Titel; jeder Teil zählt ab 1. */
function teile(block: CrStaffel, titel: Title[]): TitelBlock[] | null {
  if (titel.length === 1) return [{ titel: titel[0]!, block }]
  const folgen = inReihenfolge(datierte(block))
  if (!folgen || !teilbar(titel, folgen)) return null
  let ab = 0
  return titel.map((t) => {
    const teil = folgen.slice(ab, (ab += t.episodes!)).map((f, i) => ({ ...f, nummer: i + 1, laufend: i + 1 }))
    return { titel: t, block: { ...block, folgen: teil.length, deutsch: teil.length, deutscheFolgen: teil } }
  })
}

/**
 * Kurzes Beiwerk (kein TV, höchstens die halbe Laufzeit der längsten) gehört nicht in einen Block aus Folgen voller Länge: Space Dandys
 * Picture Drama (3 × 6 min) hing an derselben Kennung wie die 26 × 24 min und ließ die Summe 29 gegen 26 scheitern (26.12.2026).
 */
function ohneKurzbeiwerk(titel: Title[]): Title[] {
  const lang = Math.max(0, ...titel.map((t) => t.runtimeMin ?? 0))
  return titel.filter((t) => t.format === 'TV' || !t.runtimeMin || t.runtimeMin * 2 > lang)
}

/** Teilt die Blöcke auf die Titel auf — `null`, wenn eine Summe nicht aufgeht oder kein Block mehrere Titel trägt. Geht es mit allen Titeln nicht auf, zählt Kurzbeiwerk nicht mit. */
export function teileSammelbloecke(bloecke: CrStaffel[], titel: Title[]): TitelBlock[] | null {
  return teileRestlos(bloecke, titel) ?? teileRestlos(bloecke, ohneKurzbeiwerk(titel))
}

function teileRestlos(bloecke: CrStaffel[], titel: Title[]): TitelBlock[] | null {
  if (titel.length <= bloecke.length) return null
  const rest = [...titel].sort((a, b) => (a.jpEnd ?? '').localeCompare(b.jpEnd ?? '') || a.id - b.id)
  const raus: TitelBlock[] = []
  for (const block of [...bloecke].sort((a, b) => ersterTag(a).localeCompare(ersterTag(b)))) {
    const soll = datierte(block).length
    const dabei: Title[] = []
    for (let summe = 0; summe < soll && rest.length; summe += dabei[dabei.length - 1]!.episodes!) dabei.push(rest.shift()!)
    if (dabei.reduce((n, t) => n + t.episodes!, 0) !== soll) return null
    const teile_ = teile(block, dabei)
    if (!teile_) return null
    raus.push(...teile_)
  }
  return rest.length ? null : raus
}

/** Vergleich nach dem Tag des Abrufs, der jüngste zuletzt. */
const nachAbruf = (a: CrSerie, b: CrSerie): number => (a.geprueftAm ?? '').localeCompare(b.geprueftAm ?? '')

/** Der jüngste Abruf unter mehreren Einträgen derselben Serie. */
export const juengsterAbruf = (eintraege: CrSerie[]): CrSerie | undefined => [...eintraege].sort(nachAbruf).pop()

/**
 * Kennt ein jüngerer Abruf derselben Serie alle datierten Folgen dieses Eintrags und mehr, ist der Eintrag überholt und der jüngere gilt.
 * Psyren, 22.12.2026: `…/GT00371866/psyren` stand auf dem 02.11. mit 2 Folgen, `…/GT00371866` auf dem 21.12. mit 6; der alte Stand fiel als „2 datiert, 10 laut Bestand“ durch.
 */
export function juengsterStand(serie: CrSerie, eintraege: CrSerie[] = []): CrSerie {
  const guids = (s: CrSerie) => new Set((s.staffeln ?? []).flatMap((b) => datierte(b).map((f) => f.guid)))
  const alt = guids(serie)
  const ueberholt = (s: CrSerie): boolean => {
    if (nachAbruf(s, serie) <= 0) return false
    const neu = guids(s)
    return neu.size > alt.size && [...alt].every((g) => neu.has(g))
  }
  const neuer = juengsterAbruf(eintraege.filter(ueberholt))
  return neuer ? { ...serie, geprueftAm: neuer.geprueftAm, staffeln: neuer.staffeln } : serie
}

/** Die belegten Titel aller Adressen einer Kennung: deutsch bei Crunchyroll an einer dieser Adressen und mit Folgenzahl. */
export function belegteTitel(eintraege: CrSerie[], nachUrl: Map<string, Title[]>): Title[] {
  const raus = new Map<number, Title>()
  for (const { url } of eintraege)
    for (const t of nachUrl.get(url) ?? [])
      if ((t.episodes ?? 0) > 0 && t.streams.some((s) => s.platform === 'crunchyroll' && s.url === url && s.dub === true)) raus.set(t.id, t)
  return [...raus.values()]
}
