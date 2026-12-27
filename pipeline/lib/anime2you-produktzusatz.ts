/**
 * **Produktzusätze hinter dem Titel** (F173 Scheibe 4, 05.12.2026): Disc-Meldungen nennen „Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber)“,
 * der Bestand führt „Sakamoto Days“. Der genaue Namensabgleich der Claude-Lesungen (`anime2you-uebernahme.ts`) fand deshalb 85 Titel nicht.
 * Hier wird der Zusatz nur abgetrennt, wenn er ausschließlich aus Ausgabewörtern besteht (Vol., Box, Edition, Komplettbox, Gesamtausgabe, Schuber,
 * Staffel N); jedes andere Wort („The Eclipse Edition“, „The Wandering Witch“, „Part 2“) oder ein Bereich („Staffel 14 bis 16“, „Staffel 1 und 2“)
 * lässt den Namen, wie er ist: dann bleibt es beim Verlust, nie eine Ratezuordnung. Die Zerlegung selbst ist `titelUndZusatz` der Tabellenleser.
 */
import { titelUndZusatz } from './aussagen-tabellen.ts'

/** Wörter einer Ausgabe-Angabe; Zahlen gelten nur direkt hinter `vol`, `box` oder `staffel`. */
const AUSGABE_WORT = new Set(['vol', 'box', 'limited', 'limitierte', 'limitierten', 'edition', 'special', 'standard', 'steelbook', 'mediabook', '4k', 'komplettbox', 'gesamtausgabe', 'im', 'mit', 'sammelschuber', 'doppelcover', 'schuber', 'staffel'])
const MIT_ZAHL = new Set(['vol', 'box', 'staffel'])
/** Die Fußnotenziffer am letzten Wort („Steelbook3“, Artikel 1085891) gehört nicht zum Wort; „Box3“, „Vol3“ und „Staffel3“ sind Nummern und bleiben unbekannt. */
const ohneFussnote = (w: string): string => (AUSGABE_WORT.has(w.slice(0, -1)) && !MIT_ZAHL.has(w.slice(0, -1)) ? w.replace(/\d$/, '') : w)

export interface OhneProduktzusatz {
  /** Der Titel vor dem Zusatz. */
  kopf: string
  /** Die Staffel, die der Zusatz nennt („– Staffel 2 (Komplettbox)“); ohne Angabe fehlt das Feld. */
  staffel?: number
}

/** Der Name ohne Ausgabe-Zusatz, oder `undefined`, wenn kein Zusatz da ist oder er mehr als eine Ausgabe-Angabe enthält (Wort außerhalb der Liste, Bereich). */
export function ohneProduktzusatz(name: string): OhneProduktzusatz | undefined {
  const { titel, zusatz } = titelUndZusatz(name.replace(/\s+/g, ' ').trim())
  if (!zusatz || !titel) return undefined
  const worte = zusatz.toLowerCase().split(/[^\p{L}\d.]+/u).map((w) => ohneFussnote(w.replace(/\.$/, ''))).filter(Boolean)
  const staffeln: number[] = []
  for (const [i, w] of worte.entries()) {
    if (/^\d{1,2}$/.test(w)) {
      if (!MIT_ZAHL.has(worte[i - 1] ?? '')) return undefined
      if (worte[i - 1] === 'staffel') staffeln.push(Number(w))
    } else if (!AUSGABE_WORT.has(w)) return undefined
  }
  if (staffeln.length > 1) return undefined
  return { kopf: titel, ...(staffeln.length ? { staffel: staffeln[0]! } : {}) }
}

/** Die Bandnummer „Vol. 2“ im Namen einer Disc („Bocchi the Rock! – Vol. 2 (Limited Edition)“); ohne Angabe `undefined`. Ein Band ist eine eigene Ausgabe, keine neue Fassung. */
export function volNummer(name: string): number | undefined {
  const m = /\bvol\.?\s*(\d{1,2})\b/i.exec(name)
  return m ? Number(m[1]) : undefined
}

const BAND_ORDINAL = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte']

/**
 * Der Band, den ein Satz des Artikels nennt („Das erste Volume von »…«“, „das zweite Volume“, „Vol. 3“): nur, wenn der Satz genau einen Band nennt
 * (zwei verschiedene Bände im Satz: kein Band, nie geraten). Der Titel eines Vorschlags geht vor (`volNummer`), der Satz ist der Rückfall.
 */
export function bandImSatz(satz: string): number | undefined {
  const baende = new Set<number>()
  for (const m of satz.matchAll(/\b(erste|zweite|dritte|vierte|fünfte|sechste|siebte|achte)[nrsm]?\s+vol(?:ume|umes)?\b/gi)) baende.add(BAND_ORDINAL.indexOf(m[1]!.toLowerCase()) + 1)
  for (const m of satz.matchAll(/\bvol(?:ume|\.)?\s*(\d{1,2})\b/gi)) baende.add(Number(m[1]))
  return baende.size === 1 ? [...baende][0] : undefined
}

/**
 * „ – Vol. 2“ für den Namen eines automatischen Disc-Eintrags, dessen Artikel den Band nennt, sonst ''. Gefragt wird nur nach diesem Titel:
 * der Band im Titel der Lesung, direkt hinter dem Titel im Zitat („Black Butler: Emerald Witch Arc – Vol. 2 DVD & Blu-ray“ mitten in einer
 * Terminliste) oder im Satz „Das erste Volume von »Clevatess« …“. Ein Band hinter einem anderen Titel derselben Liste zählt nie; zwei
 * verschiedene Bände: keiner.
 */
export function bandZusatz(titel: string, zitat: string): string {
  if (volNummer(titel) !== undefined) return ` – Vol. ${volNummer(titel)}`
  const muster = titel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const dahinter = new Set([...zitat.matchAll(new RegExp(`${muster}(?:\\s*[–-]\\s*Staffel \\d{1,2})?\\s*[–-]\\s*Vol(?:ume|\\.)?\\s*(\\d{1,2})\\b`, 'g'))].map((m) => Number(m[1])))
  const band = dahinter.size === 1 ? [...dahinter][0] : !dahinter.size && zitat.includes(`»${titel}«`) ? bandImSatz(zitat) : undefined
  return band === undefined ? '' : ` – Vol. ${band}`
}
