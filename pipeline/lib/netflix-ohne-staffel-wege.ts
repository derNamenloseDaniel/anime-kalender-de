/**
 * Der Riegel `netflix-ohne-staffel.ts` an den vier Lesern der Meldungen: Einleser (`fetch-pruefungen.ts`), Rohfolgen
 * (`fetch-rohfolgen.ts`), Folgenzuordnung und Urteile. Jeder Weg zählt je Adresse, was er zurückhält (`berichtZeilen`);
 * zurückgehalten heißt nicht abgehakt.
 */
import { resolve } from 'node:path'
import { readJson, ROOT, warn, log } from './util.ts'
import { folgentitelAusNotiz } from './folgentitel-anker.ts'
import { baueRiegel, type Riegel, type RiegelTitel, type RiegelZeile, type Urteil } from './netflix-ohne-staffel.ts'
import { INDEX_DATEI, type StaffelIndex } from './netflix-folgen-staffel.ts'
import type { Reiheneintrag } from './staffel-nummern.ts'

export function ladeRiegel(wurzel = ROOT): Riegel {
  const lese = <T>(pfad: string, leer: T) => readJson<T>(resolve(wurzel, pfad), leer)
  const roh = lese<RiegelTitel[] | { titles: RiegelTitel[] }>('public/data/titles.json', [])
  return baueRiegel({
    titles: Array.isArray(roh) ? roh : roh.titles,
    anbieter: lese('data/anbieter-staffeln.json', {}),
    reihen: lese<Record<string, Reiheneintrag[]>>('public/data/franchises.json', {}),
    index: lese<StaffelIndex>(INDEX_DATEI, {}),
  })
}

export interface AdressZahl {
  url: string
  name: string
  zurueck: number
  folgentitel: number
  kennung: number
}

export interface Ergebnis<T> {
  /** Unberührte und sicher zugeordnete Zeilen, in der Reihenfolge des Eingangs. */
  zeilen: T[]
  zurueck: T[]
  /** Die Originale der sicher zugeordneten Zeilen. */
  zugeordnet: T[]
  jeAdresse: AdressZahl[]
}

function sortiere<T extends { url: string; serientitel?: string | null }>(
  eingang: readonly T[],
  riegel: Riegel,
  lies: (z: T) => RiegelZeile,
  setze: (z: T, u: Exclude<Urteil, { art: 'frei' | 'zurueck' }>) => T | null,
): Ergebnis<T> {
  const aus: Ergebnis<T> = { zeilen: [], zurueck: [], zugeordnet: [], jeAdresse: [] }
  const jeAdresse = new Map<string, AdressZahl>()
  for (const z of eingang) {
    const u = riegel.beurteile(lies(z))
    if (u.art === 'frei') {
      aus.zeilen.push(z)
      continue
    }
    const zahl = jeAdresse.get(z.url) ?? { url: z.url, name: z.serientitel ?? riegel.nameDer(z.url) ?? z.url, zurueck: 0, folgentitel: 0, kennung: 0 }
    jeAdresse.set(z.url, zahl)
    const neu = u.art === 'zurueck' ? null : setze(z, u)
    if (!neu) {
      zahl.zurueck++
      aus.zurueck.push(z)
      continue
    }
    zahl[u.art === 'folgentitel' ? 'folgentitel' : 'kennung']++
    aus.zeilen.push(neu)
    aus.zugeordnet.push(z)
  }
  aus.jeAdresse = [...jeAdresse.values()]
  return aus
}

/** Eine Zeile je Adresse: Titel, Anzahl zurückgehalten und wie der Rest zugeordnet wurde. */
export function berichtZeilen(jeAdresse: readonly AdressZahl[]): string[] {
  return jeAdresse.map(
    (a) => `Netflix ohne Staffel: ${a.name} (${a.url}): ${a.zurueck} zurückgehalten, ${a.folgentitel} über den Folgentitel, ${a.kennung} mit Staffel aus der Folgenkennung`,
  )
}

/** Zurückgehaltenes warnt, sicher Zugeordnetes steht nur im Protokoll. */
export function meldeRiegel(weg: string, jeAdresse: readonly AdressZahl[]): void {
  for (const [i, zeile] of berichtZeilen(jeAdresse).entries()) (jeAdresse[i]!.zurueck ? warn : log)(`${weg}: ${zeile}`)
}

interface PruefZeile {
  plattform: string
  url: string
  befund: string
  staffel: number | null
  staffeln: string | null
  folge_nr: number | null
  notiz: string | null
  titel_id?: number | null
  folge?: string | null
  folgen?: number | null
  serientitel?: string | null
  /** Über den Folgentitel an einen Titel gebunden: bildet je Titel eine eigene Gruppe (`gruppenSchluessel`). */
  ankerTitel?: boolean
}

/** Offene Meldungen. Ein „nicht verfügbar" gilt der Seite und bleibt unberührt. */
export function riegelAufPruefungen<T extends PruefZeile>(zeilen: readonly T[], riegel: Riegel): Ergebnis<T> {
  return sortiere(
    zeilen,
    riegel,
    (p) => ({
      plattform: p.plattform,
      url: p.url,
      staffel: p.staffel,
      folgeNr: p.befund === 'weg' ? null : p.folge_nr,
      gti: p.folge,
      folgentitel: folgentitelAusNotiz(p.notiz),
      titelId: p.titel_id,
      staffeln: p.staffeln,
    }),
    (p, u) =>
      u.art === 'folgentitel'
        ? { ...p, titel_id: u.id, folge_nr: u.nr, staffel: null, staffeln: null, ankerTitel: true }
        : p.staffeln
          ? { ...p, titel_id: null, staffel: u.staffel, folgen: u.folgen ?? p.folgen }
          : /* Ohne Staffelliste zählte der Einleser wieder über die Nummer. */ null,
  )
}

interface RohZeile {
  plattform?: string | null
  url: string
  staffel_nr?: number | null
  nummer: number | null
  gti: string | null
  titel: string | null
  titel_id: number | null
  serientitel?: string | null
}

const rohZeile = (f: RohZeile): RiegelZeile => ({
  plattform: f.plattform ?? 'primevideo',
  url: f.url,
  staffel: f.staffel_nr,
  folgeNr: f.nummer,
  gti: f.gti,
  folgentitel: f.titel,
  titelId: f.titel_id,
})

/**
 * Rohfolgen (Zuordner und Folgenzuordnung). Nur der Folgentitel nennt unseren Titel; eine Staffelnummer allein tut das hier
 * nicht (die Gruppe einer Adresse würde Staffeln mischen), solche Zeilen bleiben offen. Ihre Folge steht schon aus der
 * früheren Meldung im Bestand.
 */
export function riegelAufRohfolgen<T extends RohZeile>(zeilen: readonly T[], riegel: Riegel): Ergebnis<T> {
  return sortiere(zeilen, riegel, rohZeile, (f, u) => (u.art === 'folgentitel' ? { ...f, titel_id: u.id, nummer: u.nr, ankerTitel: true } : null))
}

/** Gruppen je Adresse nach dem Titel trennen, den der Folgentitel genannt hat. */
export function teileNachAnker<T extends RohZeile>(gruppen: Map<string, T[]>): Map<string, T[]> {
  const aus = new Map<string, T[]>()
  for (const [schluessel, liste] of gruppen) {
    for (const f of liste) {
      const k = (f as T & { ankerTitel?: boolean }).ankerTitel ? `${schluessel}#t${f.titel_id}` : schluessel
      aus.set(k, [...(aus.get(k) ?? []), f])
    }
  }
  return aus
}

interface UrteilZeile {
  plattform: string
  url: string
  befund: string | null
  staffel: number | null
  staffeln: string | null
  folge_nr: number | null
  notiz: string | null
  titel_id: number | null
  serientitel?: string | null
}

/** Alle Meldungen für die Urteile: sie tragen keine Folgenkennung, also nur der Folgentitel. */
export function riegelAufUrteilsMeldungen<T extends UrteilZeile>(zeilen: readonly T[], riegel: Riegel): Ergebnis<T> {
  return sortiere(
    zeilen,
    riegel,
    (p) => ({
      plattform: p.plattform,
      url: p.url,
      staffel: p.staffel,
      folgeNr: p.befund === 'weg' ? null : p.folge_nr,
      gti: null,
      folgentitel: folgentitelAusNotiz(p.notiz),
      titelId: p.titel_id,
      staffeln: p.staffeln,
    }),
    (p, u) => (u.art === 'folgentitel' ? { ...p, titel_id: u.id, folge_nr: u.nr, staffel: null } : null),
  )
}
