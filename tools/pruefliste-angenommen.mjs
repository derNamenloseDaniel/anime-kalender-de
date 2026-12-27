/**
 * Prime-Wege, deren „deutsch“ nur angenommen ist und deren Seite niemand gelesen hat, ans Ende der Prüfliste der Erweiterung (26.12.2026).
 * Höchstens `HOECHSTENS` auf einmal: Der Altbestand sind Hunderte (423 Seiten am 27.12.2026), die Liste lädt auf jeder Amazon-Seite. 150 sind rund 55 KB, Disney+ lädt 108 KB. Wird einer gemeldet, rückt der nächste nach.
 */
import { primeKennung } from './prime-faellig.mjs'
import { angenommeneWege, nachBekanntheit, teileNachMessung } from './ton-nie-gemessen.ts'

export const HOECHSTENS = 150

/** `gesehen`: Seiten, zu denen schon irgendeine Prime-Meldung vorliegt; dort käme dieselbe Antwort noch einmal. */
export function mitAngenommenen(offen, titel, belege, meldungen, { gesehen = new Set(), name = (t) => t.titleDe ?? String(t.id), hoechstens = HOECHSTENS } = {}) {
  const liste = { ...offen }
  const wege = angenommeneWege(titel).filter((w) => w.platform === 'primevideo')
  let dazu = 0
  for (const w of teileNachMessung(wege, belege, meldungen).nie.sort(nachBekanntheit)) {
    if (dazu >= hoechstens) break
    const url = w.seite ?? w.url
    const kennung = primeKennung(url)
    if (!kennung || liste[kennung] || gesehen.has(kennung)) continue
    liste[kennung] = {
      titel: name(w.t),
      url,
      erneut: `${w.anbieter}: „deutsch“ nur angenommen, Seite nie gelesen. Bitte melden`,
      eintraege: [{ id: w.t.id, name: name(w.t), folgen: w.t.episodes ?? null, offen: true }],
    }
    dazu++
  }
  return { liste, dazu }
}
