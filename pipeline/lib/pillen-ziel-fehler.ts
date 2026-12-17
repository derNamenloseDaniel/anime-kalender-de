import { istDiscSuchausnahme, istSuchadresse, pillenZiel } from '../../shared/pillen-ziel.ts'
import type { Release, Title } from '../../shared/types.ts'

/**
 * **Wächter: nirgends eine Suchadresse** (Daniel, 17.12.2026 20:10: „keine suchadresse fallback … dürfen wir auch nirgends benutzen“).
 * Rot (Bau-Abbruch in `13-5-kerndateien.ts`), sobald ein gebauter Termin, ein Weg (`streams[]`, `watchLinks[]`) oder das Ziel einer
 * Pille (`shared/pillen-ziel.ts`) auf eine Suche zeigt. Ausnahme bis zu Daniels Entscheidung: Disc-Kauflinks über die Amazon-Suche
 * (`istDiscSuchausnahme`), gezählt in `discSuchausnahmen`.
 */
export function suchadressenFehler(releases: Release[], titles: Title[]): string[] {
  const fehler: string[] = []
  const pruefe = (wo: string, platform: Release['platform'], url: string | undefined) => {
    if (istSuchadresse(url) && !istDiscSuchausnahme(platform, url)) fehler.push(`${wo}: Suchadresse ${url}`)
  }
  for (const r of releases) {
    const wo = `Termin ${r.slug} (${r.platform})`
    pruefe(wo, r.platform, r.platformUrl)
    pruefe(wo, r.platform, r.buyUrl)
    pruefe(`${wo}, Pille`, r.platform, terminPille(r)?.url)
  }
  for (const t of titles) {
    for (const s of t.streams ?? []) pruefe(`Titel ${t.id}, Weg ${s.platform}`, s.platform, s.url)
    for (const w of t.watchLinks ?? []) pruefe(`Titel ${t.id}, ${w.name}`, w.kind === 'buy' ? 'disc' : 'unbekannt', w.url)
  }
  return fehler
}

/** Wie die Termin-Pille der Oberfläche (`terminZiel`, ohne TV-Programm). */
function terminPille(r: Release) {
  return pillenZiel({ platform: r.platform, url: r.platformUrl, buyUrl: r.buyUrl, sources: r.sources })
}

/**
 * **Termine ohne Titelseite** — die Liste im Bau-Bericht: Titel und Anbieter je Termin, dessen Pille „Link folgt“ zeigt. Das ist kein
 * Fehler (die Seite gibt es oft noch nicht), aber jeder steht namentlich da, bis die gezielte Suche (`fetch-rtlplus-gezielt.ts`) oder
 * eine Hand ihn findet.
 */
export function termineOhneTitelseite(releases: Release[], titles: ReadonlyMap<number, Title>): string[] {
  const zeilen: string[] = []
  for (const r of releases) {
    if (terminPille(r)) continue
    const t = titles.get(r.titleId)
    zeilen.push(`ohne Titelseite: ${t?.titleDe || t?.titleEn || t?.titleRomaji || r.name || r.slug} (${r.titleId}) bei ${r.platform}, Termin ${r.slug}`)
  }
  return zeilen
}

/** Wie viele Disc-Kauflinks noch über die Amazon-Suche laufen (die gezählte Ausnahme). */
export function discSuchausnahmen(releases: Release[], titles: Title[]): number {
  let n = 0
  for (const r of releases) for (const u of [r.platformUrl, r.buyUrl]) if (istSuchadresse(u) && istDiscSuchausnahme(r.platform, u)) n++
  for (const t of titles) for (const w of t.watchLinks ?? []) if (w.kind === 'buy' && istSuchadresse(w.url) && istDiscSuchausnahme('disc', w.url)) n++
  return n
}
