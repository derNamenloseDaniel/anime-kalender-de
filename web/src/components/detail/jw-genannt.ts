/**
 * **Oben steht nur, wer unten mit Link steht** (28.12.2026, N205): `dubHinweis.anbieter` nennt jeden Anbieter, den JustWatch mit deutschem Ton führt.
 * Für Apple TV, Amazon Video, maxdome, Rakuten und MagentaTV speichert der Film-Sammler keine Adresse; die Liste darunter führte sie nicht
 * (1112 von 1268 Filmen mit Hinweis). Die Kopfzeile nennt darum nur Anbieter mit einem Weg samt Adresse.
 */
import { PLATFORMS, type Title } from '@shared/types.ts'

/** Name ohne Verkaufszusatz: „Apple TV Store“ und „Apple TV“, „ZDF Select Amazon Channel “ und „ZDF Select“ sind derselbe Anbieter. */
const kern = (name: string): string => name.trim().replace(/ (Amazon Channel|Apple TV channel|Store|Standard with Ads|with Ads)$/i, '').toLowerCase()

/** Die Anbieter des Hinweises, die unten mit Link stehen, als Aufzählung; leer ohne einen. */
export function genannteAnbieter(title: Pick<Title, 'dubHinweis' | 'streams' | 'watchLinks'>): string {
  const unten = new Set([
    ...(title.streams ?? []).filter((s) => s.url).map((s) => kern(PLATFORMS[s.platform].name)),
    ...(title.watchLinks ?? []).map((w) => kern(w.name)),
  ])
  return (title.dubHinweis?.anbieter ?? []).filter((a) => unten.has(kern(a))).join(', ')
}
