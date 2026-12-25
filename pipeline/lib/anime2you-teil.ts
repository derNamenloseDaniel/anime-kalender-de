/** Staffel- und Teilnummern in Zitaten und Titelnamen der Anime2You-Übernahme (`anime2you-uebernahme.ts`). */

/** Staffel-, Season-, Part-, Cour- und Teil-Nummern im Text („2. Staffel“, „Staffel 2“, „Part 2“, „2nd Season“). Vol. und Box sind Ausgaben, keine Teile des Werks. */
const TEIL_ZAHL = /\b(\d{1,2})\.\s*(?:staffel|season)\b|\b(?:staffel|season|part|cour|teil)\s*0*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)\s+season\b|\b(erste|zweite|dritte|vierte|fünfte|sechste|siebte|achte)[nrs]?\s+(?:staffel|season)\b/gi
const ORDINAL = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte']
export const teilZahlen = (s: string): number[] => [...s.matchAll(TEIL_ZAHL)].map((m) => Number(m[1] ?? m[2] ?? m[3] ?? ORDINAL.indexOf(m[4]!.toLowerCase()) + 1))
