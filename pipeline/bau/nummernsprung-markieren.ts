import type { Title } from '../../shared/types.ts'
import { netflixKennung } from '../lib/handbeleg-anbieter-zaehlung.ts'
import { findeSpruenge, summeUndHoechste, type NummernListen } from '../lib/handbeleg-nummernsprung.ts'
import { log, readJson } from '../lib/util.ts'

/**
 * Trägt Netflix' Nummernsprünge am Weg ein (`StreamLink.nummernLuecke`, Anlass Black Clover 97940: Netflix zählt 102, dann 104, die Folge 103 fehlt nicht).
 * Quelle ist Netflix' Staffelliste (`data/anbieter-staffeln.json`, Erkennung `findeSpruenge`). Der Hinweis sagt „Keine Folge fehlt“, das trägt nur, wenn unsere
 * Folgenzahl genau der Summe der Liste entspricht: weniger = ein Titel je Staffel (zählt für sich), mehr = Netflix führt Folgen wirklich nicht (Boruto, 12 Folgen).
 * Gibt die Zahl der markierten Titel und Wege zurück.
 */
export function markiereNummernspruenge(titles: Iterable<Title>, listen: NummernListen): { titel: number; wege: number } {
  const markiert = new Set<number>()
  let wege = 0
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      const kennung = s.platform === 'netflix' ? netflixKennung(s.url) : undefined
      const staffeln = kennung ? listen[kennung]?.staffeln : undefined
      const spruenge = findeSpruenge(staffeln)
      if (!spruenge.length || !staffeln) continue
      if (t.episodes !== summeUndHoechste(staffeln).summe) continue // nur wenn nichts fehlt: Boruto (293 Folgen, Liste summiert 281, Netflix 193–204 fehlen wirklich) bekommt keinen Hinweis
      s.nummernLuecke = spruenge.map((x): [number, number] => [x.fehlt, x.bis])
      markiert.add(t.id)
      wege++
    }
  }
  return { titel: markiert.size, wege }
}

/** Bau-Schritt: liest die Staffelliste und meldet im Baulog, wie viele Titel und Pillen einen Sprung tragen. */
export function markiereNummernspruengeImBau(titles: Iterable<Title>): void {
  const { titel, wege } = markiereNummernspruenge(titles, readJson<NummernListen>('data/anbieter-staffeln.json', {}))
  log(`Nummernsprung am Anbieter: ${titel} Titel, ${wege} Pille(n) mit Sprung`)
}
