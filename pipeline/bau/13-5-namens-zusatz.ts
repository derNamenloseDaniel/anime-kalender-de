import { anzeigeName, grundName } from '../../shared/titles.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { gleicheAnzeige, namensZusaetze, terminAnzeige } from '../lib/namens-zusatz.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { FILME_AUSGABE } from './animationsfilme.ts'
import { OUT } from './grundlagen.ts'

/** Die Dateien, aus denen jeder Titel der Seite stammt. */
export const TITEL_DATEIEN = ['titles.json', 'ohne-synchro.json', 'cartoons.json', FILME_AUSGABE] as const
const SAISON_DATEIEN = ['saison.json', 'saison-ausblick.json'] as const

/** Setzt den Zusatz an jeden Eintrag; ein Eintrag unter anderem Namen (`fortsetzungsName` der Saison) behält ihn. Gibt zurück, ob sich etwas änderte. */
function setze(eintraege: Title[], zusatz: ReadonlyMap<number, string>, grund: ReadonlyMap<number, string>): boolean {
  const betroffen = eintraege.filter((t) => zusatz.has(t.id) && grundName(t) === grund.get(t.id))
  for (const t of betroffen) t.namensZusatz = zusatz.get(t.id)
  return betroffen.length > 0
}

/** Termine heißen im Kalender, im Abo und in der Mail wie ihr Titel; `name` bleibt der Name aus der Quelle. */
function benenneTermine(releases: Release[], events: ReleaseEvent[], titel: ReadonlyMap<number, Title>): number {
  const neu = new Map<string, string>()
  for (const r of releases) {
    const t = titel.get(r.titleId)
    const anzeige = t && terminAnzeige(r.name, t)
    if (anzeige) neu.set(r.slug, (r.anzeige = anzeige))
  }
  for (const e of events) e.name = neu.get(e.releaseSlug) ?? e.name
  return neu.size
}

/**
 * Schreibt `namensZusatz` an alle gleichnamigen Teile einer Reihe (Regel und Anlass: `lib/namens-zusatz.ts`). Läuft erst, wenn alle Titeldateien stehen, und
 * vor Kern, News, Terminen und Abos: Abgleiche und Suchadressen früherer Schritte sehen den Namen aus der Quelle.
 */
export function ergaenzeNamensZusatz({ titles, releases, events }: { titles: Map<number, Title>; releases: Release[]; events: ReleaseEvent[] }): void {
  const dateien = TITEL_DATEIEN.map((d) => ({ pfad: `${OUT}/${d}`, titel: readJson<Title[]>(`${OUT}/${d}`, []) }))
  const alle = dateien.flatMap((d) => d.titel)
  const zusatz = namensZusaetze(alle)
  const grund = new Map(alle.map((t) => [t.id, grundName(t)]))
  for (const d of dateien) if (setze(d.titel, zusatz, grund)) writeJson(d.pfad, d.titel)
  setze([...titles.values()], zusatz, grund)
  for (const d of SAISON_DATEIEN) {
    const saison = readJson<{ katalog?: Title[] }>(`${OUT}/${d}`, {})
    if (setze(saison.katalog ?? [], zusatz, grund)) writeJson(`${OUT}/${d}`, saison)
  }
  const termine = benenneTermine(releases, events, new Map(alle.map((t) => [t.id, t])))
  log(`${zusatz.size} gleichnamige Reihenteile mit Zusatz, ${termine} Release(s) danach benannt`)
  for (const g of gleicheAnzeige(alle)) log(`  ⚠ gleicher Name ohne belegten Unterschied: ${anzeigeName(g[0]!)} (${g.map((t) => t.id).join(', ')})`)
}
