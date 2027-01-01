import type { StreamLink, Title, WatchLink } from './types.ts'
import { STREAM_OHNE, WATCHLINK_OHNE, teilVon } from './wochen-kacheln.ts'

/**
 * **Kachel-Datei der Datenbank** (`datenbank-kacheln.json`): `titles.json` ohne alles, was Liste, Filter und Suche der Datenbank nie lesen.
 *
 * Die Datenbank wartete mit dem ersten Bild auf `titles.json` (rund 890 KB gzip). Die Kachel-Datei trägt dieselben Titel in derselben Reihenfolge
 * (auch die ohne Synchro), aber ohne Trailer, Banner, Fremdkennungen, Laufzeit, Quellenvermerke und die Adressen der Wege. Liste, Gruppen, Rang,
 * Filter und Suche rechnen damit dasselbe wie mit der vollen Datei; die volle Datei lädt danach im Hintergrund (Detail-Panel, Empfehlung).
 * In der Datei stehen die Titel des Kerns dünn (`titel-rest.ts`); alles hier rechnet mit den ganzen Zeilen davor.
 * Die Liste unten ist eine **Abzugsliste**: Ein neues Feld im Datensatz kommt von selbst mit, ein Zuviel zeigt die Größe im Bau-Protokoll.
 * Kostenlose Wege bleiben unverändert (der Filter „kostenlos“ liest ihre Adresse und das Toggo-Fenster).
 */
export const DB_KACHEL_DATEI = 'datenbank-kacheln'

/** Felder, die weder die Karte noch Gruppen, Rang, Filter, Zähler oder Suche der Datenbank lesen (nur Panel, Empfehlung, Quellenübersicht). */
export const DB_TITEL_OHNE = [
  'trailer', 'bannerImage', 'bannerVon', 'anisearchId', 'annId', 'malId', 'runtimeMin', 'scoreQuelle', 'genreQuelle', 'angebotSeit',
  'ausgabenOhneDe', 'entfernteStreams',
] as const

type Feldliste = readonly string[]

const ohne = <T extends object>(eintrag: T, felder: Feldliste): T =>
  Object.fromEntries(Object.entries(eintrag).filter(([name]) => !felder.includes(name))) as T

const wegKachel = <T extends StreamLink | WatchLink>(weg: T, felder: Feldliste): T => (weg.zugang === 'kostenlos' ? weg : ohne(weg, felder))

function titelKachel(titel: Title): Title {
  const kachel = ohne(titel, DB_TITEL_OHNE)
  if (kachel.streams) kachel.streams = kachel.streams.map((s) => wegKachel(s, STREAM_OHNE))
  if (kachel.watchLinks) kachel.watchLinks = kachel.watchLinks.map((w) => wegKachel(w, WATCHLINK_OHNE))
  return kachel
}

/** Schneidet die Kachel-Datei aus `titles.json`: alle Titel, gleiche Reihenfolge. */
export function baueDatenbankKacheln(titles: Title[]): Title[] {
  return titles.map(titelKachel)
}

/** Fehlende Felder eines Titels: alles, was weder auf der Abzugsliste steht noch in der Kachel ist. */
const fehlendes = (kachel: object, voll: object): string[] => Object.keys(voll).filter((name) => !(DB_TITEL_OHNE as Feldliste).includes(name) && !(name in kachel))

/** Ein Wegfeld der Kachel steht gleich im Vollen; Listen gleich lang und in gleicher Reihenfolge. */
const wegeVon = (kachel: object[] | undefined, voll: object[] | undefined): boolean => (kachel ?? []).length === (voll ?? []).length && teilVon(kachel ?? [], voll ?? [])

/**
 * Widersprüche zwischen Kachel-Datei und `titles.json` (leer = in Ordnung): gleiche Titel in gleicher Reihenfolge, jedes Feld der Kachel steht
 * gleich im Vollen, kein Feld fehlt, das nicht auf der Abzugsliste steht, kein Weg geht verloren.
 */
export function pruefeDatenbankKacheln(kacheln: Title[], voll: Title[]): string[] {
  const fehler: string[] = []
  if (kacheln.length !== voll.length) fehler.push(`Kachel-Datei: ${kacheln.length} Titel statt ${voll.length}`)
  kacheln.forEach((k, i) => {
    const v = voll[i]
    if (!v || k.id !== v.id) fehler.push(`Kachel-Datei: Titel an Stelle ${i} ist ${k.id} statt ${v ? v.id : 'nichts'}`)
    else if (!teilVon(ohne(k, ['streams', 'watchLinks']), v)) fehler.push(`Kachel-Datei: Titel ${k.id} weicht von titles.json ab`)
    else if (fehlendes(k, v).length) fehler.push(`Kachel-Datei: Titel ${k.id} verliert ${fehlendes(k, v).join(', ')}`)
    else if (!wegeVon(k.streams, v.streams) || !wegeVon(k.watchLinks, v.watchLinks)) fehler.push(`Kachel-Datei: Titel ${k.id} verliert oder ändert Wege`)
  })
  return fehler.slice(0, 20)
}
