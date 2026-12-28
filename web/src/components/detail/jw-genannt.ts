/**
 * **Wer oben genannt wird, steht unten** (28.12.2026, N205): Der Kopf nennt jeden Anbieter aus `dubHinweis`. Für Apple TV, Amazon Video,
 * maxdome und andere ohne eigene Plattform speichert kein Sammler eine Adresse; bei 1112 von 1268 Filmen fehlten sie darum unten.
 * Hier steht, wer noch keine Zeile hat, gebündelt je Angebotsart; einzeln gelistet waren es bis zu zehn Zeilen ohne Link (bei 390 px gesehen).
 */
import { PLATFORMS, type Title } from '@shared/types.ts'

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

export type JwText = 'detail.jwAbo' | 'detail.jwFrei' | 'detail.jwKauf' | 'detail.jwLeihe' | 'detail.jwKaufLeihe' | 'detail.jwAuch'

/** Eine Zeile je Art, Abo vor kostenlos vor Kauf/Leihe vor „Auch bei“ (Art unbekannt); jeder Anbieter steht einmal. */
export function jwZeilen(title: Titel): { text: JwText; anbieter: string }[] {
  const alle = genannteOhneWeg(title)
  const abo = alle.filter((a) => a.arten.includes('a'))
  const frei = alle.filter((a) => !abo.includes(a) && a.arten.includes('f'))
  const kauf = alle.filter((a) => !abo.includes(a) && !frei.includes(a) && a.arten)
  const arten = kauf.map((a) => a.arten).join('')
  const kaufText = !arten.includes('l') ? 'detail.jwKauf' : arten.includes('k') ? 'detail.jwKaufLeihe' : 'detail.jwLeihe'
  const gruppen: [JwText, typeof alle][] = [['detail.jwAbo', abo], ['detail.jwFrei', frei], [kaufText, kauf], ['detail.jwAuch', alle.filter((a) => !a.arten)]]
  return gruppen.flatMap(([text, liste]) => (liste.length ? [{ text, anbieter: liste.map((a) => a.name).join(', ') }] : []))
}
