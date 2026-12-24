/**
 * Der Hauptbestand, den die vorige Historie-Zeile gemessen hat, damit jeder Weg einzeln verglichen werden kann.
 *
 * Reihenfolge: die Prüfsumme der Titeldatei (`stand`), der Commit der Messung (`basis`), `HEAD`. Genommen wird nur ein Stand, dessen
 * Zahlen zur Zeile passen: `basis` ist meist einen Bau älter und meldete Verluste ein zweites Mal (23.12.2026 15:29, Lodoss und
 * Steins;Gate), `HEAD` trägt nach einem Bau-Commit die Änderung schon und verschwiege sie. Passt keiner, sagt `passt: false` das.
 */
import type { Title } from '../../shared/types.ts'
import { messen, type Kennzahlen } from './bestand-delta.ts'
import { bestandAusObjekt, type MitStreams } from './bestand-link-abgang.ts'
import { objektDa, TITEL_DATEI } from './historie-basis.ts'

export interface Vergleichsstand {
  /** Der passende Stand; passt keiner, der erste lesbare (nur zum Benennen), sonst leer. */
  bestand: MitStreams[]
  passt: boolean
}

const FELDER = ['titel', 'verweise', 'mitUrteil', 'ohneUrteil', 'titelMitSynchro'] as const
const jeAnbieterText = (k: Pick<Kennzahlen, 'jeAnbieter'>) => JSON.stringify(Object.entries(k.jeAnbieter ?? {}).sort(([a], [b]) => a.localeCompare(b)))

/** Ergibt der Bestand die Zahlen, die die Zeile trägt? */
export function passtZurZeile(bestand: readonly MitStreams[], zeile: Kennzahlen): boolean {
  const k = messen({ titel: bestand as Title[], releases: [], termine: [], entfernt: {}, kanal: new Set() })
  return FELDER.every((f) => k[f] === zeile[f]) && jeAnbieterText(k) === jeAnbieterText(zeile)
}

export function vergleichsstand(wurzel: string, vorher: Kennzahlen & { stand?: unknown; basis?: unknown }): Vergleichsstand {
  let ersatz: MitStreams[] = []
  for (const [verweis, pfad] of [[vorher.stand, ''], [vorher.basis, `:${TITEL_DATEI}`], ['HEAD', `:${TITEL_DATEI}`]] as const) {
    if (verweis !== 'HEAD' && !objektDa(wurzel, verweis, !pfad)) continue
    const bestand = bestandAusObjekt(wurzel, `${String(verweis)}${pfad}`)
    if (bestand.length && passtZurZeile(bestand, vorher)) return { bestand, passt: true }
    if (!ersatz.length) ersatz = bestand
  }
  return { bestand: ersatz, passt: false }
}
