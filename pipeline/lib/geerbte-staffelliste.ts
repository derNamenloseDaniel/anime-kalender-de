/**
 * **Eine geerbte Staffelliste wächst mit den Folgen, die gemeldet sind** (27.12.2026, Steel Ball Run, Netflix 82116553).
 *
 * Kommt eine Netflix-Folge ohne Staffel an, trägt ihre Zeile die Liste einer früheren Meldung (`erbtStaffelliste`). Die von Steel Ball Run
 * stammt aus der Zeit, als Staffel 2 eine Folge hatte. Die Folgenkennung ordnete die Folgen 2 bis 12 richtig der Staffel 2 zu, der Abgleich mit
 * unserem Bestand las aber „Anbieter 1 Folgen, wir 11“ und ließ alle zwölf Meldungen in jedem Lauf liegen.
 *
 * Verlängert wird nur, was die Meldungen selbst belegen: Staffel bekannt, Folgen lückenlos im Anschluss an das Ende der alten Liste, und nie
 * über den Beginn der nächsten Staffel hinaus. Alles andere bleibt, wie die Liste es sagt.
 */
import type { AnbieterStaffel } from './folgenbereiche.ts'
import { leseAnbieterStaffeln } from './staffelsumme-gruppe.ts'

interface Zeile {
  id: number
  url: string
  befund: string
  folge_nr: number | null
  staffel: number | null
  staffeln: string | null
}

/** Das neue Ende einer Staffel in der Zählung des Anbieters: die letzte Folge, bis zu der die Meldungen lückenlos anschließen. */
function neuesEnde(s: AnbieterStaffel, gemeldet: ReadonlySet<number>, liste: readonly AnbieterStaffel[]): number {
  const naechste = liste.filter((x) => x.seq > s.seq && x.erste > s.erste).map((x) => x.erste)
  const grenze = Math.min(...naechste)
  let ende = s.erste + s.folgen - 1
  while (gemeldet.has(ende + 1) && ende + 1 < grenze) ende++
  return ende
}

/** Die Liste einer Adresse, verlängert um die gemeldeten Folgen je Staffel. */
export function verlaengereListe(liste: readonly AnbieterStaffel[], meldungen: readonly Pick<Zeile, 'befund' | 'folge_nr' | 'staffel'>[]): AnbieterStaffel[] {
  return liste.map((s) => {
    const gemeldet = new Set(meldungen.flatMap((m) => (m.staffel === s.seq && m.befund !== 'weg' && m.folge_nr != null ? [m.folge_nr] : [])))
    return { ...s, folgen: neuesEnde(s, gemeldet, liste) - s.erste + 1 }
  })
}

/** Gibt den Meldungen mit geerbter Liste (`geerbt`: ihre Kennungen) die verlängerte; alle anderen bleiben dieselben. */
export function mitVerlaengerterListe<T extends Zeile>(zeilen: readonly T[], geerbt: ReadonlySet<number>): T[] {
  const jeAdresse = new Map<string, T[]>()
  for (const z of zeilen) if (geerbt.has(z.id)) jeAdresse.set(z.url, [...(jeAdresse.get(z.url) ?? []), z])
  const neu = new Map<string, string>()
  for (const [url, eigene] of jeAdresse) {
    const liste = leseAnbieterStaffeln(eigene)
    if (liste) neu.set(url, JSON.stringify(verlaengereListe(liste, eigene)))
  }
  return zeilen.map((z) => (geerbt.has(z.id) && z.staffeln && neu.has(z.url) ? { ...z, staffeln: neu.get(z.url)! } : z))
}
