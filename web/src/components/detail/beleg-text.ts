import type { StreamLink } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'

/** Was die Daten am Weg über den Beleg hergeben (`StreamLink.herkunft`, `dubQuelle`/`dubStand`, `dubBeleg`); mehr kommt nicht ins Panel. */
export interface BelegAngabe {
  herkunft?: StreamLink['herkunft']
  /** Datum des JustWatch-Befunds, nur wo der Ton allein von JustWatch stammt. */
  stand?: string
  /** Der stärkste Beleg des Baus (`StreamLink.dubBeleg`). */
  beleg?: string
}

export type BelegArt = 'justwatch' | 'hand' | 'katalog' | 'adn' | 'meldung' | 'tonspur' | 'artikel' | 'netflix-eigen' | 'anderswo' | 'handbeleg' | 'allgemein'

/** Der Beleg des Baus als Art und Datum (`hand@2026-11-12` → hand, 2026-11-12); unbekannte Arten zählen nicht. */
function zerlegeBeleg(beleg: string | undefined): { art: BelegArt; datum: string } | undefined {
  const [art, datum = ''] = (beleg ?? '').split('@')
  return art === 'hand' || art === 'katalog' || art === 'adn' || art === 'meldung' || art === 'tonspur' || art === 'artikel' || art === 'netflix-eigen' || art === 'anderswo' ? { art, datum } : undefined
}

/** Welcher Beleg-Hinweis gilt; steht als `data-beleg` am Abzeichen, damit Wächter die Verdrahtung sehen. */
export function belegArt(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined): BelegArt {
  if (art === 'jwDeutsch') return 'justwatch'
  const erster = zerlegeBeleg(beleg?.beleg)
  if (erster) return erster.art
  return beleg?.herkunft === 'handbeleg' ? 'handbeleg' : 'allgemein'
}

const SCHLUESSEL: Record<BelegArt, Parameters<Translate>[0]> = {
  justwatch: 'detail.belegJustwatch',
  hand: 'detail.belegHand',
  katalog: 'detail.belegKatalog',
  adn: 'detail.belegAdn',
  meldung: 'detail.belegMeldung',
  tonspur: 'detail.belegTonspur',
  artikel: 'detail.belegArtikel',
  'netflix-eigen': 'detail.belegNetflixEigen',
  anderswo: 'detail.belegAnderswo',
  handbeleg: 'detail.belegHandbeleg',
  allgemein: 'detail.belegDeutsch',
}

/** „2026-11-12“ → „12.11.2026“; alles andere bleibt leer (nichts erfinden). */
function datumDeutsch(iso: string | undefined): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso ?? '')
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

/** Der Hinweis am Abzeichen „✓ Deutsch“: was belegt ist und, soweit der Datensatz es am Weg trägt, wodurch und seit wann; bei Wegen ohne Beleg, dass diese Seite nicht geprüft ist. */
export function belegText(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined, t: Translate): string {
  const welche = belegArt(art, beleg)
  const datum = datumDeutsch(welche === 'justwatch' ? beleg?.stand : zerlegeBeleg(beleg?.beleg)?.datum)
  /* Ohne Datum fällt „Stand …“ weg: die Kurzfassung desselben Belegs statt eines Satzes mit Loch. */
  if (!datum && (welche === 'hand' || welche === 'katalog')) return t(welche === 'hand' ? 'detail.belegHandOhne' : 'detail.belegKatalogOhne')
  return t(SCHLUESSEL[welche], { datum })
}
