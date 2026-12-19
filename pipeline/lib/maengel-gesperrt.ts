/**
 * **Quelle gesperrt** (Auftrag N-748, Befund N-743): Ein Mangel, dessen einzige Quelle für uns nicht lesbar ist (plus.rtl.de, Joyn, aniverse, amazon.de:
 * Abruf gesperrt, gespeicherte Abrufe ohne Adresse), steht im Register als Status `blockiert`: sichtbar und gezählt, aber weder `behoben` noch Ausnahme
 * („zu Recht leer“) und von `maengel.mjs --top` nicht als lösbar vorgeschlagen. Die Handliste nennt je Mangel Host, Grund und Beleg; sie streicht nichts und
 * belegt nichts. Fällt der Eintrag, ist der Mangel wieder offen.
 */

/** Handliste (von Hand gepflegt): Mangelart → Kennung → Sperre. */
export const QUELLE_GESPERRT_DATEI = 'data/maengel-quelle-gesperrt.json'

export interface Sperre {
  /** Host der gesperrten Quelle, z. B. `plus.rtl.de`. */
  quelle: string
  /** Warum der Mangel ohne diese Quelle nicht zu lösen ist. */
  grund: string
  /** Datum (JJJJ-MM-TT) des gescheiterten Abrufs oder der Prüfung gespeicherter Abrufe, danach der Beleg im Klartext. */
  beleg: string
}

export type SperrListe = Record<string, Record<string, Sperre>>

const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/
const BELEG = /^\d{4}-\d{2}-\d{2}\b.{3,}/

/** Fehlertext je Sperre, die ein Pflichtfeld nicht trägt; `undefined` = gültig. */
export function sperreFehler(s: unknown): string | undefined {
  if (!s || typeof s !== 'object') return 'kein Objekt'
  const { quelle, grund, beleg } = s as Record<string, unknown>
  if (typeof quelle !== 'string' || !HOST.test(quelle)) return 'Pflichtfeld quelle (Host) fehlt oder ist kein Host'
  if (typeof grund !== 'string' || !grund.trim()) return 'Pflichtfeld grund fehlt'
  if (typeof beleg !== 'string' || !BELEG.test(beleg)) return 'Pflichtfeld beleg fehlt (Form: JJJJ-MM-TT, dann Text)'
  return undefined
}

/**
 * Liest die Handliste: gültige Einträge kommen in `liste`, jeder ungültige als Zeile in `fehler` (Art und Kennung, dann der Grund). Ein ungültiger Eintrag
 * sperrt nichts: der Mangel bleibt offen, ein Tippfehler macht ihn nie unsichtbar. `arten` (falls gegeben): eine unbekannte Art ist ebenfalls ein Fehler.
 */
export function ladeSperrliste(roh: unknown, arten?: ReadonlySet<string>): { liste: SperrListe; fehler: string[] } {
  const liste: SperrListe = {}
  const fehler: string[] = []
  if (roh === null || typeof roh !== 'object' || Array.isArray(roh)) return { liste, fehler: ['Handliste ist kein Objekt Art → Kennung → Sperre'] }
  for (const [art, jeKennung] of Object.entries(roh)) {
    if (arten && !arten.has(art)) { fehler.push(`${art}: unbekannte Mangelart`); continue }
    if (jeKennung === null || typeof jeKennung !== 'object' || Array.isArray(jeKennung)) { fehler.push(`${art}: kein Objekt Kennung → Sperre`); continue }
    for (const [kennung, s] of Object.entries(jeKennung)) {
      const f = /^\d+$/.test(kennung) ? sperreFehler(s) : 'Kennung ist keine Zahl'
      if (f) { fehler.push(`${art} ${kennung}: ${f}`); continue }
      const { quelle, grund, beleg } = s as Sperre
      const jeArt = (liste[art] ??= {})
      jeArt[kennung] = { quelle, grund, beleg }
    }
  }
  return { liste, fehler }
}

/** Die Sperre zu Art und Kennung oder `undefined`. */
export const sperreZu = (liste: SperrListe | undefined, art: string, t: number): Sperre | undefined => liste?.[art]?.[t]
