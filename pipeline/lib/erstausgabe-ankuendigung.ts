/**
 * Erstausgabe nur aus Ankündigung (N-246, 12.12.2026; Anlass: Kubo, ein „von“-Tag 10.12.2026 belegt durch eine Vorankündigung vom 09.12.):
 * Eine Quelle, die vor dem Tag gelesen wurde, kann nicht belegen, dass die Folge oder Disc an diesem Tag erschienen ist.
 *
 * `data/erstausgabe-von-hand.yaml` hat kein Feld für das Abrufdatum; es steht im Kommentar direkt über dem Eintrag
 * („Abruf 12.12.2026“, „abgerufen … 22.11.2026“). Gelesen wird deshalb der Rohtext: je Eintrag der zusammenhängende Kommentarblock
 * unmittelbar über `- anilistId:` (eine Leerzeile trennt ihn). Das späteste Datum hinter „Abruf“/„abgerufen“/„gelesen“ ist der Abruftag.
 *  - `von` nach dem Abruftag: rot (`ueberholt`).
 *  - kein Abruftag im Block: `nichtPruefbar` (Zahl, nicht rot).
 *  - Block oder Zitat enthält „morgen“, „erscheint“, „ab dem“, „vorbestell“: Hinweis (nicht rot).
 *
 * Der Rohtext liefert nur Kommentarblock und Zeilenbezug; Einträge und `von` kommen aus dem geparsten Dokument (js-yaml, wie der Loader).
 * Zählt der Rohtext andere Einträge als das Dokument (Flow-Syntax `- {anilistId: …}`, andere Reihenfolge, Datei nicht lesbar), ist das rot (`abweichung`).
 */
import yaml from 'js-yaml'

export interface AnkuendigungsBefund {
  /** `von` liegt nach dem Abruftag: die Quelle kann das Erscheinen nicht belegen. */
  rot: string[]
  /** Einträge ohne erkennbaren Abruftag im Kommentarblock. */
  nichtPruefbar: number[]
  /** Einträge, deren Kommentar oder Zitat nach Ankündigung klingt. */
  hinweise: string[]
  /** Einträge mit Abruftag und Tag (`von` auf den Tag genau). */
  geprueft: number
  /** Einträge insgesamt (nach dem geparsten Dokument). */
  eintraege: number
  /** Rohtext und geparstes Dokument stimmen nicht überein: die Datei ist so nicht prüfbar (rot). */
  abweichung: string[]
}

export const ANKUENDIGUNGS_WOERTER = /morgen|erscheint|ab dem|vorbestell/i

const ABRUF = /(?:abruf|abgerufen|gelesen)[^0-9\n]{0,40}(\d{2})\.(\d{2})\.(\d{4})/gi

/** Spätester Abruftag (ISO) im Kommentartext, `undefined` ohne. */
export function abrufTag(text: string): string | undefined {
  let spaet: string | undefined
  for (const m of text.matchAll(ABRUF)) {
    const iso = `${m[3]}-${m[2]}-${m[1]}`
    if (!spaet || iso > spaet) spaet = iso
  }
  return spaet
}

interface RohEintrag {
  id: number
  kommentar: string
  zeilen: string
}

/** Zerlegt den Rohtext in Einträge samt Kommentarblock direkt darüber. */
function zerlegeRohtext(text: string): RohEintrag[] {
  const aus: RohEintrag[] = []
  let block: string[] = []
  let akt: RohEintrag | undefined
  for (const zeile of text.split(/\r?\n/)) {
    const start = /^- anilistId:\s*(-?\d+)/.exec(zeile)
    if (start) {
      akt = { id: Number(start[1]), kommentar: block.join('\n'), zeilen: '' }
      aus.push(akt)
      block = []
      continue
    }
    if (zeile.startsWith('#')) {
      block.push(zeile)
      continue
    }
    if (!zeile.trim()) {
      block = []
      continue
    }
    if (akt && /^\s/.test(zeile)) {
      akt.zeilen += `${zeile}\n`
    }
  }
  return aus
}

/** `von` als ISO-Tag: js-yaml macht aus einem unquotierten Datum ein `Date`, aus einem quotierten (einfach oder doppelt) einen String. */
function vonAlsTag(von: unknown): string | undefined {
  if (von instanceof Date) return Number.isNaN(von.getTime()) ? undefined : von.toISOString().slice(0, 10)
  return typeof von === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(von) ? von : undefined
}

interface DokEintrag {
  anilistId?: unknown
  von?: unknown
  zeitraum?: unknown
}

/** Geparste Einträge; bei nicht lesbarer Datei oder falscher Form eine Abweichung statt Absturz. */
function parseDokument(text: string): { dok: DokEintrag[]; fehler?: string } {
  let geladen: unknown
  try {
    geladen = yaml.load(text)
  } catch (e) {
    return { dok: [], fehler: `Datei ist kein lesbares YAML: ${(e as Error).message.split('\n')[0]}` }
  }
  if (geladen == null) return { dok: [] }
  if (!Array.isArray(geladen)) return { dok: [], fehler: 'Datei ist keine Liste von Einträgen' }
  return { dok: geladen.map((x) => (x && typeof x === 'object' ? (x as DokEintrag) : {})) }
}

/** Abweichungen zwischen Rohtext-Zählung und geparstem Dokument, je Satz lesbar; leer = beide sehen dieselben Einträge. */
function abweichungen(roh: RohEintrag[], dok: DokEintrag[], fehler?: string): string[] {
  if (fehler) return [fehler]
  if (roh.length !== dok.length) return [`Rohtext zählt ${roh.length} Einträge „- anilistId:“, das geparste Dokument ${dok.length} (Flow-Syntax oder anderer Aufbau? Einträge in Blockform schreiben)`]
  return dok.flatMap((d, i) => (d.anilistId === roh[i]!.id ? [] : [`Eintrag ${i + 1}: Rohtext nennt ${roh[i]!.id}, das Dokument ${String(d.anilistId)}`]))
}

export function bewerteAnkuendigung(text: string): AnkuendigungsBefund {
  const roh = zerlegeRohtext(text)
  const { dok, fehler } = parseDokument(text)
  const b: AnkuendigungsBefund = { rot: [], nichtPruefbar: [], hinweise: [], geprueft: 0, eintraege: dok.length, abweichung: abweichungen(roh, dok, fehler) }
  if (b.abweichung.length) return b
  for (const [i, e] of roh.entries()) {
    const von = vonAlsTag(dok[i]!.von)
    const tag = abrufTag(e.kommentar)
    /* Ein Zeitraum ohne Tag (Februar 2024) hat nichts gegen den Abruftag zu prüfen, braucht den Abruftag aber als Beleg. */
    if (!von && typeof dok[i]!.zeitraum === 'string' && dok[i]!.zeitraum) {
      if (!tag) b.rot.push(`${e.id}: zeitraum ohne Abruftag im Kommentar — „Abruf TT.MM.JJJJ“ über den Eintrag schreiben`)
    } else if (!von || !tag) b.nichtPruefbar.push(e.id)
    else {
      b.geprueft++
      if (von > tag) b.rot.push(`${e.id}: von ${von} liegt nach dem Abruf ${tag} — eine Quelle von vor dem Tag belegt kein Erscheinen`)
    }
    const treffer = ANKUENDIGUNGS_WOERTER.exec(`${e.kommentar}\n${e.zeilen}`)
    if (treffer) b.hinweise.push(`${e.id}: Kommentar/Zitat enthält „${treffer[0]}“`)
  }
  return b
}

/** Ergebnis der Ratsche „Einträge ohne Abruftag“ (N-250): `ueber` Einträge mehr als erlaubt, oder `hinweis`, wenn die Grenze sinken kann. */
export interface AbrufRatsche {
  ueber: number
  fehler?: string
  hinweis?: string
}

/** Die Zahl der Einträge ohne Abruftag darf nicht steigen: über der Grenze rot, darunter Hinweis „Grenze kann sinken“, gleich still. */
export function abrufRatsche(nichtPruefbar: number, erlaubt: number): AbrufRatsche {
  if (nichtPruefbar > erlaubt) {
    return { ueber: nichtPruefbar - erlaubt, fehler: `${nichtPruefbar} Einträge ohne Abruftag im Kommentar statt höchstens ${erlaubt}: neue Einträge brauchen „Abruf TT.MM.JJJJ“ im Kommentar direkt darüber` }
  }
  if (nichtPruefbar < erlaubt) return { ueber: 0, hinweis: `Grenze kann sinken: ${nichtPruefbar} Einträge ohne Abruftag, erlaubt ${erlaubt} (der Bestandsbau senkt sie mit --festschreiben)` }
  return { ueber: 0 }
}

export const ABRUF_GRENZE_HINWEIS = 'Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 12.12.2026 (N-250).'

/** Inhalt der Grenzdatei nach dem Festschreiben; `null`, wenn die Zahl über der alten Grenze liegt (die Grenze steigt nie). */
export function abrufGrenzeNeu(nichtPruefbar: number, erlaubt: number): string | null {
  if (nichtPruefbar > erlaubt) return null
  return `${JSON.stringify({ _hinweis: ABRUF_GRENZE_HINWEIS, erlaubt: nichtPruefbar }, null, 2)}\n`
}
