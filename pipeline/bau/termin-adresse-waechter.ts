import { type Release, type Title } from '../../shared/types.ts'
import { adresseDesWegs } from './13-1-termin-adressen.ts'
import { istKeineTitelseite } from './11-7-wege-aus-terminen.ts'
import { type RtlKatalog, katalogAdresse } from './13-1-weg-adresse-katalog.ts'

/**
 * **Kein automatischer Termin ohne Adresse, wenn der Titel beim selben Anbieter eine hat** (17.12.2026, Heidi bei RTL+: Daniel „kein klick
 * möglich“). Gefragt werden dieselben Regeln, die die Adresse vergeben (`adresseDesWegs`, `katalogAdresse`): Fänden sie eine, hätte der Termin
 * sie tragen müssen, und eine Stufe dazwischen hat sie nicht gesetzt oder wieder gelöscht. Mehrdeutige Wege (zwei Seiten) urteilen hier nicht.
 */
export function autoTerminOhneAdresseFehler(releases: Release[], titles: ReadonlyMap<number, Title>, katalog: RtlKatalog): string[] {
  const fehler: string[] = []
  for (const r of releases) {
    if (!r.automatisch || r.buyUrl || (r.platformUrl && !istKeineTitelseite(r.platformUrl))) continue
    const titel = titles.get(r.titleId)
    const leererWeg = titel?.streams?.find((s) => s.platform === r.platform && !s.url)
    const seite = adresseDesWegs(r, titel) ?? (leererWeg ? katalogAdresse(leererWeg, r.titleId, katalog) : undefined)
    if (seite) fehler.push(`"${r.slug}": automatischer Termin ohne Adresse, obwohl der Titel bei ${r.platform} die Seite ${seite} hat`)
  }
  return fehler
}
