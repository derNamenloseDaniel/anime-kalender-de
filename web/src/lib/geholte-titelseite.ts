import { useState } from 'react'
import { vorgerendertAus, vorgerendertFuer, type Vorgerendert } from './vorgerendert.ts'

/**
 * Die Titelseite, die das Skript im Kopf zu einem Titel in der Raute holt (`tools/vite-vorladen-titel.ts`): `da` lehnt ab, wenn es keine gibt;
 * `seite` steht, sobald sie gelesen ist. Fehlt sie ganz, trägt die Seite ihren Titel selbst (`/t/<ak>/`) oder es ist keiner offen.
 */
interface TitelSeite {
  da: Promise<Document>
  seite?: Document
}

export const geholteSeite = (): TitelSeite | undefined => (window as { __akTitelSeite?: TitelSeite }).__akTitelSeite

/** So lange wartet der Start nach dem Bündel noch auf die Titelseite; sie ist klein und unterwegs, seit der Kopf gelesen ist. */
export const TITEL_SEITE_FRIST_MS = 3000

/** Das Dokument mit den Startdaten: die geholte Titelseite, sonst die offene. Lehnt ab, wenn es keine gibt oder die Frist vorbei ist. */
export function seiteMitStartdaten(): Promise<Document> {
  const geholt = geholteSeite()
  if (!geholt) return Promise.resolve(document)
  let uhr: number | undefined
  const frist = new Promise<never>((_, zu) => (uhr = window.setTimeout(() => zu(new Error('Titelseite kommt nicht')), TITEL_SEITE_FRIST_MS)))
  return Promise.race([geholt.da, frist]).finally(() => window.clearTimeout(uhr))
}

/**
 * Name und Kurztext des Titels für das Gerüst, solange die Daten laden: aus der offenen Titelseite, sonst aus der geholten. Es gilt, was beim ersten Zeichnen
 * da ist: Käme der Text später dazu, schöbe er das Gerüst nach unten (CLS 0,12).
 */
export function useVorgerendert(titel: number | undefined): Vorgerendert | undefined {
  const [geholt] = useState(() => (titel === undefined ? undefined : vorgerendertAus(geholteSeite()?.seite, titel)))
  return vorgerendertFuer(titel, geholt) // ohne geholte Seite gilt die offene (Vorgabe)
}
