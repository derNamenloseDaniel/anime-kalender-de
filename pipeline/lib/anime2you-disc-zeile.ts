/**
 * **Disc-Zeilen einer Produktliste** (N147, 27.12.2026): „Spy x Family – Staffel 2 (Gesamtausgabe mit Sammelschuber) 19.02. DVD & Blu-ray“. Die Claude-Lesung
 * gibt als Titel oft nur „Spy x Family“ an, die Staffel steht im Zitat; und mehrere Staffeln einer Serie tragen denselben deutschen Namen („Mushoku Tensei: Jobless
 * Reincarnation“). Beides verwarf `anime2you-uebernahme.ts` als `ohneTeil`, `mehrdeutig` oder `ohneTitel`; elf Disc-Termine von Februar bis April 2027 fehlten.
 *
 * Hier liest `discZeile` das Produkt aus dem Zitat, und `discTitel` wählt die Staffel über die Zahl in den Titelnamen. Gezählt wird nie („der zweite Titel der
 * Reihe“), und sobald eine andere Serie, eine Neuauflage oder ein Film gemeint sein könnte, gibt es keinen Titel: lieber keiner als der falsche.
 */
import type { Title } from '../../shared/types.ts'
import { ohneProduktzusatz } from './anime2you-produktzusatz.ts'
import { teilZahlen } from './anime2you-teil.ts'
import { namensWoerter } from './sammel-titel.ts'
import { titelNamen } from './titel-name-trifft.ts'

export interface DiscZeile {
  /** Der Name samt Ausgabe, wie er im Zitat steht: „Spy x Family – Staffel 2 (Gesamtausgabe mit Sammelschuber)“. */
  name: string
  /** Der Name des Werks: „Spy x Family“. */
  kopf: string
  staffel?: number
}

/** Was vor einem Produkt stehen darf: nichts, der Datenträger der vorigen Zeile, der Tabellenkopf oder das Jahr der Überschrift („15. Januar 2027:“). Sonst ist der Titel nur das Ende eines längeren Namens. */
const ZEILENANFANG = /(?:^|Blu-ray|DVD|Format|20\d\d:)\s*$/i
/** Wo das Produkt aufhört: am Tag, am Datenträger oder am Ende des Zitats. */
const ZEILENENDE = /\s(?:\d{1,2}\.\d{1,2}\.|4K-Blu-ray|4K UHD|Blu-ray|DVD)/
const glatteStriche = (s: string): string => s.replace(/[’‘´`]/g, "'").replace(/\s+/g, ' ')

/** Alles, was im Zitat an den Zeilen dieses Titels hinter dem Namen steht („ – Staffel 2 (Komplettbox)“), jede Fassung einmal. */
function zusaetze(titel: string, zitat: string): string[] {
  const text = glatteStriche(zitat)
  const such = glatteStriche(titel).trim().toLowerCase()
  const klein = text.toLowerCase()
  const funde = new Set<string>()
  for (let i = klein.indexOf(such); such && i >= 0; i = klein.indexOf(such, i + such.length)) {
    if (!ZEILENANFANG.test(text.slice(Math.max(0, i - 12), i))) continue
    const dahinter = text.slice(i + such.length)
    const ende = dahinter.search(ZEILENENDE)
    funde.add((ende < 0 ? dahinter : dahinter.slice(0, ende)).trimEnd())
  }
  return [...funde]
}

/**
 * Das Produkt, das die Lesung meint. `undefined`, wenn das Zitat keine Produktzeile ist (Fließtext), der Titel mehrere verschiedene Produkte trägt
 * („Staffel 1“ und „Staffel 2“ in einer Liste) oder hinter ihm mehr steht als Ausgabe-Wörter („Movies Box“, „Part 2“, „Staffel 1 und 2“).
 */
export function discZeile(v: { titel: string; zitat: string; plattform: string | null }): DiscZeile | undefined {
  if (v.plattform !== 'disc') return undefined
  const funde = zusaetze(v.titel, v.zitat)
  if (funde.length !== 1 || !/^(?:$| [–(-])/.test(funde[0]!)) return undefined
  const name = `${v.titel.trim()}${funde[0]}`
  const z = ohneProduktzusatz(name)
  return z ? { name, ...z } : undefined
}

const SERIE = new Set(['TV', 'TV_SHORT', 'ONA'])
const ROEMISCH = ['ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix']
/** Eine Marke am Ende eines Namens: „: Staffel 2“, „2nd Season“, „(Cour 2)“, „Part 2“, bloße „2“ oder „II“. „Seasons 1 & 2“ ist ein Bereich, keine Staffel 2. */
const MARKE = /(?<!&)[\s:.–-]+\(?(?:(staffel|season|part|cour|teil)\s0?(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\sseason|([2-9])|(ii|iii|iv|v|vi|vii|viii|ix))\)?$/i

interface Kettenglied {
  /** Der Name ohne alle Marken am Ende, als Wortfolge. */
  grund: string
  staffeln: number[]
  /** Part, Cour, Teil: ein Abschnitt einer Staffel, nicht die Staffel. */
  teile: number[]
}

/** Zerlegt „Mushoku Tensei: Jobless Reincarnation Season 2 Part 2“ in Grundname, Staffel 2 und Teil 2. */
export function kettenglied(name: string): Kettenglied {
  const staffeln: number[] = []
  const teile: number[] = []
  let rest = name.replace(/\s+/g, ' ').trim()
  for (let m = MARKE.exec(rest); m; m = MARKE.exec(rest)) {
    const zahl = Number(m[2] ?? m[3] ?? m[4] ?? ROEMISCH.indexOf(m[5]!.toLowerCase()) + 2)
    const liste = /^(?:part|cour|teil)$/i.test(m[1] ?? '') ? teile : staffeln
    liste.push(zahl)
    rest = rest.slice(0, m.index)
  }
  return { grund: namensWoerter(rest).join(' '), staffeln, teile }
}

/** Ein Titel der Reihe mit allen Zahlen seiner Namen. */
interface Mitglied {
  t: Title
  grundnamen: string[]
  staffeln: number[]
  teile: number[]
}

function mitglied(t: Title): Mitglied {
  const glieder = titelNamen(t).map(kettenglied)
  return { t, grundnamen: glieder.map((g) => g.grund), staffeln: glieder.flatMap((g) => g.staffeln), teile: glieder.flatMap((g) => g.teile) }
}

/** Eine Serie des Bestands mit ihren Namen als Wortfolgen. */
export interface Serie {
  t: Title
  namen: string[]
}

/** Die Anime-Serien des Bestands (keine Filme, OVAs, Specials, Cartoons), einmal je Lauf aufbereitet: `discTitel` vergleicht danach nur noch Zeichenketten. */
export const discSerien = (titel: Title[]): Serie[] =>
  titel.filter((t) => t.id > 0 && SERIE.has(t.format ?? '')).map((t) => ({ t, namen: titelNamen(t).map((n) => namensWoerter(n).join(' ')) }))

const ersteStaffel = (m: Mitglied): boolean => [...m.staffeln, ...m.teile, ...titelNamen(m.t).flatMap(teilZahlen)].every((n) => n === 1)
const istStaffel = (m: Mitglied, n: number): boolean => m.staffeln.length > 0 && m.staffeln.every((x) => x === n) && m.teile.every((x) => x === 1)
const einziger = (liste: Mitglied[]): Mitglied | undefined => (liste.length === 1 ? liste[0] : undefined)
/** Ein Titel ohne japanisches Startjahr oder mit einem späteren als dem der Disc kann nicht auf ihr sein. */
const erschienen = (t: Title, tag: string): boolean => t.jpYear !== undefined && t.jpYear !== null && t.jpYear <= Number(tag.slice(0, 4))

/**
 * Die Serien, deren Name mit dem Namen des Werks beginnt, wenn sie alle **denselben** Grundnamen tragen („Mushoku Tensei: Jobless Reincarnation“ mit Season 2 und 3).
 * Beginnt auch eine andere Serie so („Spice and Wolf“ von 2008 neben „Spice and Wolf: Merchant Meets the Wise Wolf“), ist offen, welche gemeint ist: `undefined`.
 */
function kette(frage: string, serien: Serie[]): { glieder: Mitglied[]; grund: string } | undefined {
  if (frage.length < 4) return undefined
  const beginnt = (n: string): boolean => n === frage || n.startsWith(`${frage} `)
  const glieder = serien.filter((s) => s.namen.some(beginnt)).map((s) => mitglied(s.t))
  if (!glieder.length) return undefined
  const grund = glieder.some((m) => m.grundnamen.includes(frage)) ? frage : glieder[0]!.grundnamen.find(beginnt)
  return grund && glieder.every((m) => m.grundnamen.includes(grund)) ? { glieder, grund } : undefined
}

/**
 * Der Titel der Disc-Zeile, wenn der genaue Name allein nicht reicht. `genau` sind alle Titel genau dieses Namens (samt aniSearch-Synonymen, Filmen, Cartoons).
 * - „– Staffel N“: der eine Titel der Kette, dessen Namen diese Staffel tragen; ein Teil einer Staffel („Season 2 Part 2“) ist nicht die Staffel.
 * - „– Staffel 1“: der eine Titel ohne Zahl.
 * - Ohne Staffel: nur Staffel 1, und nur, wenn die übrigen gleichnamigen Titel zum Tag der Disc noch nicht erschienen sind (`2.5 Dimensional Seduction`:
 *   Staffel 2 hat keinen Start). Heißt auch ein Film so, bleibt es offen.
 * - Kurzname („BOFURI“, „The 100 Girlfriends“): nur ab Staffel 2, nur wenn kein fremder Titel genau so heißt, und nur, wenn die erste Staffel der Kette am Anfang
 *   ihrer Reihe steht. „Ascendance of a Bookworm – Staffel 1“ träfe sonst den Titel von 2026, weil der Bestand die Serie von 2019 nicht führt.
 */
export function discTitel(z: DiscZeile, tag: string, serien: Serie[], genau: Title[]): Title | undefined {
  const frage = namensWoerter(z.kopf).join(' ')
  const k = kette(frage, serien)
  if (!k) return undefined
  const fremder = genau.some((t) => !k.glieder.some((m) => m.t.id === t.id))
  const erste = k.glieder.filter(ersteStaffel)
  if (z.staffel === undefined) {
    const da = einziger(k.glieder.filter((m) => erschienen(m.t, tag)))
    return da && ersteStaffel(da) && !fremder && k.grund === frage ? da.t : undefined
  }
  if (k.grund !== frage) {
    const basis = einziger(erste)?.t
    if (fremder || z.staffel < 2 || !basis || (basis.franchiseId ?? basis.id) !== basis.id) return undefined
  }
  const gemeint = einziger(z.staffel === 1 ? erste : k.glieder.filter((m) => istStaffel(m, z.staffel!)))?.t
  return gemeint && erschienen(gemeint, tag) ? gemeint : undefined
}

/** „ – Staffel 2“ für den Namen des Termins, wenn der angezeigte Titel die Staffel nicht nennt (deutscher Name aller Staffeln gleich), sonst ''. */
export function staffelZusatz(anzeige: string, staffel: number | undefined): string {
  return !staffel || staffel === 1 || kettenglied(anzeige).staffeln.includes(staffel) || teilZahlen(anzeige).includes(staffel) ? '' : ` – Staffel ${staffel}`
}
