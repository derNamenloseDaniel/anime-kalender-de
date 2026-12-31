/**
 * **Welche unserer Staffeln ist welche Netflix-Staffel?** (28.12.2026, Issue 8582). Eine reine Funktion: Abzug (`shared/netflix-abzug.ts`)
 * und unsere Staffeln (`netflix-abzug-bestand.ts`) hinein, je `seasonId` ein Urteil heraus. Sie liest und schreibt keine Datei.
 *
 * **Eine falsche Staffel ist schlimmer als eine offene.** Drei Zeichen, in dieser Reihenfolge:
 * 1. **Folgentitel:** mindestens zwei Titel, die es bei uns und im Abzug je in genau einer Staffel gibt, und mindestens 80 % dieser Treffer in derselben.
 * 2. **Beschriftung:** die Nummer in der Überschrift über den Folgen, sonst im Menüeintrag. Sie zählt nur, wenn Netflix so zählt wie wir:
 *    Jede nummerierte Staffel des Menüs hat bei uns dieselbe Folgenzahl (geteilte Staffeln zusammengerechnet).
 * 3. **Position zusammen mit der Folgenzahl:** nur, wenn das ganze Menü Eintrag für Eintrag die Folgenzahlen unserer Serien in der Reihenfolge
 *    ihrer Erstausstrahlung trägt.
 * Zeigen die Folgentitel auf mehrere unserer Titel, kann die Netflix-Staffel deren Summe sein (`teileAuf`): „War of Underworld“ hat bei
 * Netflix 23 Folgen, bei uns sind es zwei Titel mit 12 und 11.
 *
 * Dazu der Fall ohne Wahl: Wir führen genau eine Staffel, alle Folgen des Abzugs passen hinein, und die Folgenzahl oder ein Folgentitel stimmt.
 *
 * Folgenzahl, Position und Ladereihenfolge entscheiden nie allein. Widersprechen sich zwei Zeichen, bleibt die Staffel offen. Zählt Netflix
 * anders als wir, sagt die Beschriftung nichts; das ist kein Widerspruch.
 */
import type { AbzugFolge, AbzugStaffel, NetflixAbzug } from '../../shared/netflix-abzug.ts'
import type { RohFolge } from './anbieter-roh.ts'
import { wandleUm } from './anbieter-umwandeln.ts'
import { folgentitelKern, traegt } from './folgentitel-anker.ts'

export interface UnsereAbzugFolge {
  nr: number
  /** Deutscher Titel, sonst was unsere Liste führt; leer, wo wir nur die Zahl kennen. */
  titel: string | null
  /** Zweiter Name derselben Folge. */
  auch?: string | null
}

/** Eine Staffel unseres Bestands: ein Titel (Anime) oder ein Abschnitt eines Titels (Cartoon). */
export interface UnsereStaffel {
  titelId: number
  /** Unsere Staffelnummer in der Reihe; `null`, wo wir keine sicher nennen. */
  nr: number | null
  /** Sortierbar: Erstausstrahlung oder Staffelnummer; `null` bei Filmen und Specials und wo sie fehlt. */
  beginn: string | null
  /** Film oder Special an derselben Adresse: zählt nicht als Staffel, kann aber eine Netflix-Staffel sein (Violet Evergarden 81010662). */
  beiwerk?: boolean
  /**
   * Nur über die Reihe dabei, selbst nicht an dieser Adresse: Nur Folgentitel können sie wählen. „Four Knights of the Apocalypse“ (81562396)
   * hat wie die erste Staffel von „The Seven Deadly Sins“ 24 Folgen und heißt bei Netflix auch „Staffel 1“.
   */
  nurReihe?: boolean
  anzahl: number | null
  folgen: UnsereAbzugFolge[]
}

export type Zeichen = 'folgentitel' | 'beschriftung' | 'position' | 'einzige' | 'aufteilung'

export interface FolgenPaar {
  id: string
  /** Unsere Folgennummer; leer, wo die Staffel feststeht, die Folge aber nicht; zwei bei einem Doppeltitel „A / B“. */
  unsere: number[]
}

/** Je Netflix-Staffel ein Urteil; eine aufgeteilte Staffel trägt je Titel eines, zusammen mit allen ihren Folgen. */
export type StaffelUrteil =
  | { seasonId: string; art: 'zugeordnet'; titelId: number; staffel: number | null; zeichen: Zeichen[]; folgen: FolgenPaar[] }
  | { seasonId: string; art: 'offen'; grund: string }

const MIN_TITEL = 2
const MIN_ANTEIL = 0.8
/** So viele Folgen mehr als bei uns sind noch dieselbe Staffel (Haikyu!!: 25 Folgen und eine OVA), wie in `episodentitel-block.ts`. */
const SPIELRAUM = 3

/** Nummer und Teil aus „Pettersson und Findus, Staffel 1“, „Staffel 2: Teil 1“, „Staffel 5 Part 2“, „St. 3“. */
export function leseBeschriftung(text: string | null | undefined): { nr: number | null; teil: number | null } {
  const zahlen = (wort: string) => {
    const treffer = [...(text ?? '').matchAll(new RegExp(`(?<!\\p{L})(?:${wort})\\.?\\s?(\\d{1,3})(?!\\d)(\\s?[-–]\\s?\\d)?`, 'giu'))]
    /* „PHASE 2–3“ nennt keine einzelne Staffel. */
    const nummern = new Set(treffer.map((t) => (t[2] ? null : Number(t[1]))))
    return nummern.size === 1 ? [...nummern][0]! : null
  }
  const staffel = zahlen('staffel|season|saison|st|kapitel|buch|book|volume|vol|phase')
  const teil = zahlen('teil|part|t')
  return staffel === null ? { nr: teil, teil: null } : { nr: staffel, teil }
}

/** Der Wortlaut ohne „(13 Folgen)“, damit Überschrift und Menüeintrag gleich sind. */
const beschriftungKern = (t: string): string => folgentitelKern(t.replace(/\(\s?\d+\s?(?:Folgen?|Episoden?|Episodes?)\s?\)/gi, ' '))

type Menue = { pos: number; text: string; folgen: number | null; nr: number | null; teil: number | null }

/** Das Menü; ohne Menü und mit genau einer Staffel steht deren Überschrift für den einen Eintrag. */
function menueVon(a: NetflixAbzug): Menue[] {
  if (a.menue.length) return a.menue.map((e) => ({ ...e, ...leseBeschriftung(e.text) }))
  const einzige = a.staffeln.length === 1 ? a.staffeln[0] : undefined
  return einzige?.ueberschrift ? [{ pos: 1, text: einzige.ueberschrift, folgen: einzige.folgen.length, ...leseBeschriftung(einzige.ueberschrift) }] : []
}

/**
 * Der Menüeintrag einer Netflix-Staffel: über die Überschrift, ohne sie über die Folgenzahl, wenn sie im Menü und unter den vollständig
 * geladenen Staffeln je genau einmal vorkommt. Die Reihenfolge, in der die Staffeln geladen wurden, zählt nicht.
 */
function eintragZu(s: AbzugStaffel, a: NetflixAbzug, menue: Menue[]): Menue | null {
  if (s.ueberschrift) {
    const kern = beschriftungKern(s.ueberschrift)
    const gleich = menue.filter((e) => beschriftungKern(e.text) === kern)
    if (gleich.length === 1) return gleich[0]!
    const { nr, teil } = leseBeschriftung(s.ueberschrift)
    const gezaehlt = menue.filter((e) => nr !== null && e.nr === nr && e.teil === teil)
    return gezaehlt.length === 1 ? gezaehlt[0]! : null
  }
  if (a.staffeln.length !== menue.length) return null
  const passend = menue.filter((e) => e.folgen === s.folgen.length)
  return passend.length === 1 && a.staffeln.filter((x) => x.folgen.length === s.folgen.length).length === 1 ? passend[0]! : null
}

const tragend = (titel: string | null | undefined): string[] => [folgentitelKern(titel)].filter(traegt)

/** Die Kerne eines Netflix-Titels: der ganze, und bei „A / B“ (zwei Kurzfolgen in einer) beide Hälften. */
const kerneVonNetflix = (titel: string | null): string[] => [...new Set([...tragend(titel), ...(titel?.includes(' / ') ? titel.split(' / ').flatMap(tragend) : [])])]

const kerneDer = (f: UnsereAbzugFolge): string[] => [...new Set([f.titel, f.auch].flatMap(tragend))]

/** Kern → die einzige Stelle, an der er vorkommt; `null`, sobald eine zweite Gruppe ihn trägt. */
function eindeutig<T>(paare: Iterable<[kern: string, gruppe: T]>): Map<string, T | null> {
  const aus = new Map<string, T | null>()
  for (const [kern, gruppe] of paare) aus.set(kern, aus.has(kern) && aus.get(kern) !== gruppe ? null : gruppe)
  return aus
}

interface TitelIndex {
  unsere: Map<string, UnsereStaffel | null>
  abzug: Map<string, string | null>
}

type TitelZeichen = { ziel: UnsereStaffel } | { widerspruch: string } | null

/** Erstes Zeichen: Wo stehen die Folgentitel dieser Staffel bei uns? */
function zeichenFolgentitel(s: AbzugStaffel, index: TitelIndex): TitelZeichen {
  const stimmen = new Map<UnsereStaffel, number>()
  for (const kern of new Set(s.folgen.flatMap((f) => kerneVonNetflix(f.titel)))) {
    const ziel = index.abzug.get(kern) === s.seasonId ? index.unsere.get(kern) : null
    if (ziel) stimmen.set(ziel, (stimmen.get(ziel) ?? 0) + 1)
  }
  const rang = [...stimmen].sort((a, b) => b[1] - a[1])
  const gesamt = rang.reduce((n, [, z]) => n + z, 0)
  if (!rang.length || gesamt < MIN_TITEL) return null
  if (rang[0]![1] >= MIN_TITEL && rang[0]![1] / gesamt >= MIN_ANTEIL) return { ziel: rang[0]![0] }
  return { widerspruch: `Folgentitel zeigen auf mehrere unserer Staffeln (${rang.map(([z, n]) => `${name(z)}: ${n}`).join(', ')})` }
}

const name = (z: UnsereStaffel): string => `${z.titelId}${z.nr === null ? '' : ` Staffel ${z.nr}`}`

/** Zählt Netflix so wie wir? Jede Staffelnummer des Menüs, die wir führen könnten, trägt bei uns genau dieselbe Folgenzahl. */
function zaehltWieWir(menue: Menue[], jeNr: Map<number | null, UnsereStaffel>, unsere: readonly UnsereStaffel[]): boolean {
  const summen = new Map<number, number>()
  for (const e of menue) {
    if (e.nr === null) continue
    if (e.folgen === null) return false
    summen.set(e.nr, (summen.get(e.nr) ?? 0) + e.folgen)
  }
  return [...summen].every(([nr, n]) => jeNr.get(nr)?.anzahl === n || unsere.every((u) => u.nr === null || u.nr < nr))
}

/** Unsere Staffeln nach Nummer. Eine doppelte Nummer (Devil May Cry: zwei Serien mit Staffel 2) steht nicht darin, macht die Zählung also ungleich. */
function nachNummer(unsere: readonly UnsereStaffel[]): Map<number | null, UnsereStaffel> {
  const nummern = unsere.map((u) => u.nr)
  return new Map(unsere.flatMap((u) => (nummern.filter((n) => n === u.nr).length > 1 ? [] : [[u.nr, u] as const])))
}

/** Unsere Serien in der Reihenfolge der Erstausstrahlung; leer, wenn sie nicht eindeutig ist. */
function nachBeginn(unsere: readonly UnsereStaffel[]): UnsereStaffel[] {
  const serien = unsere.filter((u) => !u.beiwerk)
  if (serien.some((u) => u.beginn === null) || new Set(serien.map((u) => u.beginn)).size !== serien.length) return []
  return serien.sort((a, b) => a.beginn!.localeCompare(b.beginn!))
}

interface Welt {
  a: NetflixAbzug
  unsere: readonly UnsereStaffel[]
  menue: Menue[]
  jeNr: Map<number | null, UnsereStaffel>
  jePosition: UnsereStaffel[]
  /** Beschriftungen zählen nur, wenn Netflix' Zählung die unsere ist. */
  gleicheZaehlung: boolean
  gleichesMenue: boolean
  index: TitelIndex
}

function baueWelt(a: NetflixAbzug, unsere: readonly UnsereStaffel[]): Welt {
  const menue = menueVon(a)
  const jeNr = nachNummer(unsere)
  const jePosition = nachBeginn(unsere)
  const vollesMenue = menue.length === (a.menueLaenge || menue.length)
  return {
    a,
    unsere,
    menue,
    jeNr,
    jePosition,
    gleicheZaehlung: vollesMenue && zaehltWieWir(menue, jeNr, unsere),
    gleichesMenue: vollesMenue && menue.length > 1 && menue.length === jePosition.length && menue.every((e) => e.folgen !== null && jePosition[e.pos - 1]?.anzahl === e.folgen),
    index: {
      unsere: eindeutig(unsere.flatMap((u) => u.folgen.flatMap((f) => kerneDer(f).map((k): [string, UnsereStaffel] => [k, u])))),
      abzug: eindeutig(a.staffeln.flatMap((s) => s.folgen.flatMap((f) => kerneVonNetflix(f.titel).map((k): [string, string] => [k, s.seasonId])))),
    },
  }
}

/** Führen wir genau eine Staffel, gehört alles ihr, solange es hineinpasst (One Piece: ein Titel, 21 Netflix-Staffeln). */
function zeichenEinzige({ a, unsere, index }: Welt): UnsereStaffel | null {
  if (unsere.length !== 1) return null
  const laut = a.menue.reduce((n, e) => n + (e.folgen ?? 0), 0)
  const geladen = a.staffeln.reduce((n, s) => n + s.folgen.length, 0)
  const { anzahl } = unsere[0]!
  const folgen = Math.max(laut, geladen)
  const titelTrifft = [...index.abzug.keys()].some((k) => index.unsere.has(k))
  return (titelTrifft ? anzahl === null || folgen <= anzahl : folgen === anzahl) ? unsere[0]! : null
}

type Wahl = { ziel: UnsereStaffel; zeichen: Zeichen[]; eintrag: Menue | null } | { grund: string }

function waehle(s: AbzugStaffel, w: Welt): Wahl {
  const eintrag = eintragZu(s, w.a, w.menue)
  if (eintrag && eintrag.folgen !== null && s.folgen.length > eintrag.folgen) {
    return { grund: `Überschrift „${s.ueberschrift ?? eintrag.text}“ nennt ${eintrag.folgen} Folgen, geladen sind ${s.folgen.length}` }
  }
  const titel = zeichenFolgentitel(s, w.index)
  if (titel && 'widerspruch' in titel) return { grund: titel.widerspruch }
  const gefunden: [Zeichen, UnsereStaffel][] = []
  if (titel) gefunden.push(['folgentitel', titel.ziel])
  const einzige = zeichenEinzige(w)
  const nr = eintrag?.nr ?? null
  const lautName = !einzige && w.gleicheZaehlung && nr !== null ? w.jeNr.get(nr) : undefined
  if (lautName && !lautName.nurReihe) gefunden.push(['beschriftung', lautName])
  const lautPosition = eintrag && w.gleichesMenue ? w.jePosition[eintrag.pos - 1] : undefined
  if (lautPosition && !lautPosition.nurReihe) gefunden.push(['position', lautPosition])
  if (einzige) gefunden.push(['einzige', einzige])
  if (!gefunden.length) return { grund: ohneZeichen(s, w, eintrag) }
  const ziele = new Set(gefunden.map(([, z]) => z))
  if (ziele.size > 1) return { grund: `Widerspruch: ${gefunden.map(([z, u]) => `${z} sagt ${name(u)}`).join(', ')}` }
  return { ziel: gefunden[0]![1], zeichen: gefunden.map(([z]) => z), eintrag }
}

/** Warum kein Zeichen griff, damit die offene Liste sagt, was fehlt. */
function ohneZeichen(s: AbzugStaffel, w: Welt, eintrag: Menue | null): string {
  if (!w.unsere.length) return 'kein Titel von uns zu dieser Adresse'
  const wo = s.ueberschrift ?? eintrag?.text
  const teile = [w.index.unsere.size ? 'zu wenige eindeutige Folgentitel' : 'keine Folgentitel von uns']
  if (!wo) teile.push('keine Überschrift')
  else if (w.gleicheZaehlung && eintrag?.nr != null) teile.push(`„${wo}“ führen wir nicht`)
  else teile.push(`„${wo}“ passt nicht sicher zu unserer Zählung`)
  return teile.join(', ')
}

type Teil = { s: AbzugStaffel; eintrag: Menue | null }

/** Die Folgen aller Teile einer Staffel in Reihenfolge: erst der Teil, dann die Position im Menü, dann Netflix' Folgennummer. */
function hintereinander(teile: Teil[]): AbzugFolge[] {
  const abstand = (a: number | null | undefined, b: number | null | undefined) => (a ?? 0) - (b ?? 0)
  return [...teile]
    .sort((a, b) => abstand(a.eintrag?.teil, b.eintrag?.teil) || abstand(a.eintrag?.pos, b.eintrag?.pos))
    .flatMap((t) => [...t.s.folgen].sort((a, b) => abstand(a.nr, b.nr)))
}

/**
 * Unsere Folgennummer je Netflix-Folge einer Staffel. Zuerst der Folgentitel, in jeder Reihenfolge; stehen die Treffer auf beiden Seiten
 * in derselben Reihenfolge, füllt `wandleUm` die Lücken dazwischen, wo auf beiden Seiten gleich viele Folgen liegen. Bei anderer Reihenfolge
 * (Miraculous: Netflix ordnet anders als wir) bleibt eine Folge ohne Titeltreffer ohne Nummer.
 */
export function ordneFolgen(folgen: readonly AbzugFolge[], ziel: UnsereStaffel): FolgenPaar[] {
  const jeKern = eindeutig(ziel.folgen.flatMap((f) => kerneDer(f).map((k): [string, UnsereAbzugFolge] => [k, f])))
  const hier = eindeutig(folgen.flatMap((f) => kerneVonNetflix(f.titel).map((k): [string, AbzugFolge] => [k, f])))
  const direkt = folgen.map((f) => [...new Set(kerneVonNetflix(f.titel).flatMap((k) => (hier.get(k) === f ? (jeKern.get(k)?.nr ?? []) : [])))])
  const treffer = direkt.flat()
  const andereReihenfolge = treffer.slice(1).some((n, i) => n <= treffer[i]!)
  if (andereReihenfolge || direkt.some((d) => d.length > 1)) return folgen.map((f, i) => ({ id: f.id, unsere: direkt[i]! }))
  /* Beide Listen tragen für einen Titeltreffer denselben Text; so findet `wandleUm` auch die Treffer über den zweiten Namen. */
  const roh = Object.fromEntries(folgen.map((_, i) => [i, { t: direkt[i]!.length ? `treffer ${direkt[i]![0]}` : null } as RohFolge]))
  const paare = wandleUm(roh, ziel.folgen.map((f) => [f.nr, treffer.includes(f.nr) ? `treffer ${f.nr}` : '']))
  return folgen.map((f, i) => ({ id: f.id, unsere: [paare[i]!.unsere].filter((n) => n !== null) }))
}

type Abschnitt = { ziel: UnsereStaffel; folgen: FolgenPaar[] }

/**
 * Eine Netflix-Staffel, die mehrere unserer Titel hintereinander zeigt (Sword Art Online 81110939: 23 = 12 + 11). Nur wenn Netflix lückenlos ab 1
 * zählt, die Folgenzahlen der getroffenen Titel (mindestens zwei) in der Reihenfolge ihrer Erstausstrahlung genau die Summe ergeben, jeder Titel mindestens
 * `MIN_TITEL` Treffer hat und jeder Treffer genau an seiner Stelle sitzt. Sonst `null`, die Staffel bleibt offen.
 */
function teileAuf(s: AbzugStaffel, index: TitelIndex): Abschnitt[] | null {
  const folgen = [...s.folgen].sort((a, b) => (a.nr ?? 0) - (b.nr ?? 0))
  if (folgen.some((f, i) => f.nr !== i + 1)) return null
  const treffer = folgen.flatMap((f) =>
    kerneVonNetflix(f.titel).flatMap((k) => {
      const ziel = index.abzug.get(k) === s.seasonId ? index.unsere.get(k) : null
      return ziel ? [{ stelle: f.nr!, ziel, nr: ziel.folgen.find((u) => kerneDer(u).includes(k))!.nr }] : []
    }),
  )
  const getroffen = [...new Set(treffer.map((t) => t.ziel))]
  const ziele = nachBeginn(getroffen)
  // `NaN`: Mit einem Titel unbekannter Folgenzahl geht keine Summe auf, auch wenn die übrigen sie schon ergeben.
  if (ziele.length < 2 || ziele.length !== getroffen.length || ziele.reduce((n, z) => n + (z.anzahl ?? NaN), 0) !== folgen.length) return null
  let davor = 0
  const abschnitte: Abschnitt[] = []
  for (const ziel of ziele) {
    const seine = treffer.filter((t) => t.ziel === ziel)
    const versatz = davor
    if (seine.length < MIN_TITEL || seine.some((t) => t.stelle !== versatz + t.nr)) return null
    davor += ziel.anzahl!
    abschnitte.push({ ziel, folgen: folgen.slice(versatz, davor).map((f) => ({ id: f.id, unsere: [f.nr! - versatz] })) })
  }
  return abschnitte
}

/** Trägt je `seasonId` ein Urteil, je Titel eines bei einer aufgeteilten Staffel; die Reihenfolge ist die des Abzugs. */
export function ordneAbzugZu(a: NetflixAbzug, unsere: readonly UnsereStaffel[]): StaffelUrteil[] {
  const welt = baueWelt(a, unsere)
  const wahl = new Map(a.staffeln.map((s) => [s.seasonId, waehle(s, welt)]))
  const jeZiel = new Map<UnsereStaffel, Teil[]>()
  for (const s of a.staffeln) {
    const w = wahl.get(s.seasonId)!
    if ('ziel' in w) jeZiel.set(w.ziel, [...(jeZiel.get(w.ziel) ?? []), { s, eintrag: w.eintrag }])
  }
  const nummern = new Map<string, number[]>()
  for (const [ziel, teile] of jeZiel) for (const p of ordneFolgen(hintereinander(teile), ziel)) nummern.set(p.id, p.unsere)
  const zuViel = new Set([...jeZiel].filter(([z, teile]) => z.anzahl !== null && teile.reduce((n, t) => n + t.s.folgen.length, 0) > z.anzahl + SPIELRAUM).map(([z]) => z))
  return a.staffeln.flatMap((s): StaffelUrteil[] => {
    const w = wahl.get(s.seasonId)!
    if ('grund' in w) {
      const teile = teileAuf(s, welt.index)
      if (!teile || teile.some((t) => jeZiel.has(t.ziel))) return [{ seasonId: s.seasonId, art: 'offen', grund: w.grund }]
      return teile.map(({ ziel, folgen }) => ({ seasonId: s.seasonId, art: 'zugeordnet', titelId: ziel.titelId, staffel: ziel.nr, zeichen: ['aufteilung'], folgen }))
    }
    if (zuViel.has(w.ziel)) return [{ seasonId: s.seasonId, art: 'offen', grund: `mehr Folgen als ${name(w.ziel)} hat (${w.ziel.anzahl})` }]
    const folgen = s.folgen.map((f) => ({ id: f.id, unsere: nummern.get(f.id) ?? [] }))
    return [{ seasonId: s.seasonId, art: 'zugeordnet', titelId: w.ziel.titelId, staffel: w.ziel.nr, zeichen: w.zeichen, folgen }]
  })
}
