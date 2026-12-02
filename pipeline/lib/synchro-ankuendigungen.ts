/**
 * **Deutsche Synchro angekündigt, ohne Tag** (`data/synchro-ankuendigungen.yaml`, 02.12.2026, Petals of Reincarnation): ein Verlag nennt Studio
 * und Zeitraum („KSM, 2027“), aber keinen Tag. Daraus wird eine Meldung am Tag der Quelle und die Zeile im Antwortkasten — kein Termin,
 * kein Synchro-Beleg. Die Datei führt auch die verworfenen Vorschläge des Anime2You-Lesers mit Grund, damit der Wächter
 * (`pipeline/check-synchro-ohne-tag.ts`) jeden deutschen Vorschlag ohne Tag einem Satz zuordnen kann. Ein Fehler in der Datei bricht ab.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { SynchroAnkuendigung } from '../../shared/ankuendigung-typ.ts'
import { synchroOhneTagGiltBis } from '../../shared/ankuendigung.ts'
import { PLATFORMS, type PlatformId } from '../../shared/types.ts'

export const SYNCHRO_ANKUENDIGUNGEN_DATEI = 'data/synchro-ankuendigungen.yaml'

export type SynchroEintrag = SynchroAnkuendigung & { anilistId: number; titel: string; zitat: string }
export interface SynchroVerwurf {
  titel: string
  quelle: string
  stand: string
  verworfen: string
  /** Nur am wartenden Verwurf: was der Leser zum Neubewerten braucht, wenn der Vorschlag nach 90 Tagen aus dem Bestand fällt. */
  zitat?: string
  anbieter?: string
  plattform?: PlatformId
}

interface Roh {
  titel?: unknown
  quelle?: unknown
  stand?: unknown
  anilistId?: unknown
  anbieter?: unknown
  zeitraum?: unknown
  zitat?: unknown
  plattform?: unknown
  verworfen?: unknown
}

/** Ein unbekanntes Feld (Tippfehler „zeitram“) fiele sonst still weg. */
const FELDER = new Set(['titel', 'quelle', 'stand', 'anilistId', 'anbieter', 'zeitraum', 'zitat', 'plattform', 'verworfen'])

/** Ein Satz je Artikel und Titel: so findet der Wächter den Vorschlag wieder. */
export const vorschlagSchluessel = (v: { quelle: string; titel: string }): string => `${v.quelle}|${v.titel}`

/**
 * Ein Verwurf, weil der Titel (noch) fehlt oder mehrdeutig ist, ist nicht endgültig: der Leser bewertet ihn jeden Lauf neu, und ein späterer
 * Eintrag zum selben Artikel und Titel ersetzt ihn (Projektregel: ein fehlender Katalogeintrag ist nie ein Grund).
 */
export const wartetAufKatalog = (grund: string): boolean => grund.startsWith('Titel nicht im Katalog') || grund.startsWith('Titel mehrdeutig')

const text = (w: unknown): string | undefined => (typeof w === 'string' && w.trim() ? w : undefined)

/** Zitat und Weg eines Verwurfs, soweit angegeben (der Leser schreibt sie an jeden wartenden); eine unbekannte Plattform bricht ab. */
function eingaben(e: Roh, wo: string): Pick<SynchroVerwurf, 'zitat' | 'anbieter' | 'plattform'> {
  const plattform = text(e.plattform)
  if (plattform && !(plattform in PLATFORMS)) throw new Error(`${wo}: plattform „${plattform}“ unbekannt`)
  return {
    ...(text(e.zitat) ? { zitat: text(e.zitat) } : {}),
    ...(text(e.anbieter) ? { anbieter: text(e.anbieter) } : {}),
    ...(plattform ? { plattform: plattform as PlatformId } : {}),
  }
}

function pruefeKopf(e: Roh, wo: string): { titel: string; quelle: string; stand: string } {
  const titel = text(e.titel)
  const quelle = text(e.quelle)
  const stand = text(e.stand)
  const fremd = Object.keys(e).filter((k) => !FELDER.has(k))
  if (fremd.length) throw new Error(`${wo}: unbekanntes Feld ${fremd.join(', ')}`)
  if (!titel) throw new Error(`${wo}: titel fehlt`)
  if (!quelle || !/^https:\/\//.test(quelle)) throw new Error(`${wo}: quelle ist keine Adresse`)
  if (!stand || !/^\d{4}-\d{2}-\d{2}$/.test(stand)) throw new Error(`${wo}: stand ist kein JJJJ-MM-TT in Anführungszeichen`)
  return { titel, quelle, stand }
}

function alsEintrag(e: Roh, kopf: { titel: string; quelle: string; stand: string }, wo: string): SynchroEintrag {
  if (!Number.isInteger(e.anilistId)) throw new Error(`${wo}: anilistId fehlt`)
  const anbieter = text(e.anbieter)
  const zitat = text(e.zitat)
  if (!anbieter) throw new Error(`${wo}: anbieter fehlt`)
  if (!zitat) throw new Error(`${wo}: zitat fehlt`)
  if (e.zeitraum !== undefined && !text(e.zeitraum)) throw new Error(`${wo}: zeitraum ist kein Text (Jahr in Anführungszeichen)`)
  return {
    ...kopf,
    anilistId: e.anilistId as number,
    anbieter,
    zitat,
    ...(text(e.zeitraum) ? { zeitraum: text(e.zeitraum) } : {}),
  }
}

/**
 * Liest die Datei unter `wurzel`: Einträge (Titel mit Ankündigung) und Verwürfe (Vorschlag mit Grund). Fehlt sie, gibt es keine:
 * die Bau-Kulissen (34 Prüfungen mit eigener Wurzel) legen sie nicht an; dass sie im Repo steht, sichert `pipeline/check-synchro-ohne-tag.ts`.
 */
export function synchroAnkuendigungenLaden(wurzel: string): { eintraege: SynchroEintrag[]; verworfen: SynchroVerwurf[] } {
  const pfad = resolve(wurzel, SYNCHRO_ANKUENDIGUNGEN_DATEI)
  if (!existsSync(pfad)) return { eintraege: [], verworfen: [] }
  const roh = (yaml.load(readFileSync(pfad, 'utf8')) ?? []) as Roh[]
  if (!Array.isArray(roh)) throw new Error(`${SYNCHRO_ANKUENDIGUNGEN_DATEI}: keine Liste`)
  const eintraege: SynchroEintrag[] = []
  const verworfen = new Map<string, SynchroVerwurf>()
  const gesehen = new Set<string>()
  for (const [i, e] of roh.entries()) {
    const wo = `${SYNCHRO_ANKUENDIGUNGEN_DATEI}, Satz ${i + 1} (${String(e?.titel ?? '?')})`
    const kopf = pruefeKopf(e ?? {}, wo)
    const schluessel = vorschlagSchluessel(kopf)
    const grund = text(e.verworfen)
    if (grund && e.anilistId !== undefined) throw new Error(`${wo}: verworfen und Eintrag zugleich`)
    const wartend = verworfen.get(schluessel)
    const ersetzt = !grund && wartend !== undefined && wartetAufKatalog(wartend.verworfen)
    if (gesehen.has(schluessel) && !ersetzt) throw new Error(`${wo}: Artikel und Titel stehen doppelt`)
    gesehen.add(schluessel)
    if (ersetzt) verworfen.delete(schluessel)
    if (grund) verworfen.set(schluessel, { ...kopf, verworfen: grund, ...eingaben(e, wo) })
    else eintraege.push(alsEintrag(e, kopf, wo))
  }
  return { eintraege, verworfen: [...verworfen.values()] }
}

/** Je Titel die neueste Ankündigung, die an `heute` noch gilt (`synchroOhneTagGiltBis`) — die Zeile im Antwortkasten. */
export function geltendeJeTitel(eintraege: SynchroEintrag[], heute: string): Map<number, SynchroAnkuendigung> {
  const raus = new Map<number, SynchroAnkuendigung>()
  for (const e of [...eintraege].sort((a, b) => a.stand.localeCompare(b.stand))) {
    if (heute > synchroOhneTagGiltBis(e.zeitraum, e.stand)) continue
    const { anilistId: _id, titel: _t, zitat: _z, ...ankuendigung } = e
    raus.set(e.anilistId, ankuendigung)
  }
  return raus
}
