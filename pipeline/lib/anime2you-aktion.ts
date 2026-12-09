/**
 * Art „aktion“ der Anime2You-Extraktion: Preisaktion eines Shops (Akiba Pass Shop, Banana Fish, Artikel 1082439 vom 08.12.2026:
 * „nur heute zu Sonderpreisen“, Adventskalender-Türchen). Der Lauf las den Artikel und lieferte 0 Vorschläge, weil es die Art nicht gab.
 * Der Vorschlag trägt Shop (`anbieter`), Ende (`datum` + `uhrzeit`), Beginn und Produkte; Aktionswort und Ende müssen im Zitat stehen
 * („nur heute“ zählt als Ende am Tag des Artikels). Übernommen wird von Hand nach `data/aktionen.yaml`.
 */
import { findDates } from './feed.ts'

/**
 * Wörter, an denen ein Artikel eine Preisaktion meldet (auch die Kategorie „Sonderangebote“ und der Shop-Pfad `collections/sales`).
 * Bloßes „Angebot“ fehlt mit Absicht: „im Angebot von Netflix“ steht in fast jeder Streaming-Meldung.
 */
export const AKTION_WORT = /sonderpreis|sonderangebot|reduziert|rabatt|preisaktion|\bsale\b|collections\/sales|adventskalender|türchen|black friday|cyber monday/i
const HEUTE = /\b(?:nur\s+)?heute\b/i

export interface AktionsFelder {
  /** `JJJJ-MM-TT`, nur wenn der Artikel einen Beginn nennt. */
  beginn: string | null
  /** Die reduzierten Produkte, wie der Artikel sie nennt (ohne Adressen). */
  produkte: string[]
}

/**
 * Die Aktionswörter eines Artikeltexts — leer, wenn er keine Aktion meldet. Der Bericht des Laufs nennt jeden Artikel mit Aktionswort,
 * der ohne Vorschlag blieb, statt ihn still als „0 Vorschläge“ zu verbuchen.
 */
export function aktionsSignal(text: string): string[] {
  const global = new RegExp(AKTION_WORT.source, 'gi')
  return [...new Set([...text.matchAll(global)].map((m) => m[0].toLowerCase()))]
}

/** Felder `beginn` und `produkte` der Rohantwort – oder der Grund, warum sie nicht taugen. */
export function leseAktion(r: Record<string, unknown>): AktionsFelder | string {
  const beginn = r.beginn ?? null
  if (beginn !== null && (typeof beginn !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(beginn))) return 'aktion: beginn muss ein Tag (JJJJ-MM-TT) oder null sein'
  const p = r.produkte
  const gut = Array.isArray(p) && p.length >= 1 && p.length <= 12 && p.every((x) => typeof x === 'string' && x.trim().length >= 2 && x.length <= 80 && !/https?:|www\./i.test(x))
  if (!gut) return 'aktion: produkte muss eine Liste von 1 bis 12 Namen ohne Adresse sein'
  return { beginn: beginn as string | null, produkte: (p as string[]).map((x) => x.trim()) }
}

/** Gegenprobe am Zitat: Aktionswort, Shop und Ende stehen darin; „nur heute“ heißt: Ende am Tag des Artikels. */
export function pruefeAktion(v: { zitat: string; datum: string | null; anbieter: string | null }, veroeffentlicht: string): string | undefined {
  if (!AKTION_WORT.test(v.zitat)) return 'aktion, aber das Zitat nennt kein Aktionswort (Sonderpreis, reduziert, Rabatt, Angebot …)'
  if (!v.anbieter) return 'aktion ohne anbieter (Shop)'
  if (!v.datum) return 'aktion ohne Ende (datum)'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.datum)) return 'datum ist kein JJJJ-MM-TT'
  const imZitat = findDates(v.zitat, veroeffentlicht, true).some((d) => d.iso === v.datum)
  const heute = v.datum === veroeffentlicht && HEUTE.test(v.zitat)
  if (!imZitat && !heute) return `Ende ${v.datum} steht nicht im Zitat (auch nicht als „heute“ am Artikeltag)`
  return v.datum < veroeffentlicht ? 'Ende liegt vor dem Artikeldatum' : undefined
}
