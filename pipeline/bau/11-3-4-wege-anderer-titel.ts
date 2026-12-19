import { type Title } from '../../shared/types.ts'
import { seitenKern } from '../../shared/adresse-kern.ts'
import { belegteVerweisKerne, seitenKerne, staffelAusName, wegVonAnderemTitel, type FremderWeg, type Geschwister } from '../../shared/weg-anderer-titel.ts'
import { loadWatchLinks } from '../lib/curated.ts'
import { log } from '../lib/util.ts'

/** „Amazon Prime (Aniverse)“: Prime-Kanal-Wege hat ein eigener Auftrag, dieser Schritt fasst sie nicht an. */
const PRIME_KANAL_WEG = /^(?:Amazon Prime|Prime Video) \(.+\)$/i

/**
 * **Ein Weg, der zu einem anderen Titel der Reihe gehört, steht an diesem nicht als „Sprache offen“** (Daniel, 19.12.2026, Black Clover
 * Staffel 2: Netflix, Pluto TV und Amazon Video zeigten Staffel-1-Inhalt). JustWatch führt eine Serie als einen Eintrag; jede Staffel der Reihe
 * bekam dessen Angebote. Entfernt wird nur, was eine Quelle widerlegt (`wegVonAnderemTitel`): der Pfad nennt eine andere Staffel, oder die Seite
 * trägt laut Folgenbereichen eines Geschwisters nur dessen Folgen und dieser Titel hat dort keinen Verweis. Nie der Haken des Geschwisters.
 * Von Hand eingetragene Wege (`data/watch-links.yaml`) bleiben. Gibt die Zahl der entfernten Wege je Grund zurück (und meldet sie).
 */
export function entferneWegeAndererTitel(
  titles: Map<number, Title>,
  handAdressen: ReadonlySet<string> = seitenKerne(loadWatchLinks().flatMap((e) => (e.links ?? []).map((l) => l.url))),
): Record<FremderWeg, number> {
  const jeReihe = new Map<number, Title[]>()
  for (const t of titles.values()) if (t.franchiseId !== undefined) jeReihe.set(t.franchiseId, [...(jeReihe.get(t.franchiseId) ?? []), t])
  const zaehler: Record<FremderWeg, number> = { adresse: 0, staffel: 0 }
  for (const t of titles.values()) {
    if (!t.watchLinks?.length) continue
    const geschwister: Geschwister[] = (jeReihe.get(t.franchiseId ?? -1) ?? [])
      .filter((g) => g.id !== t.id)
      .map((g) => ({
        id: g.id,
        adressen: seitenKerne([...(g.streams ?? []).map((s) => s.url), ...(g.watchLinks ?? []).map((w) => w.url)]),
        verweise: belegteVerweisKerne(g.streams ?? []),
      }))
    const eigene = seitenKerne((t.streams ?? []).map((s) => s.url))
    const staffel = staffelAusName(t)
    t.watchLinks = t.watchLinks.filter((w) => {
      if (handAdressen.has(seitenKern(w.url)) || PRIME_KANAL_WEG.test(w.name)) return true
      const grund = wegVonAnderemTitel(w.url, eigene, staffel, geschwister)
      if (grund) zaehler[grund]++
      return !grund
    })
  }
  const summe = zaehler.adresse + zaehler.staffel
  if (summe) log(`${summe} Bezugswege entfernt, die zu einem anderen Titel der Reihe gehören (${zaehler.staffel} Pfad nennt andere Staffel, ${zaehler.adresse} Seite trägt laut Folgenbereich nur das Geschwister)`)
  return zaehler
}
