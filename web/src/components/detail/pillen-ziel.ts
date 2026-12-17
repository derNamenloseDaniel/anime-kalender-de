import type { PlatformId, Release } from '@shared/types.ts'
import { pillenZiel, type PillenZiel } from '@shared/pillen-ziel.ts'

/**
 * Wohin die Pille eines Termins führt: Adresse, bei TV und Kino die Quelle; sonst kein Ziel, die Pille zeigt „Link folgt“
 * (Daniel, 17.12.2026: nie eine Suchadresse). `ersatz` ist bei TV das Programm bzw. die Quelle der Zeile.
 */
export function terminZiel(release: Release, ersatz?: string): PillenZiel | undefined {
  return pillenZiel({ platform: release.platform, url: release.platformUrl, buyUrl: release.buyUrl, sources: release.sources, ersatz })
}

/** Wohin die Pille eines Wegs (Stream, Ausgabe, Shop) führt; ohne Adresse kein Ziel. */
export function wegZiel(platform: PlatformId, url: string | undefined): PillenZiel | undefined {
  return pillenZiel({ platform, url })
}
