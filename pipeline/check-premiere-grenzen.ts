/**
 * Zusicherung: `premiereBelegtTv`, `premiereLabel` und `premiereHinweis` (shared/premiere.ts) liefern je Eingabe festen Wortlaut bzw. Wahrheitswert.
 * Anlass: Mutationsprobe N-616 (19.12.2026): vier von zwölf Mutanten in `premiereBelegtTv` überlebten, weil der Namenstest (check-premiere)
 * die Funktion nicht aufruft; sie wurde nur in check-shared-sichtbarkeit geprüft. Soll-Werte als Literale. Läuft in `check:logic`.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { premiereBelegtTv, premiereHinweis, premiereLabel } from '../shared/premiere.ts'
import type { PlatformId, Release } from '../shared/types.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  try {
    deepStrictEqual(ist, soll)
    console.log(`  ✓ ${name}`)
  } catch {
    verletzt++
    console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
  }
}

const release = (platform: string | undefined, weg?: string): Release => ({ platform, premiere: weg ? { weg, quelle: 'https://beispiel.invalid/a' } : undefined }) as unknown as Release

console.log('\npremiereBelegtTv: nur Fernsehen UND Handbeleg „tv“')
gleich('tv mit tv-Beleg', premiereBelegtTv(release('tv', 'tv')), true)
gleich('tv mit Stream-Beleg', premiereBelegtTv(release('tv', 'stream')), false)
gleich('tv ohne Beleg', premiereBelegtTv(release('tv')), false)
gleich('Stream-Anbieter mit tv-Beleg', premiereBelegtTv(release('netflix', 'tv')), false)
gleich('Stream-Anbieter mit Stream-Beleg', premiereBelegtTv(release('netflix', 'stream')), false)
gleich('Stream-Anbieter ohne Beleg', premiereBelegtTv(release('netflix')), false)
gleich('ohne Plattform mit tv-Beleg', premiereBelegtTv(release(undefined, 'tv')), false)
gleich('ohne Release', premiereBelegtTv(undefined), false)

console.log('\npremiereLabel: Sternchen nur mit „vorher“')
gleich('ohne vorher', premiereLabel(), 'Premiere')
gleich('vorher disc', premiereLabel('disc'), 'Premiere*')
gleich('vorher kino', premiereLabel('kino'), 'Premiere*')

console.log('\npremiereHinweis: erster Satz je Weg, zweiter nur mit „vorher“')
const hinweis = (p: string, v?: 'disc' | 'kino'): string => premiereHinweis(p as PlatformId, v)
gleich('tv ohne vorher', hinweis('tv'), 'Erstmals im TV auf Deutsch.')
gleich('Stream ohne vorher', hinweis('netflix'), 'Erstmals im Streaming auf Deutsch.')
gleich('tv, vorher disc', hinweis('tv', 'disc'), 'Erstmals im TV auf Deutsch. Vorher nur auf Disc.')
gleich('tv, vorher kino', hinweis('tv', 'kino'), 'Erstmals im TV auf Deutsch. Vorher nur im Kino.')
gleich('Stream, vorher disc', hinweis('crunchyroll', 'disc'), 'Erstmals im Streaming auf Deutsch. Vorher nur auf Disc.')
gleich('Stream, vorher kino', hinweis('netflix', 'kino'), 'Erstmals im Streaming auf Deutsch. Vorher nur im Kino.')

if (verletzt) {
  console.error(`\ncheck-premiere-grenzen: ${verletzt} Fehler`)
  process.exit(1)
}
console.log('\ncheck-premiere-grenzen: ok')
