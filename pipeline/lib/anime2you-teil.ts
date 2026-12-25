import type { Release, Title } from '../../shared/types.ts'
import { bereichPasst, folgenbereichAusZusatz, type Folgenbereich } from './folgenbereich-meldung.ts'
import { titelNamen } from './titel-name-trifft.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'

/** Staffel- und Teilnummern in Zitaten und Titelnamen der Anime2You-Übernahme (`anime2you-uebernahme.ts`). */

/** Staffel-, Season-, Part-, Cour- und Teil-Nummern im Text („2. Staffel“, „Staffel 2“, „Part 2“, „2nd Season“). Vol. und Box sind Ausgaben, keine Teile des Werks. */
const TEIL_ZAHL = /\b(\d{1,2})\.\s*(?:staffel|season)\b|\b(?:staffel|season|part|cour|teil)\s*0*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+season\b|\b(erste|zweite|dritte|vierte|fünfte|sechste|siebte|achte)[nrs]?\s+(?:staffel|season)\b/gi
const ORDINAL = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte']
export const teilZahlen = (s: string): number[] => [...s.matchAll(TEIL_ZAHL)].map((m) => Number(m[1] ?? m[2] ?? m[3] ?? ORDINAL.indexOf(m[4]!.toLowerCase()) + 1))

/** Ein Folgenbereich samt der Staffel oder dem Teil, den das Zitat dafür nennt. */
export interface Teilbereich extends Folgenbereich {
  teil: number
  wort: 'Staffel' | 'Teil'
}

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Führt der Bestand die genannte Staffel als eigenen Titel („Chained Soldier 2“)? Dann zählt sie ihre Folgen selbst, der Bereich gehört nicht zur ersten. */
function eigenerTitel(t: Title, teil: number, alle: Title[]): boolean {
  const namen = titelNamen(t).map(glatt).filter(Boolean)
  return alle.some((x) => x.id !== t.id && x.format !== 'MOVIE' && titelNamen(x).some((n) => namen.some((k) => glatt(n).startsWith(k)) && (teilZahlen(n).includes(teil) || new RegExp(`\\b${teil}$`).test(n.trim()))))
}

/**
 * **„Staffel 6 · Folge 284 bis 348“ an einem Titel, der alle Folgen durchzählt** (Naruto Shippuden 500, Gachiakuta 24; Artikel 1089249, 25.12.2026). AniList führt
 * dort keine Staffeln, die Übernahme verwarf den Termin als `ohneTeil`, und jede Staffel brauchte einen Handeintrag. Der Bereich sagt, welche Folgen gemeint sind:
 * er muss im Zitat stehen, hinter Folge 1 beginnen und in die Folgenzahl passen. Nur Streaming; genau eine Staffel- oder Teilnummer; sonst wird nicht geraten.
 */
export function teilbereich(v: GespeicherterVorschlag, t: Title, alle: Title[]): Teilbereich | undefined {
  if (!v.plattform || ['disc', 'tv', 'kino'].includes(v.plattform)) return undefined
  const b = folgenbereichAusZusatz(`Folgen ${v.folgen ?? ''}`)
  const teile = [...new Set(teilZahlen(v.zitat))]
  if (!b || b.von === 1 || teile.length !== 1) return undefined
  const zahlen = new Set((v.zitat.match(/\d+/g) ?? []).map(Number))
  if (!zahlen.has(b.von) || !zahlen.has(b.bis) || !bereichPasst(t, b, alle) || eigenerTitel(t, teile[0]!, alle)) return undefined
  return { ...b, teil: teile[0]!, wort: /staffel|season/i.test(v.zitat) ? 'Staffel' : 'Teil' }
}

/** Meint der vorhandene Termin dieselben Folgen? Gleicher Tag, sich schneidende Folgen oder dieselbe Nummer im Namen („– Staffel 5“ ohne Folgenzahl). */
export function meintTeil(r: Release, b: Teilbereich, tag: string): boolean {
  const { firstEpisodeDate, firstEpisodeNumber: von = 1, episodeCount: n } = r.schedule
  return firstEpisodeDate === tag || teilZahlen(r.name).includes(b.teil) || (n !== undefined && von <= b.bis && von + n - 1 >= b.von)
}
