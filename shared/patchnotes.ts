/**
 * Patch-Notes „Neu auf der Webseite": Form, Prüfung und Auslieferung. Die Quelle ist der Ordner `data/patchnotes/` (jeder PR mit
 * sichtbarer Wirkung legt seine Datei an), ausgeliefert wird `patchnotes.json` — nur beim Klick auf den Knopf geladen.
 * Der Tag eines Eintrags ist der Tag des Commits, der seine Datei angelegt hat (`pipeline/lib/patchnotes-datum.ts`); `datum` in der
 * Datei ist nur ein Nachtrag (Altbestand, Bündeln, Umbenennen) und darf nicht nach dem Anlagetag der Datei liegen (`pipeline/check-patchnotes.ts`).
 */
export const PATCH_KATEGORIEN = ['feature', 'bugfix'] as const
export type PatchKategorie = (typeof PATCH_KATEGORIEN)[number]
export const PATCH_SYMBOLE = ['stern', 'schluessel'] as const
export type PatchSymbol = (typeof PATCH_SYMBOLE)[number]

/**
 * Kleine Berichtigungen an einzelnen Titeln nennen statt eines Textes ihr Thema. Der Dialog macht daraus je Tag und Thema eine Zeile
 * (`web/src/lib/patchnotes-tage.ts`): Am 26.12.2026 standen 34 Einträge an einem Tag, zwölf davon über Links.
 */
export const PATCH_THEMEN = {
  links: 'Links führen zum richtigen Angebot',
  deutsch: 'Angaben zur deutschen Fassung berichtigt',
  termine: 'Termine und Starttage berichtigt',
  folgen: 'Folgen und Staffeln berichtigt',
  angaben: 'Namen und Angaben zu Titeln ergänzt',
} as const
export type PatchThema = keyof typeof PATCH_THEMEN

export interface Patchnote {
  /** ISO-Tag, Europe/Berlin. */
  datum: string
  kategorie: PatchKategorie
  /** Höchstens 8 Wörter, Besucher-Deutsch, kein Punkt am Ende. */
  text: string
  highlight?: true
  untertitel?: string
  /** Kleine Berichtigung: `text` ist dann der Satz des Themas, der Dialog bündelt je Tag. */
  thema?: PatchThema
  /** Beispiele zum Thema, wie die Seite sie nennt. */
  titel?: string[]
  /** Überschreibt das Symbol der Kategorie. */
  symbol?: PatchSymbol
  /** Hash-Adresse der Stelle, an der man es sieht („#/datenbank?t=12"). */
  link?: string
  /** Der Tag liegt nach `data/patchnotes/_ueberarbeitet-bis.txt`: Text noch nicht überarbeitet (Stift im Dialog). */
  entwurf?: true
  /** Kurzkennung der Quelldatei (`patchKennung`): ein alter Tab erkennt daran Einträge, die neuer sind als seine Fassung. */
  id?: string
}

/**
 * Kurzkennung eines Eintrags aus seinem Dateinamen (FNV-1a, 32 Bit, Basis 36): bleibt beim Überarbeiten des Textes gleich.
 * Der Bau legt die Kennungen aller Dateien ins Programm (`__PATCHNOTES_KENNUNGEN__`, vite.config.ts); was ein Tab nicht kennt, ist neuer als er (Daniel, 16.12.2026).
 */
export function patchKennung(dateiname: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < dateiname.length; i++) h = Math.imul(h ^ dateiname.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

export const MAX_WOERTER = 8
export const MAX_HIGHLIGHTS_JE_TAG = 2
/** Mehr Tage zeigt der Dialog nicht (die Zähler der Filter zählen nur diese). */
export const MAX_TAGE = 30
const MAX_TITEL = 3

/* `linkGrund` liest nur der Wächter der Titel-Links (`pipeline/lib/patchnotes-links.ts`); ausgeliefert wird es nicht. */
const FELDER = new Set(['datum', 'kategorie', 'text', 'highlight', 'untertitel', 'symbol', 'link', 'linkGrund', 'thema', 'titel'])
/** Was das Thema ersetzt: Der Satz kommt aus `PATCH_THEMEN`, die Zeile gehört mehreren Einträgen. */
const OHNE_THEMA = ['text', 'untertitel', 'highlight', 'symbol', 'link'] as const
/** Nichts, was ein Besucher nicht sehen darf oder nicht versteht (Debug, Pipeline, Prüfungen, Erweiterung, versteckte Einstellungen). */
export const VERBOTENE_WOERTER = /debug|pipeline|prüf|\bwache|wächter|worker|erweiterung|\bintern|geheim|zusicherung|invariante|workflow|datensatz/i
const woerter = (s: string): number => s.trim().split(/\s+/).filter(Boolean).length

export function istTag(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

const istTitelListe = (t: unknown): boolean => Array.isArray(t) && t.length > 0 && t.length <= MAX_TITEL && t.every((n) => typeof n === 'string' && n.trim() !== '')

/** Widersprüche eines Eintrags mit `thema` (oder mit `titel` ohne `thema`). */
function themaFehler(e: Record<string, unknown>): string[] {
  if (e.thema === undefined) return e.titel === undefined ? [] : ['titel nur zusammen mit thema']
  const fehler = OHNE_THEMA.filter((k) => e[k] !== undefined).map((k) => `${k} entfällt bei einem thema`)
  if (!Object.hasOwn(PATCH_THEMEN, String(e.thema))) fehler.push(`thema „${String(e.thema)}“ ungültig (${Object.keys(PATCH_THEMEN).join(', ')})`)
  if (e.kategorie !== 'bugfix') fehler.push('thema nur bei kategorie bugfix')
  if (e.titel !== undefined && !istTitelListe(e.titel)) fehler.push(`titel muss eine Liste mit 1 bis ${MAX_TITEL} Namen sein`)
  return fehler
}

/** Widersprüche an Form und Stil des Untertitels: höchstens 10 Wörter, kein Satzpunkt („29.11.“ ist ein Datum), kein zweites Thema mit „Dazu“. */
function untertitelFehler(u: unknown): string[] {
  if (u === undefined) return []
  if (typeof u !== 'string' || woerter(u) > 10) return ['untertitel ungültig oder länger als 10 Wörter']
  const fehler: string[] = []
  if (!u.trim()) fehler.push('untertitel ist leer')
  if (/[^\d]\.$/.test(u.trim())) fehler.push(`untertitel endet mit Punkt („${u}“)`)
  if (/^Dazu\b/.test(u.trim())) fehler.push(`untertitel beginnt ein zweites Thema („${u}“), dafür einen eigenen Eintrag anlegen`)
  return fehler
}

/** Widersprüche am Text eines Eintrags ohne `thema`. */
function textFehler(text: unknown): string[] {
  if (typeof text !== 'string' || !text.trim()) return ['text fehlt']
  const anzahl = woerter(text)
  return [
    ...(anzahl > MAX_WOERTER ? [`text hat ${anzahl} Wörter, höchstens ${MAX_WOERTER} („${text}“)`] : []),
    ...(/[.!]$/.test(text.trim()) ? [`text endet mit Satzzeichen („${text}“)`] : []),
  ]
}

/** Liefert die Widersprüche der Rohliste aus den YAML-Dateien (`datum` darf fehlen); `namen`: Dateinamen für die Meldungen. Leer heißt in Ordnung. */
export function pruefePatchnotes(roh: unknown, namen: string[] = []): string[] {
  if (!Array.isArray(roh)) return ['Patch Notes: muss eine Liste von Einträgen sein']
  const fehler: string[] = []
  const gesehen = new Set<string>()
  roh.forEach((e: Record<string, unknown> | null, i) => {
    const wo = namen[i] ?? `Eintrag ${i + 1}`
    if (!e || typeof e !== 'object') return void fehler.push(`${wo}: kein Objekt`)
    for (const k of Object.keys(e)) if (!FELDER.has(k)) fehler.push(`${wo}: unbekanntes Feld „${k}“`)
    if (e.datum !== undefined && !istTag(e.datum)) fehler.push(`${wo}: datum „${String(e.datum)}“ ist kein gültiger Tag (JJJJ-MM-TT, in Anführungszeichen)`)
    if (!PATCH_KATEGORIEN.includes(e.kategorie as PatchKategorie)) fehler.push(`${wo}: kategorie „${String(e.kategorie)}“ ungültig`)
    for (const f of [...themaFehler(e), ...(e.thema === undefined ? textFehler(e.text) : []), ...untertitelFehler(e.untertitel)]) fehler.push(`${wo}: ${f}`)
    for (const feld of ['text', 'untertitel'] as const) {
      const treffer = typeof e[feld] === 'string' ? VERBOTENE_WOERTER.exec(e[feld]) : null
      if (treffer) fehler.push(`${wo}: ${feld} nennt „${treffer[0]}“ – nur Sichtbares für Besucher (${feld}: „${String(e[feld])}“)`)
    }
    if (e.symbol !== undefined && !PATCH_SYMBOLE.includes(e.symbol as PatchSymbol)) fehler.push(`${wo}: symbol „${String(e.symbol)}“ ungültig`)
    if (e.link !== undefined && (typeof e.link !== 'string' || !e.link.startsWith('#/'))) fehler.push(`${wo}: link muss eine Hash-Adresse („#/…“) sein`)
    if (e.linkGrund !== undefined && (typeof e.linkGrund !== 'string' || !e.linkGrund.trim() || e.link === undefined)) fehler.push(`${wo}: linkGrund nur als Text zu einem link`)
    if (e.highlight !== undefined && e.highlight !== true) fehler.push(`${wo}: highlight nur als true`)
    if (e.thema !== undefined) return
    if (gesehen.has(String(e.text))) fehler.push(`${wo}: doppelt („${String(e.text)}“)`)
    gesehen.add(String(e.text))
  })
  return [...fehler, ...pruefeHighlightsJeTag(roh as Record<string, unknown>[])]
}

/** Höchstens `MAX_HIGHLIGHTS_JE_TAG` je Tag. Einträge ohne aufgelöstes `datum` zählen nicht (ihr Tag steht erst nach dem Git-Abgleich fest). */
export function pruefeHighlightsJeTag(roh: Record<string, unknown>[]): string[] {
  const highlights = new Map<string, number>()
  for (const e of roh) if (e?.highlight === true && e.datum !== undefined) highlights.set(String(e.datum), (highlights.get(String(e.datum)) ?? 0) + 1)
  return [...highlights].filter(([, n]) => n > MAX_HIGHLIGHTS_JE_TAG).map(([tag, n]) => `${tag}: ${n} Highlights, erlaubt sind ${MAX_HIGHLIGHTS_JE_TAG}`)
}

const RANG: Record<string, number> = { highlight: 0, feature: 1, bugfix: 2 }

/** `ueberarbeitetBis`: letzter überarbeiteter Tag, alle späteren Einträge tragen `entwurf`. Erwartet Einträge mit aufgelöstem `datum`; neueste Tage oben (höchstens `MAX_TAGE`), im Tag: Highlights, Features, Bugfixes; sonst Reihenfolge der Datei. */
export function auslieferbarePatchnotes(roh: Record<string, unknown>[], ueberarbeitetBis?: string): Patchnote[] {
  const tage = [...new Set(roh.map((e) => e.datum as string))].sort().reverse().slice(0, MAX_TAGE)
  const rang = (e: Record<string, unknown>) => RANG[e.highlight === true ? 'highlight' : (e.kategorie as string)]!
  return tage.flatMap((tag) =>
    roh
      .filter((e) => e.datum === tag)
      .map((e, i) => ({ e, i }))
      .sort((a, b) => rang(a.e) - rang(b.e) || a.i - b.i)
      .map(({ e }): Patchnote => ({
        datum: e.datum as string,
        kategorie: e.kategorie as PatchKategorie,
        text: e.thema === undefined ? (e.text as string) : PATCH_THEMEN[e.thema as PatchThema],
        ...(e.highlight === true && { highlight: true as const }),
        ...(e.untertitel !== undefined && { untertitel: e.untertitel as string }),
        ...(e.thema !== undefined && { thema: e.thema as PatchThema }),
        ...(e.titel !== undefined && { titel: e.titel as string[] }),
        ...(e.symbol !== undefined && { symbol: e.symbol as PatchSymbol }),
        ...(e.link !== undefined && { link: e.link as string }),
        ...(ueberarbeitetBis !== undefined && (e.datum as string) > ueberarbeitetBis && { entwurf: true as const }),
        ...(typeof e.id === 'string' && { id: e.id }),
      })),
  )
}
