/* Nachgeladen (`data.ts`), damit der Start nicht wächst: setzt die dünnen Titellisten mit dem Kern zusammen (`shared/titel-rest.ts`). */
import { TITEL_REST_DATEI, fuelleAuf, type DuenneListe } from '@shared/titel-rest.ts'
import type { Title } from '@shared/types.ts'
import { ohneEcchi } from './ecchi.ts'

type Lade = <T>(datei: string, opt?: { pausen: number[] }) => Promise<T>

/**
 * Alle Titel wie in `titles.json`: aus `titles-rest.json` und dem Kern. Fehlt die Datei im Bau, scheitert ein Abruf oder passt der Kern nicht
 * zu ihr (verschiedene Bauten im Zwischenspeicher), kommt die ganze `titles.json` — nie eine halb gefüllte Liste.
 */
export async function ladeTitelliste(lade: Lade, kern: () => Promise<Title[]>, mitRest: boolean): Promise<Title[]> {
  if (mitRest) {
    try {
      const [liste, k] = await Promise.all([/* Ohne Pausen: Für sie gibt es `titles.json`, die offline aus dem Zwischenspeicher kommt (wie beim Wochen-Start). */
        lade<DuenneListe>(`${TITEL_REST_DATEI}.json`, { pausen: [0] }), kern()])
      const ganze = fuelleAuf(liste, k)
      if (ganze) return ganze
      console.warn(`${TITEL_REST_DATEI}.json passt nicht zum Kern, lade titles.json`)
    } catch (e) {
      console.warn((e as Error).message)
    }
  }
  return lade<Title[]>('titles.json')
}

/**
 * Die Zeilen der Kachel-Datei, dünne aufgefüllt; was der Index der Seite schon kennt, geht vor, Ecchi bleibt ausgeblendet. Passt der Kern nicht,
 * scheitert der Start der Datenbank, und sie lädt die vollen Titel (`datenbank-laden.ts`).
 */
export async function kachelTitel(liste: DuenneListe | Title[], kern: () => Promise<Title[]>, bekannt: Map<number, Title>): Promise<Title[]> {
  const ganze = fuelleAuf(liste, Array.isArray(liste) ? [] : await kern())
  if (!ganze) throw new Error('datenbank-kacheln.json passt nicht zum Kern')
  return ohneEcchi(ganze.map((t) => {
    const voll = bekannt.get(t.id)
    return voll ? { ...t, ...voll } : t
  }))
}
