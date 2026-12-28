import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { addDays } from '../../shared/time.ts'
import type { WochenDatei } from '../../shared/wochen-datei.ts'
import { entpackeKachel } from '../../shared/wochen-packen.ts'
import { fuegeWoche, WOCHE_START_GRENZE, type WochenRest } from '../../shared/wochen-teil.ts'
import { gzipGroesse, teileWoche } from './wochen-teilen.ts'

/**
 * Urteil über `woche-kacheln.json` am Bestand (`{ code, text }`): Der Seitenbau teilt sie in eine Startdatei fester Größe und einen Rest (`shared/wochen-teil.ts`), auf
 * ihre eigene Größe kommt es seit dem 27.12.2026 nicht mehr an (davor 22 KB; eine volle Woche hielt hier und am Start-Budget alles an). Rot ist nur, was die Bauart bricht:
 * unlesbar, eine Startdatei über der Grenze oder Teile, die zusammen nicht die Woche ergeben. Warnung (Exit 0), wenn ein einzelner Tag die Startdatei sprengt.
 */
export function bewerteWocheGroesse(pfad: string, grenze: number = WOCHE_START_GRENZE): { code: number; text: string } {
  let woche: WochenDatei
  try {
    woche = entpackeKachel(JSON.parse(readFileSync(pfad, 'utf8')) as WochenDatei)
  } catch {
    return { code: 1, text: `woche-kacheln.json nicht lesbar: ${pfad}` }
  }
  const groessen: number[] = []
  const angeschnitten: string[] = []
  for (let i = 0; i < 7; i++) {
    const tag = addDays(woche.von, i)
    const t = teileWoche(woche, tag, grenze)
    groessen.push(gzipGroesse(t.start))
    if (t.angeschnitten) angeschnitten.push(tag)
    if (groessen[i]! > grenze) return { code: 1, text: `Startdatei der Woche am ${tag}: ${groessen[i]} Byte gzip, erlaubt ${grenze}` }
    const [start, rest] = [t.start, t.rest].map((teil) => teil && entpackeKachel(structuredClone(teil)))
    if (!isDeepStrictEqual(rest ? fuegeWoche(start!, rest as WochenRest) : start, woche)) return { code: 1, text: `Start und Rest der Woche ergeben am ${tag} nicht woche-kacheln.json` }
  }
  const kb = (b: number) => (b / 1024).toFixed(1)
  const text = `Startdatei der Woche ${kb(Math.min(...groessen))} bis ${kb(Math.max(...groessen))} KB gzip je nach Wochentag, Grenze ${kb(grenze)} KB`
  return { code: 0, text: angeschnitten.length ? `⚠ WARNUNG ${text}; allein zu groß: ${angeschnitten.join(', ')} (die Seite wartet dann auf beide Teile)` : text }
}
