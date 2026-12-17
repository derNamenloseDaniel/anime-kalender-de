import type { PlatformId, Release, Title } from '@shared/types.ts'
import { pillenZiel, suchNameVon, type PillenZiel } from '@shared/pillen-ziel.ts'

/**
 * Wohin die Pille eines Termins führt: Adresse, sonst die Suche des Anbieters (Prime seit 11.10.2026, alle Anbieter seit 17.12.2026:
 * Heidi auf RTL+, „kein Klick möglich“), bei TV und Kino die Quelle. `ersatz` ist bei TV das Programm bzw. die Quelle der Zeile.
 * Die Pille kennzeichnet eine Suche selbst (`Pille`, Lupe und Hinweis).
 */
export function terminZiel(release: Release, titel: string | undefined, ersatz?: string): PillenZiel | undefined {
  return pillenZiel({ platform: release.platform, name: titel ?? release.name, url: release.platformUrl, buyUrl: release.buyUrl, sources: release.sources, ersatz })
}

/** Wohin die Pille eines Wegs (Stream, Ausgabe, Shop) führt; ohne Adresse zur Suche nach dem Titel beim Anbieter. */
export function wegZiel(platform: PlatformId, url: string | undefined, title: Title | undefined): PillenZiel | undefined {
  return pillenZiel({ platform, name: suchNameVon(title), url })
}
