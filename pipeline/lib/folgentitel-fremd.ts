/**
 * Ein Folgentitel ohne Treffer ist meist nur anders übersetzt („Rätselhafter Neuling“, bei uns „Der rätselhafte Schulwechsler“). Manchmal
 * gehört er aber zu einer fremden Folge: Die Meldungen zu Mission Scooby-Doo Staffel 2, Folge 1–13 tragen die Titel einer anderen Serie
 * („Swiss Miss“), Solar Opposites zählt bei Netflix ein Weihnachts-Special mit. Solche Folgen bleiben offen, der Rest des Blocks gilt (01.01.2027).
 */
import { traegt, folgentitelKern } from './folgentitel-anker.ts'
import type { BlockMeldung, UnsereFolge } from './episodentitel-block.ts'

const FUELLWOERTER = new Set(
  'aber alle alles auch beim bist dann darf dass dein deine dem denn dich diese dieser doch eine einem einen einer eines etwas habe haben hier ihre immer jetzt kann kein keine mehr mein meine mich nach nicht noch oder ohne sein seine sich sind teil ueber unter viel wenn wird with from that this your'.split(' '),
)
const MIN_WORT = 4
const MIN_STAMM = 5

const woerter = (titel: string): string[] =>
  titel.toLowerCase().replaceAll('ß', 'ss').normalize('NFKD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= MIN_WORT && !FUELLWOERTER.has(w))

/** Dasselbe Wort, derselbe Stamm („letzte“/„letzter“) oder ein Wort im anderen („Beweis“/„Selbstbeweis“). */
const verwandt = (a: string, b: string): boolean =>
  a === b || (Math.min(a.length, b.length) >= MIN_STAMM && (a.slice(0, MIN_STAMM) === b.slice(0, MIN_STAMM) || a.includes(b) || b.includes(a)))

/** Wörter, die in mehr als 5 % unserer Titel stehen („Operation“, der Serienname): Sie belegen keine einzelne Folge. */
function allerweltswoerter(liste: readonly UnsereFolge[]): Set<string> {
  const anzahl = new Map<string, number>()
  for (const f of liste) for (const w of new Set(woerter(f.de ?? ''))) anzahl.set(w, (anzahl.get(w) ?? 0) + 1)
  const grenze = Math.max(3, liste.length * 0.05)
  return new Set([...anzahl].filter(([, n]) => n > grenze).map(([w]) => w))
}

type Vergleich = 'passt' | 'fremd' | 'nicht vergleichbar'

/**
 * Die Stellen des Blocks, deren Titel nicht zu unserer Folge an dieser Stelle gehört. Führt unsere Liste eine Folge nur englisch, lässt sich
 * ihr Titel nicht vergleichen; sie gilt, außer sie grenzt an eine fremde Stelle (Unicorn Academy: Folge 1–3 heißen „CoComelon zum Mitsingen“).
 */
export function fremdeStellen(ohneTreffer: readonly BlockMeldung[], versatz: number, liste: readonly UnsereFolge[]): Set<number> {
  const jeNummer = new Map(liste.map((f) => [f.nr, f]))
  const allerwelt = allerweltswoerter(liste)
  const vergleiche = (m: BlockMeldung): Vergleich => {
    const unsere = jeNummer.get(m.pos + versatz)
    if (!unsere) return 'fremd'
    if (!unsere.de || unsere.de === unsere.en || !traegt(folgentitelKern(unsere.de))) return 'nicht vergleichbar'
    const eigene = woerter(unsere.de).filter((w) => !allerwelt.has(w))
    return woerter(m.titel ?? '').some((w) => !allerwelt.has(w) && eigene.some((e) => verwandt(w, e))) ? 'passt' : 'fremd'
  }
  const urteil = new Map(ohneTreffer.map((m) => [m.pos, vergleiche(m)]))
  const fremd = [...urteil].filter(([, v]) => v === 'fremd').map(([pos]) => pos)
  const aus = new Set(fremd)
  for (const pos of fremd) {
    for (const schritt of [-1, 1]) for (let p = pos + schritt; urteil.get(p) === 'nicht vergleichbar'; p += schritt) aus.add(p)
  }
  return aus
}
