/**
 * **Wer oben genannt wird, steht unten** (28.12.2026, N205): Der Kopf nennt jeden Anbieter aus `dubHinweis`. Für Apple TV, Amazon Video,
 * maxdome und andere ohne eigene Plattform speichert kein Sammler eine Adresse; bei 1112 von 1268 Filmen fehlten sie darum in der Liste.
 * Hier steht, wer dort noch keine Zeile hat; die Zeilen zeichnet `jw-ohne-adresse.tsx`.
 */
import { PLATFORMS, type Title } from '@shared/types.ts'
import type { Gruppe } from './stream-pillen.ts'

type Titel = Pick<Title, 'format' | 'dubHinweis' | 'streams' | 'watchLinks'>

/** Name ohne Verkaufszusatz: „Apple TV Store“ und „Apple TV“, „ZDF Select Amazon Channel “ und „ZDF Select“ sind derselbe Anbieter. */
const kern = (name: string): string => name.trim().replace(/ (Amazon Channel|Apple TV channel|Store|Standard with Ads|with Ads)$/i, '').toLowerCase()

/** Die Anbieter des Hinweises, die noch in keiner Zeile der Liste stehen, mit ihren Angebotsarten (Serien: immer Abo). */
export function genannteOhneWeg(title: Titel): { name: string; arten: string }[] {
  const da = new Set([
    ...(title.streams ?? []).map((s) => kern(PLATFORMS[s.platform].name)),
    ...(title.watchLinks ?? []).map((w) => kern(w.name)),
  ])
  return (title.dubHinweis?.anbieter ?? []).flatMap((name, i) => {
    if (da.has(kern(name))) return []
    return [{ name: name.trim(), arten: title.dubHinweis!.arten?.[i] ?? (title.format === 'MOVIE' ? '' : 'a') }]
  })
}

/** Der Bereich der Liste: Abo vor kostenlos vor Kauf/Leihe; ohne bekannte Art „Weitere“. */
export function bereichDerArten(arten: string): Gruppe {
  if (arten.includes('a')) return 'abo'
  if (arten.includes('f')) return 'frei'
  return arten ? 'kauf' : 'unbekannt'
}

export const jwSchluessel = (name: string): string => `jw-${name}`

/** Kennung der Zeile und ihr Bereich, wie `zeilenGruppen` sie für die Wege liefert. */
export const jwGruppen = (title: Titel): [string, Gruppe][] => genannteOhneWeg(title).map((a) => [jwSchluessel(a.name), bereichDerArten(a.arten)])
