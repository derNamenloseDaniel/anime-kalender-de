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
 */

export interface AnkuendigungsBefund {
  /** `von` liegt nach dem Abruftag: die Quelle kann das Erscheinen nicht belegen. */
  rot: string[]
  /** Einträge ohne erkennbaren Abruftag im Kommentarblock. */
  nichtPruefbar: number[]
  /** Einträge, deren Kommentar oder Zitat nach Ankündigung klingt. */
  hinweise: string[]
  /** Einträge mit Abruftag und Tag (`von` auf den Tag genau). */
  geprueft: number
  /** Einträge insgesamt. */
  eintraege: number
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
  von?: string
  kommentar: string
  zeilen: string
}

/** Zerlegt den Rohtext in Einträge samt Kommentarblock direkt darüber. */
function zerlegeRohtext(text: string): RohEintrag[] {
  const aus: RohEintrag[] = []
  let block: string[] = []
  let akt: RohEintrag | undefined
  for (const zeile of text.split(/\r?\n/)) {
    const start = /^- anilistId:\s*(\d+)/.exec(zeile)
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
      const v = /^\s+von:\s*'?(\d{4}-\d{2}-\d{2})'?/.exec(zeile)
      if (v) akt.von = v[1]
    }
  }
  return aus
}

export function bewerteAnkuendigung(text: string): AnkuendigungsBefund {
  const roh = zerlegeRohtext(text)
  const b: AnkuendigungsBefund = { rot: [], nichtPruefbar: [], hinweise: [], geprueft: 0, eintraege: roh.length }
  for (const e of roh) {
    const tag = abrufTag(e.kommentar)
    if (!e.von || !tag) b.nichtPruefbar.push(e.id)
    else {
      b.geprueft++
      if (e.von > tag) b.rot.push(`${e.id}: von ${e.von} liegt nach dem Abruf ${tag} — eine Quelle von vor dem Tag belegt kein Erscheinen`)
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
