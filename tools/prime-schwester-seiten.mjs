/**
 * **Dieselbe Prime-Seite unter mehreren Kennungen** (Issue 8047, 152677): Der Weg trägt B0HL1WGVTX, die Meldung kommt unter B0HKK838BT an.
 * `data/prime-zugeordnet.json` führt je Meldung die Adresse, die Seite (`seite`) und die ASIN nebeneinander. Gelesen über `leseZugeordnet`
 * (der Aufrufer reicht das Ergebnis herein), nur je Titel: Eine Kennung kann mehreren Titeln gehören.
 */
import { primeKennung } from './prime-faellig.mjs'

/** Liefert `(titleId, url)` → die anderen Kennungen derselben Seite. */
export function schwesterSeiten(zugeordnet) {
  const je = new Map()
  for (const [schluessel, m] of Object.entries(zugeordnet)) {
    const ids = [primeKennung(schluessel.split('#')[0]), m.asin, m.seite].filter(Boolean)
    for (const id of ids) {
      const menge = je.get(`${m.titleId}|${id}`) ?? new Set()
      for (const andere of ids) menge.add(andere)
      je.set(`${m.titleId}|${id}`, menge)
    }
  }
  return (titleId, url) => {
    const id = url && primeKennung(url)
    return id ? [...(je.get(`${titleId}|${id}`) ?? [])].filter((x) => x !== id) : []
  }
}

/** Die Adresse einer Kennung, wie eine Meldung sie trägt. */
export const seitenAdresse = (id) => (id.startsWith('amzn1.') ? `https://watch.amazon.de/detail?gti=${id}` : `https://www.amazon.de/gp/video/detail/${id}`)

/** Hängt jedem erneut vorgelegten Eintrag der Liste die Adressen derselben Seite an (`auch`); die Wache fragt sie mit. */
export function mitSchwesterAdressen(liste, schwestern) {
  return Object.fromEntries(
    Object.entries(liste).map(([k, x]) => {
      if (!x.erneut && !x.wiedervorlage) return [k, x]
      const auch = [...new Set((x.eintraege ?? []).flatMap((e) => schwestern(e.id, x.url)))].map(seitenAdresse)
      return [k, auch.length ? { ...x, auch } : x]
    }),
  )
}
