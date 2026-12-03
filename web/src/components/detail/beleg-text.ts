import type { StreamLink } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'

/** Was die Daten am Weg über den Beleg hergeben (`StreamLink.herkunft`, `dubQuelle`/`dubStand`, `dubBeleg`); mehr kommt nicht ins Panel. */
export interface BelegAngabe {
  herkunft?: StreamLink['herkunft']
  /** Datum des JustWatch-Befunds, nur wo der Ton allein von JustWatch stammt. */
  stand?: string
  /** Belege des Baus, stärkster zuerst (`StreamLink.dubBeleg`); der Hinweis nennt den ersten. */
  beleg?: readonly string[]
}

export type BelegArt = 'justwatch' | 'hand' | 'katalog' | 'meldung' | 'tonspur' | 'handbeleg' | 'allgemein'

/** Der erste Beleg des Baus als Art und Datum (`hand@2026-11-12` → hand, 2026-11-12); unbekannte Arten zählen nicht. */
function ersterBeleg(beleg: readonly string[] | undefined): { art: BelegArt; datum: string } | undefined {
  const [art, datum = ''] = (beleg?.[0] ?? '').split('@')
  return art === 'hand' || art === 'katalog' || art === 'meldung' || art === 'tonspur' ? { art, datum } : undefined
}

/** Welcher Beleg-Hinweis gilt; steht als `data-beleg` am Abzeichen, damit Wächter die Verdrahtung sehen. */
export function belegArt(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined): BelegArt {
  if (art === 'jwDeutsch') return 'justwatch'
  const erster = ersterBeleg(beleg?.beleg)
  if (erster) return erster.art
  return beleg?.herkunft === 'handbeleg' ? 'handbeleg' : 'allgemein'
}

const SCHLUESSEL: Record<BelegArt, Parameters<Translate>[0]> = {
  justwatch: 'detail.belegJustwatch',
  hand: 'detail.belegHand',
  katalog: 'detail.belegKatalog',
  meldung: 'detail.belegMeldung',
  tonspur: 'detail.belegTonspur',
  handbeleg: 'detail.belegHandbeleg',
  allgemein: 'detail.belegDeutsch',
}

/** „2026-11-12“ → „12.11.2026“; alles andere bleibt leer (nichts erfinden). */
function datumDeutsch(iso: string | undefined): string {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso ?? '')
  return m ? `${m[3]}.${m[2]}.${m[1]}` : ''
}

/** Der Hinweis am Abzeichen „✓ Deutsch“: was belegt ist und, soweit der Datensatz es am Weg trägt, wodurch und seit wann. */
export function belegText(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined, t: Translate): string {
  const welche = belegArt(art, beleg)
  const datum = datumDeutsch(welche === 'justwatch' ? beleg?.stand : ersterBeleg(beleg?.beleg)?.datum)
  /* Ohne Datum fällt „Stand …“ weg: die Kurzfassung desselben Belegs statt eines Satzes mit Loch. */
  if (!datum && (welche === 'hand' || welche === 'katalog')) return t(welche === 'hand' ? 'detail.belegHandOhne' : 'detail.belegKatalogOhne')
  return t(SCHLUESSEL[welche], { datum })
}
