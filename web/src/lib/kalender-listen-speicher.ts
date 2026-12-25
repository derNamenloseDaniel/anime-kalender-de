import { markenSchreibweise } from '@shared/marken.ts'
import { EMPTY_FILTERS, LIST_KEYS, emptyLists, type FilterLists, type FilterState, type ListKey, type ModusFeld } from './filters.ts'

/**
 * **Die Listenfilter des Kalenders (Anbieter, Genre, Jahr, Stichwort …, Wertung, Verknüpfung) bleiben nach dem Neuladen stehen** — wie
 * `tvAus` nur im Browser (`localStorage`), nie in der Adresse und nie an einen Dienst gesendet. Der Schlüssel folgt dem der Schnellfilter
 * (`vorlieben.kalender`, siehe `vorlieben.ts`); gelesen wird einmal beim Start, ohne zusätzliche Anfrage. Das Disc-Auge gehört den
 * Schnellfiltern und liegt hier nicht. Ein Wert mit anderer Version, kaputtes JSON oder ein unbekannter Filter ergibt die
 * Standardansicht bzw. wird ignoriert; ein einzelner schlechter Eintrag verwirft nur sich selbst.
 */
export const LISTEN_SCHLUESSEL = 'vorlieben.kalender.listen'
const VERSION = 1

const ZAHLENLISTEN: ListKey[] = ['years', 'fsk']
const STUFEN = ['low', 'normal', 'high', 'very-high']
const MODUS_FELDER: ModusFeld[] = ['platforms', 'providers', 'releaseTypes', 'years', 'genres', 'keywords']

const istObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

function listeLesen(roh: unknown, schluessel: ListKey): string[] | number[] {
  if (!Array.isArray(roh)) return []
  /* Gespeicherte Anbieter aus der Zeit vor „RTL+“ träfen sonst keinen Weg mehr. */
  if (schluessel === 'providers') return [...new Set(roh.filter((x): x is string => typeof x === 'string' && x !== '').map(markenSchreibweise))]
  return (ZAHLENLISTEN.includes(schluessel)
    ? roh.filter((x) => typeof x === 'number' && Number.isFinite(x))
    : roh.filter((x) => typeof x === 'string' && x !== '')) as string[] | number[]
}

function listenLesen(roh: unknown): FilterLists {
  const quelle = istObjekt(roh) ? roh : {}
  const liste = emptyLists() as unknown as Record<ListKey, unknown>
  for (const k of LIST_KEYS) liste[k] = listeLesen(quelle[k], k)
  return liste as unknown as FilterLists
}

function modusLesen(roh: unknown): FilterState['modus'] {
  const modus: FilterState['modus'] = {}
  if (!istObjekt(roh)) return modus
  for (const k of MODUS_FELDER) if (roh[k] === 'und' || roh[k] === 'oder') modus[k] = roh[k]
  return modus
}

/** Aus dem gespeicherten Text die Listenfilter, sonst die Standardwerte; wirft nie. */
export function listenfilterLesen(): FilterState {
  try {
    const text = localStorage.getItem(LISTEN_SCHLUESSEL)
    if (!text) return EMPTY_FILTERS
    const roh: unknown = JSON.parse(text)
    if (!istObjekt(roh) || roh.v !== VERSION) return EMPTY_FILTERS
    const ausgeschlossen = listenLesen(roh.ausgeschlossen)
    return {
      ...EMPTY_FILTERS,
      ...listenLesen(roh.eingeschlossen),
      excluded: { ...ausgeschlossen, releaseTypes: ausgeschlossen.releaseTypes.filter((a) => a !== 'disc') },
      minConfidence: STUFEN.includes(roh.minConfidence as string) ? (roh.minConfidence as FilterState['minConfidence']) : 'low',
      minScore: typeof roh.minScore === 'number' && roh.minScore >= 0 && roh.minScore <= 100 ? roh.minScore : 0,
      ohneWertungAus: roh.ohneWertungAus === true,
      modus: modusLesen(roh.modus),
    }
  } catch {
    /* Gesperrter Speicher oder kaputter Wert: dann gilt die Standardansicht. */
    return EMPTY_FILTERS
  }
}

/** Legt die Listenfilter von `f` ab (ohne Disc-Auge und Suche); gesperrter Speicher: die Wahl gilt für diesen Besuch. */
export function listenfilterSchreiben(f: FilterState): void {
  const eingeschlossen = Object.fromEntries(LIST_KEYS.map((k) => [k, f[k]]))
  const ausgeschlossen = { ...f.excluded, releaseTypes: f.excluded.releaseTypes.filter((a) => a !== 'disc') }
  try {
    localStorage.setItem(
      LISTEN_SCHLUESSEL,
      JSON.stringify({ v: VERSION, eingeschlossen, ausgeschlossen, minConfidence: f.minConfidence, minScore: f.minScore, ohneWertungAus: f.ohneWertungAus, modus: f.modus }),
    )
  } catch {
    /* Gesperrter Speicher: nichts zu tun. */
  }
}
