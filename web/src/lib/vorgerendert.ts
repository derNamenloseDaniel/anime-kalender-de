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

/** Name und Beschreibung der vorgerenderten Titelseite; `undefined` außerhalb von `/t/<id>/` oder ohne Namen im Rohbau. */
export function liesVorgerendert(seite: Seite | undefined, pfad: string): Vorgerendert | undefined {
  const treffer = /\/t\/(\d+)\/?$/.exec(pfad)
  const name = seite?.querySelector('#root h1')?.textContent?.trim()
  if (!treffer || !name) return undefined
  const beschreibung = seite?.querySelector('meta[name="description"]')?.getAttribute('content')?.trim()
  return { id: Number(treffer[1]), name, ...(beschreibung ? { beschreibung } : {}) }
}

/** Beim Laden des Moduls gelesen (der Rohbau steht noch); in Node-Tests ohne Dokument leer. */
export const VORGERENDERT: Vorgerendert | undefined = liesVorgerendert(typeof document === 'undefined' ? undefined : document, typeof location === 'undefined' ? '' : location.pathname)

/** Das Vorgerenderte, wenn die Adresse genau diesen Titel öffnet (nach einem Wechsel im Panel gilt es nicht mehr). */
export function vorgerendertFuer(titel: number | undefined, vor: Vorgerendert | undefined = VORGERENDERT): Vorgerendert | undefined {
  return vor !== undefined && vor.id === titel ? vor : undefined
}
