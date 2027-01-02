/**
 * **Schreibweisen in einer Sammelartikel-Zeile, an denen der Leser Starts verlor** (gemessen an 108 Artikeln von Anime2You, 29.07.2026 bis 01.01.2027):
 *
 * - „28. Januar: »Black Butler: Book of Circus« + OVA“ war keine Kopfzeile. Der Eintrag fehlte, seine Felder landeten beim Titel darüber (ADN, 1090317).
 * - „Stream: Joyn (kostenlos, nach TV-Ausstrahlung)“ zerfiel am Komma in der Klammer, 13 Filme hatten keinen Anbieter (Streaming-Guide 52/2026, 1088208).
 */
const BEIWERK = String.raw`\+\s*(?:\d+\s+)?(?:OVAs?|OADs?|Specials?|Sonderfolgen?)`
const BEIGABE = new RegExp(`^${BEIWERK}$`, 'i')
const BEIGABE_AM_ENDE = new RegExp(String.raw`\s${BEIWERK}$`, 'i')
/** „10 + 2 OVAs (komplett)“, „13 Episoden + 2 OVAs (komplett)“: die Folgen des Werks selbst. */
const FOLGEN_MIT_BEIGABE = new RegExp(String.raw`^(\d+)(?:\s+(?:Episoden|Folgen))?\s*${BEIWERK}\s*\(komplett\)`, 'i')
const KOMMA_AUSSERHALB_KLAMMER = /,\s*(?![^()]*\))/

/** „+ OVA“ hinter dem Titel: Das Werk selbst ist gemeint, dazu ein Beiwerk. */
export const istBeigabe = (zusatz: string | undefined): boolean => zusatz !== undefined && BEIGABE.test(zusatz)

/** „Black Butler: Book of Circus + OVA“ → „Black Butler: Book of Circus“. */
export const ohneBeigabe = (titel: string): string => titel.replace(BEIGABE_AM_ENDE, '')

/** Die Folgenzahl einer „Episoden:“-Zeile, die alle Folgen meint; Beiwerk zählt nicht mit. */
export function kompletteFolgen(episoden: string): number | undefined {
  const n = FOLGEN_MIT_BEIGABE.exec(episoden)?.[1] ?? /(\d+)\s*\(komplett\)/.exec(episoden)?.[1]
  return n ? Number(n) : undefined
}

/** Die Anbieter einer „Stream:“-Zeile; ein Komma in einer Klammer trennt nicht. */
export const anbieterDerZeile = (stream: string): string[] => stream.split(KOMMA_AUSSERHALB_KLAMMER).filter((s) => !/noch nicht verfügbar/i.test(s))

/** Name und Zusatz in einem: „Shaman King – Staffel 4“, „Book of Circus + OVA“. */
export const mitZusatz = (titel: string, zusatz: string | undefined): string => (!zusatz ? titel : istBeigabe(zusatz) ? `${titel} ${zusatz}` : `${titel} – ${zusatz}`)
