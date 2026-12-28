import { ladeHandSeiten, ohneAbrufAndererSeite } from './anisearch-hand.ts'
import { readJson } from './util.ts'

/** Ein von Hand verworfenes Paar der aniSearch-Brücke (`data/anisearch-mal-verworfen.json`, Schlüssel = MAL-Kennung). `anilist` nur, wenn `anisearch.json` die Seite demselben AniList-Titel zuordnet. */
export type VerworfenesPaar = { anisearch: number; anilist?: number; grund: string }
export type Verworfene = Record<string, VerworfenesPaar>

export const ladeVerworfene = (lies: typeof readJson = readJson): Verworfene => lies<Verworfene>('data/anisearch-mal-verworfen.json', {})

/** Streicht die verworfenen MAL-Paare aus der Brücke MAL → aniSearch; die Abrufdatei wird täglich überschrieben, die Streichung steht daneben. */
export function ohneVerworfene(paare: Record<string, number>, verworfen: Verworfene): Record<string, number> {
  return Object.fromEntries(Object.entries(paare).filter(([mal, as]) => verworfen[mal]?.anisearch !== as))
}

/** Streicht aus einer Zuordnung AniList-Kennung → Eintrag mit `anisearchId` jede verworfene Seite dieses Titels; ein anderer Titel auf derselben Seite bleibt. */
export function ohneVerworfeneSeiten<T extends object>(zuordnung: Record<string, T>, verworfen: Verworfene): Record<string, T> {
  const weg = new Set(Object.values(verworfen).filter((v) => v.anilist !== undefined).map((v) => `${v.anilist}:${v.anisearch}`))
  return Object.fromEntries(Object.entries(zuordnung).filter(([anilist, e]) => !weg.has(`${anilist}:${(e as { anisearchId?: number }).anisearchId}`)))
}

/** `data/anisearch-mal.json` ohne die verworfenen MAL-Paare — der Weg für jeden Leser der Brücke (Bau und Katalogabgleich). */
export function ladeAnisearchMal(lies: typeof readJson = readJson): Record<string, number> {
  return ohneVerworfene(lies<Record<string, number>>('data/anisearch-mal.json', {}), ladeVerworfene(lies))
}

/** `data/anisearch-ids-katalog.json` (AniList → aniSearch) ohne die verworfenen Seiten des jeweiligen AniList-Titels. */
export function ladeAnisearchKatalog(lies: typeof readJson = readJson): Record<string, number> {
  const roh = lies<Record<string, number>>('data/anisearch-ids-katalog.json', {})
  const frei = ohneVerworfeneSeiten(Object.fromEntries(Object.entries(roh).map(([anilist, anisearchId]) => [anilist, { anisearchId }])), ladeVerworfene(lies))
  return Object.fromEntries(Object.entries(frei).map(([anilist, e]) => [anilist, e.anisearchId]))
}

/** Eine Abrufdatei (AniList-Kennung → Eintrag mit `anisearchId`) ohne die Einträge fremder Seiten: von Hand verworfen oder von Hand an eine andere Seite gebunden. */
export function nurEigeneSeiten<T extends object>(abruf: Record<string, T>, lies: typeof readJson = readJson): Record<string, T> {
  return ohneAbrufAndererSeite(ohneVerworfeneSeiten(abruf, ladeVerworfene(lies)), ladeHandSeiten())
}

/** `data/anisearch.json` ohne die Einträge fremder Seiten — der einzige Weg, die Datei im Bau zu lesen (jeder Leser sieht dieselbe Zuordnung). */
export function ladeAnisearchAbruf<T extends object>(lies: typeof readJson = readJson): Record<string, T> {
  return nurEigeneSeiten(lies<Record<string, T>>('data/anisearch.json', {}), lies)
}

/**
 * Die Brücke für die Auffrischung: dazu jede Handbindung außerhalb der Brücke, deren Seite schon im Abruf liegt. Ohne sie blieb ihr erster Abruf für immer stehen.
 * Titel ohne Abruf kommen nicht dazu: Teilen sich mehrere eine Seite, füllt sie keinen Cache-Eintrag (`anisearch-archiv-vorrang.ts`).
 */
export function mitHandAbrufen(bruecke: Record<string, number>, abruf: Record<string, { anisearchId?: number }>, gebunden: ReadonlyMap<string, number> = ladeHandSeiten()): Record<string, number> {
  const geholt = [...gebunden].filter(([anilist, seite]) => abruf[anilist]?.anisearchId === seite)
  return { ...Object.fromEntries(geholt), ...bruecke }
}

/**
 * Die ID-Brücke (`data/anime-ids.json`), wie die Sammler sie lesen: ohne verworfene Seiten, und wo die Handdatei bindet, gilt deren Seite. Sonst holte jeder Lauf
 * die falsche Seite erneut und die richtige nie. Eine Handbindung ohne Eintrag in der Brücke kommt nicht dazu (die holen `archivLuecken` und der Katalogabgleich).
 */
export function geltendeSeiten(bruecke: Record<string, number>, verworfen: Verworfene = ladeVerworfene(), hand: ReadonlyMap<string, number> = ladeHandSeiten()): Record<string, number> {
  const frei = ohneVerworfeneSeiten(Object.fromEntries(Object.entries(bruecke).map(([anilist, anisearchId]) => [anilist, { anisearchId }])), verworfen)
  return Object.fromEntries(Object.entries(frei).map(([anilist, e]) => [anilist, hand.get(anilist) ?? e.anisearchId]))
}
