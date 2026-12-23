/** Seiten-Detektiv: „Verpasst?“ bei jedem Stand von „gesehen bis“. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-verpasst.md`. */
import { ordneVerpasst, type Verfuegbar } from '../../web/src/lib/verpasst.ts'
import type { Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { feldVon, hoechstwertImFeld, type FeldHtml } from './regeln-seite-meldungen.ts'
import { tagUndUhr, type SeitenBestand as Bestand } from './seite-hilfen.ts'
import { sichtVon } from './seite-sicht.ts'

const fund = (t: Title, schluessel: string, text: string): Treffer => ({ schluessel, text: `${titelName(t)}${text}`, ort: `/t/${t.slug}/` })

/**
 * DD-50: Ein Titel verschwindet aus „Verpasst?“, bevor alles gesehen ist (Black Clover, 23.12.2026: bei „gesehen bis“ 1 von 170 war er weg). Gerechnet, als wäre
 * jeder Titel Favorit: Wer bei 0 gesehenen dort steht, muss es bei 1 und bei „eine fehlt noch“ auch, und nach „Gesehen“ nicht mehr. Die Höchstzahl liest die Regel am Feld.
 */
export function verpasstVerschwindet(b: Bestand, verfuegbar: Verfuegbar = sichtVon(b).verfuegbar, feld: FeldHtml = feldVon(b)): Regel {
  const s = sichtVon(b)
  const { heute, uhr } = tagUndUhr(s.jetzt)
  const je = new Map(b.titles.map((t) => [t.id, t]))
  const alle = new Set(je.keys())
  const hoechstens = new Map<number, number>()
  const stehen = (stand: (id: number) => number) =>
    new Map(ordneVerpasst(s.events, alle, Object.fromEntries([...hoechstens.keys()].map((id) => [id, stand(id)])), heute, uhr, verfuegbar).map((e) => [e.titelId, e]))
  const amAnfang = ordneVerpasst(s.events, alle, {}, heute, uhr, verfuegbar)
  for (const e of amAnfang) {
    const bis = hoechstwertImFeld(feld(je.get(e.titelId)!))
    if (typeof bis === 'number') hoechstens.set(e.titelId, bis)
  }
  const [beiEins, fastFertig] = [stehen(() => 1), stehen((id) => hoechstens.get(id)! - 1)]
  const treffer: Treffer[] = []
  for (const e of amAnfang) {
    const bis = hoechstens.get(e.titelId)
    if (bis === undefined) continue
    const t = je.get(e.titelId)!
    const weg = bis > 1 && !beiEins.has(t.id) ? 1 : bis > 1 && !fastFertig.has(t.id) ? bis - 1 : undefined
    if (weg) treffer.push(fund(t, `${t.id}|weg`, `: verschwindet aus „Verpasst?“ bei ${weg} von ${bis} gesehenen Folgen`))
    else if (e.allesGesehen !== bis) treffer.push(fund(t, `${t.id}|knopf`, `: „Gesehen“ trägt ${e.allesGesehen} ein, „gesehen bis“ geht bis ${bis}`))
  }
  return regel('DD-50', 'Titel verschwindet aus „Verpasst?“, bevor alles gesehen ist', 'Favorit verliert die Folgen aus dem Blick, die noch fehlen', hoechstens.size, treffer)
}
