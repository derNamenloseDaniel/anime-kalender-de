/* Nachgeladen (`data.ts`), damit der Start nicht wächst: setzt die dünnen Titellisten mit dem Kern (`shared/titel-rest.ts`) und die dünnen Termine mit ihren Releases (`shared/termin-duenn.ts`) zusammen. */
import { TITEL_REST_DATEI, fuelleAuf, type DuenneListe } from '@shared/titel-rest.ts'
import { TERMIN_DUENN_DATEI, fuelleTermine, type DuenneTermine } from '@shared/termin-duenn.ts'
import type { Release, ReleaseEvent, Title } from '@shared/types.ts'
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
 * Alle Termine wie in `events.json`: aus `events-duenn.json` und den Releases, wie sie aus der Datei kommen (vor `fuerBesucher`: auch ein Termin mit Untertiteln
 * allein braucht sein Release). Scheitert der Abruf oder passen die Releases nicht dazu, kommt die ganze `events.json`. Scheitern die Releases, scheitert der
 * Datensatz ohnehin: kein weiterer Abruf.
 */
export async function ladeTermine(lade: Lade, releases: Promise<Release[]>): Promise<ReleaseEvent[]> {
  const liste = await lade<DuenneTermine>(`${TERMIN_DUENN_DATEI}.json`, { pausen: [0] }).catch((e: Error) => void console.warn(e.message))
  if (liste) {
    const termine = fuelleTermine(liste, await releases)
    if (termine) return termine
    console.warn(`${TERMIN_DUENN_DATEI}.json passt nicht zu releases.json, lade events.json`)
  }
  return lade<ReleaseEvent[]>('events.json')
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
