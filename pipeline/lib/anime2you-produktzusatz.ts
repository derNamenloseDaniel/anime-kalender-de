/**
 * **Produktzusätze hinter dem Titel** (F173 Scheibe 4, 05.12.2026): Disc-Meldungen nennen „Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber)“,
 * der Bestand führt „Sakamoto Days“. Der genaue Namensabgleich der Claude-Lesungen (`anime2you-uebernahme.ts`) fand deshalb 85 Titel nicht.
 * Hier wird der Zusatz nur abgetrennt, wenn er ausschließlich aus Ausgabewörtern besteht (Vol., Box, Edition, Komplettbox, Gesamtausgabe, Schuber,
 * Staffel N); jedes andere Wort („The Eclipse Edition“, „The Wandering Witch“, „Part 2“) oder ein Bereich („Staffel 14 bis 16“, „Staffel 1 und 2“)
 * lässt den Namen, wie er ist: dann bleibt es beim Verlust, nie eine Ratezuordnung. Die Zerlegung selbst ist `titelUndZusatz` der Tabellenleser.
 */
import { titelUndZusatz } from './aussagen-tabellen.ts'

/** Wörter einer Ausgabe-Angabe; Zahlen gelten nur direkt hinter `vol`, `box` oder `staffel`. */
const AUSGABE_WORT = new Set(['vol', 'box', 'limited', 'limitierte', 'edition', 'special', 'steelbook', 'komplettbox', 'gesamtausgabe', 'mit', 'sammelschuber', 'schuber', 'staffel'])
const MIT_ZAHL = new Set(['vol', 'box', 'staffel'])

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
  const worte = zusatz.toLowerCase().split(/[^\p{L}\d.]+/u).map((w) => w.replace(/\.$/, '')).filter(Boolean)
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
