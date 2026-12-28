/**
 * **Wer oben genannt wird, steht unten** (28.12.2026, N205): Der Kopf nennt jeden Anbieter aus `dubHinweis`; bei 1112 von 1268 Filmen fehlten
 * welche in der Liste. Die meisten bringt die Adresse aus `film-wege.ts` als Pille dorthin. Hier steht der Rest ohne Adresse, gebündelt je
 * Angebotsart; einzeln gelistet waren es bis zu zehn Zeilen ohne Link (bei 390 px gesehen).
 */
import { PLATFORMS, type Title } from '@shared/types.ts'

type Titel = Pick<Title, 'format' | 'dubHinweis' | 'streams' | 'watchLinks'>

/** Derselbe Anbieter unter zwei Namen: Kauf und Werbetarif bei Amazon öffnen die Prime-Seite des Titels, MagentaTV+ und Kixi Select heißen am Weg kürzer. */
const GLEICH: Record<string, string> = { 'amazon video': 'prime video', 'amazon mx player': 'prime video', 'magenta tv+': 'magentatv', 'kixi select': 'kixi' }

/**
 * Name ohne Verkaufszusatz: „Apple TV Store“ und „Apple TV“ sind derselbe Anbieter, „ZDF Select Amazon Channel “, „ZDF Select“ und der Weg
 * „Amazon Prime (ZDF Select)“ derselbe Kanal.
 */
function kern(name: string): string {
  const ohneOrt = name.trim().replace(/^Amazon Prime \((.+)\)$/i, '$1').replace(/ über Apple TV$/i, '').replace(/^Amazon (.+) Channel$/i, '$1')
  const kurz = ohneOrt.replace(/ (Amazon Channel|Apple TV channel|Store|Standard with Ads|with Ads)$/i, '').toLowerCase()
  return GLEICH[kurz] ?? kurz
}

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
