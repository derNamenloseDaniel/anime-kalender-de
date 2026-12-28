/**
 * Was eine Eingabe außer dem Namen noch sagt („deutsch“, „Staffel 2“, „Film“), und unter welchen Kürzeln ein Name bekannt ist (28.12.2026).
 * Wortlisten kommen aus `woerter()`: klein geschrieben, ohne Umlautpunkte.
 */
import { FUELLWOERTER, woerter } from './such-text.ts'

/** Wörter, die auf dieser Seite für jeden Titel gelten. Sie schränken nichts ein. */
const NEBENSACHE = new Set(['deutsch', 'deutsche', 'deutscher', 'german', 'ger', 'dub', 'dubbed', 'synchro', 'synchronisation', 'synchronisiert', 'anime', 'serie', 'stream', 'streams', 'streamen', 'streaming'])
const FILM_WORT = new Set(['film', 'filme', 'movie', 'movies'])
const STAFFEL_WORT = /^(season|staffel|saison)$/
const ZAHL_WORT = /^\d{1,2}(st|nd|rd|th)?$/
/** Die Zahl hinter diesen Wörtern zählt etwas anderes als Staffeln („Teil 2“, „Movie 2“). */
const ANDERE_ZAEHLUNG = /^(teil|part|cour|film|movie|folge|episode|ep|ova|special|specials|box|vol|volume|band|no|nr)$/
const ROEMISCH: Record<string, number> = { ii: 2, iii: 3, iv: 4, vi: 6 }

/** Eine Eingabe, zerlegt in den Namen (`rest`) und das, was daneben steht. */
export interface Zusatz {
  rest: string[]
  /** Die gesuchte Staffel; `blosseZahl`, wenn nur „2“ statt „Staffel 2“ dasteht: Dann kann die Zahl auch zum Namen gehören. */
  staffel?: number
  blosseZahl?: boolean
  film: boolean
}

/** Stellen der Staffelangabe („season 2“, „staffel 3“, „2. staffel“) und ihre Nummer. */
function staffelAngabe(w: string[]): { weg: Set<number>; nr?: number } {
  const weg = new Set<number>()
  let nr: number | undefined
  w.forEach((x, i) => {
    if (!STAFFEL_WORT.test(x)) return
    const j = [i + 1, i - 1].find((k) => ZAHL_WORT.test(w[k] ?? ''))
    if (j === undefined) return
    weg.add(i).add(j)
    nr = parseInt(w[j]!, 10)
  })
  return { weg, nr }
}

/** Zerlegt die Eingabe; `undefined`, wenn sie nur aus einem Namen besteht. Bleibt vom Namen nichts übrig, ist `rest` leer. */
export function zerlegeEingabe(w: string[]): Zusatz | undefined {
  const { weg, nr } = staffelAngabe(w)
  const film = w.some((x) => FILM_WORT.has(x))
  const rest = w.filter((x, i) => !weg.has(i) && !NEBENSACHE.has(x) && !FILM_WORT.has(x))
  const letzte = rest.at(-1) ?? ''
  /* Das Wort vor der Zahl entscheidet, was sie zählt. */
  const davor = w[w.lastIndexOf(letzte) - 1] ?? ''
  if (nr === undefined && rest.length > 1 && /^([2-9]|[1-9]\d)$/.test(letzte) && !ANDERE_ZAEHLUNG.test(davor)) {
    return { rest: rest.slice(0, -1), staffel: Number(letzte), blosseZahl: true, film }
  }
  return rest.length < w.length ? { rest, staffel: nr, film } : undefined
}

/** Formate, die eine Staffel sind; Zugaben und Filme derselben Staffel stehen dahinter. */
const STAFFEL_FORMAT = /^(TV|TV_SHORT|ONA)$/

/** Ist dieser Name eine Staffel `nr`: „Season 2“, „2. Staffel“, bei Serien auch eine Zahl am Ende („One Punch Man 2“, „Overlord IV“)? */
function nenntStaffel(name: string[], nr: number, serie: boolean): boolean {
  const angabe = staffelAngabe(name).nr
  if (angabe !== undefined) return angabe === nr
  const letzte = name.at(-1) ?? ''
  if (!serie || name.length < 2 || ANDERE_ZAEHLUNG.test(name.at(-2)!)) return false
  return (ROEMISCH[letzte] ?? (ZAHL_WORT.test(letzte) ? parseInt(letzte, 10) : undefined)) === nr
}

/**
 * Wie gut ein Treffer zu Staffel und Film der Eingabe passt, 0 am besten; `undefined`, wenn nichts dafür spricht. Alle Wortlisten ohne Füllwörter.
 * 0 ein Name ist genau die Eingabe · 1 bis 3 Staffel oder Film stimmt, und ein Name beginnt mit der Eingabe, trägt alle Wörter oder keines davon ·
 * 4 der Name trägt die Wörter, aber das Format passt nicht · 5 Zugabe der richtigen Staffel.
 */
export function passtZusatz(z: Zusatz, eingabe: string[], namen: string[][], format = 'TV'): number | undefined {
  const ganz = eingabe.join(' ')
  const saetze = namen.map((n) => n.join(' '))
  if (saetze.includes(ganz)) return 0
  const serie = STAFFEL_FORMAT.test(format)
  const merkmal = (!z.film || format === 'MOVIE') && (z.staffel === undefined || namen.some((n) => nenntStaffel(n, z.staffel!, serie)))
  const beginnt = saetze.some((n) => n.startsWith(`${ganz} `))
  const traegt = beginnt || namen.some((n) => eingabe.every((w) => (z.rest.includes(w) ? n.some((x) => x.startsWith(w)) : n.includes(w))))
  /* „Pokémon 2“ ist ein Film: Dort gehört die Zahl zum Namen. */
  if (z.blosseZahl && beginnt) return 1
  if (merkmal && (z.film || serie)) return beginnt ? 1 : traegt ? 2 : 3
  /* Bei „Staffel 2“ genügt es nicht, dass „Staffel“ und „2“ irgendwo stehen („Finale Staffel, Teil 2“). */
  if (traegt && (z.film || z.blosseZahl)) return 4
  return merkmal ? 5 : undefined
}

/** Die Treffer, zu denen Staffel oder Film passt, die passendsten zuerst (`passtZusatz`), sonst in ihrer Reihenfolge. */
export function waehleNachZusatz<T, E extends { item: T }>(werk: E[], alle: string[], zusatz: Zusatz, titel: (item: T) => string[], format?: (item: T) => string | undefined): E[] {
  const ohneFuell = (w: string[]) => w.filter((x) => !FUELLWOERTER.has(x))
  const eingabe = ohneFuell(alle)
  const stufen: E[][] = []
  for (const t of werk) {
    const stufe = passtZusatz(zusatz, eingabe, titel(t.item).map((n) => ohneFuell(woerter(n))), format?.(t.item))
    if (stufe !== undefined) (stufen[stufe] ??= []).push(t)
  }
  return stufen.flat()
}

/** Trägt ein Titel auch das Nebenwort im sichtbaren Namen („The Walking Dead Anime Series“), steht er vorn. */
export function woertlichZuerst<T, E extends { item: T }>(werk: E[], alle: string[], name?: (item: T) => string): E[] {
  if (!name) return werk
  const woertlich = new Set(werk.filter((t) => {
    const da = woerter(name(t.item))
    return alle.every((w) => da.includes(w))
  }))
  return woertlich.size ? [...woertlich, ...werk.filter((t) => !woertlich.has(t))] : werk
}

/** Kürzel, die nicht aus den Anfangsbuchstaben entstehen oder mehrere Namen träfen. */
export const KUERZEL_VON_HAND: Record<string, string> = { csm: 'chainsaw man', bc: 'black clover', ds: 'demon slayer', ygo: 'yu gi oh', tg: 'tokyo ghoul', sds: 'seven deadly sins' }
/** Hier endet der Werkname: Staffel, Teil und Film gehören nicht ins Kürzel. */
const NAMENSENDE = /^(season|staffel|teil|part|cour|movie|film|ova|\d+)$/
export const KUERZEL_WORT = /^\p{L}{2,5}$/u

interface Kuerzel {
  kurz: string
  /** Der Namensteil im Original, aus dem das Kürzel stammt. */
  teil: string
}

const kuerzelMerker = new Map<string, Kuerzel[]>()
const KUERZEL_MAX = 150_000

/** Die Kürzel eines Namens, je Namensteil: „Demon Slayer: Kimetsu no Yaiba“ → ds, kny. */
export function kuerzelVon(name: string): Kuerzel[] {
  const gemerkt = kuerzelMerker.get(name)
  if (gemerkt) return gemerkt
  const raus: Kuerzel[] = []
  for (const teil of name.split(/:\s|\s[-–—]|[-–—]\s|[()]/)) {
    /* „Spy × Family“ wird „SxF“ gekürzt, das Malzeichen ist dort ein Wort. */
    const w = woerter(teil.replace(/['’]/g, '').replace(/×/g, ' x '))
    const ende = w.findIndex((x, i) => i > 0 && NAMENSENDE.test(x))
    const kern = ende < 0 ? w : w.slice(0, ende)
    const ohneArtikel = /^(the|der|die|das)$/.test(kern[0] ?? '') ? kern.slice(1) : kern
    for (const k of new Set([kern, ohneArtikel])) {
      const kurz = k.map((x) => x[0]).join('')
      if (kurz.length > 1 && !KUERZEL_VON_HAND[kurz]) raus.push({ kurz, teil: teil.trim() })
    }
    for (const [kurz, lang] of Object.entries(KUERZEL_VON_HAND)) if (ohneArtikel.join(' ') === lang) raus.push({ kurz, teil: teil.trim() })
  }
  if (kuerzelMerker.size >= KUERZEL_MAX) kuerzelMerker.clear()
  kuerzelMerker.set(name, raus)
  return raus
}

/** Der kürzeste Name, den dieses Suchwort abkürzt („mha“ → „My Hero Academia“). */
export function kuerzelStelle(namen: string[], suchwort: string): { name: string; teil: string } | undefined {
  if (!KUERZEL_WORT.test(suchwort)) return undefined
  let beste: { name: string; teil: string } | undefined
  for (const name of namen) {
    if (beste && beste.name.length <= name.length) continue
    const treffer = kuerzelVon(name).find((k) => k.kurz === suchwort)
    if (treffer) beste = { name, teil: treffer.teil }
  }
  return beste
}
