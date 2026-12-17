import { pillenZiel, suchNameVon } from '../../shared/pillen-ziel.ts'
import type { Release, Title } from '../../shared/types.ts'

/**
 * **Wächter: keine Pille ohne Ziel** (Daniel, 17.12.2026, Heidi auf RTL+: „kein Klick möglich … das muss immer funktionieren").
 * Jeder Termin und jeder Weg (`streams[]`) muss über `shared/pillen-ziel.ts` irgendwohin führen: Adresse, Suche des Anbieters,
 * bei TV/Kino die Quelle. Fehlt das, bräche der Bau ab (`13-5-kerndateien.ts`), statt eine tote Pille auszuliefern.
 * Die Suchadresse selbst kommt nie in die Daten (Regel `11-3-3`); hier wird nur gerechnet, ob die Oberfläche sie bilden kann.
 */
export function pillenZielFehler(releases: Release[], titles: Title[]): string[] {
  const fehler: string[] = []
  /* Wie die Oberfläche (`terminZiel`): gesucht wird nach dem Titelnamen, sonst nach dem Namen des Termins. */
  const namen = new Map(titles.map((t) => [t.id, suchNameVon(t)]))
  for (const r of releases) {
    const name = namen.get(r.titleId) ?? r.name
    const ziel = pillenZiel({ platform: r.platform, name, url: r.platformUrl, buyUrl: r.buyUrl, sources: r.sources })
    if (!ziel) fehler.push(`Termin „${name ?? '?'}“ (${r.slug}, ${r.platform}): die Pille hätte kein Ziel (weder Adresse noch Suche noch Quelle)`)
  }
  for (const t of titles) {
    const name = suchNameVon(t)
    for (const s of t.streams ?? []) {
      if (!pillenZiel({ platform: s.platform, name, url: s.url })) fehler.push(`Titel ${t.id} „${name ?? '?'}“: der Weg ${s.platform} hätte kein Ziel (keine Adresse, kein Titel zum Suchen oder keine Suche des Anbieters)`)
    }
  }
  return fehler
}
