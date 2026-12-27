/**
 * Was die vorgerenderte Titelseite (`/t/<id>/`, `pipeline/build-share-pages.ts`) im HTML schon trägt: der Name (`h1` im Rohbau) und die Kurzbeschreibung
 * (`meta description`). Das Gerüst zeigt beides, solange die Daten laden — ein geteilter Link zeigt so vom ersten Bild an, was er öffnet, statt eines
 * Wochen-Skeletts ohne Text (N-638, LCP der Titelseite). Gelesen wird einmal beim Laden des Bündels, vor dem ersten Rendern: React ersetzt den Rohbau.
 */
export interface Vorgerendert {
  id: number
  name: string
  beschreibung?: string
}

type Seite = Pick<Document, 'querySelector'>

/** Name und Beschreibung aus dem HTML der Titelseite von `id`; `undefined` ohne Namen im Rohbau. */
export function vorgerendertAus(seite: Seite | undefined, id: number): Vorgerendert | undefined {
  const name = seite?.querySelector('#root h1')?.textContent?.trim()
  if (!name) return undefined
  const beschreibung = seite?.querySelector('meta[name="description"]')?.getAttribute('content')?.trim()
  return { id, name, ...(beschreibung ? { beschreibung } : {}) }
}

/** Wie `vorgerendertAus` für die offene Seite; `undefined` außerhalb von `/t/<id>/`. */
export function liesVorgerendert(seite: Seite | undefined, pfad: string): Vorgerendert | undefined {
  const treffer = /\/t\/(\d+)\/?$/.exec(pfad)
  return treffer ? vorgerendertAus(seite, Number(treffer[1])) : undefined
}

/** Beim Laden des Moduls gelesen (der Rohbau steht noch); in Node-Tests ohne Dokument leer. */
export const VORGERENDERT: Vorgerendert | undefined = liesVorgerendert(typeof document === 'undefined' ? undefined : document, typeof location === 'undefined' ? '' : location.pathname)

/** Das Vorgerenderte, wenn die Adresse genau diesen Titel öffnet (nach einem Wechsel im Panel gilt es nicht mehr). */
export function vorgerendertFuer(titel: number | undefined, vor: Vorgerendert | undefined = VORGERENDERT): Vorgerendert | undefined {
  return vor !== undefined && vor.id === titel ? vor : undefined
}
