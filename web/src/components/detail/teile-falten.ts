import type { StreamLink } from '@shared/types.ts'
import { seitenKern } from '@shared/adresse-kern.ts'
import { dubAbdeckung, zusammengefasst } from '@shared/dub-grenze.ts'

export type Folgen = { from: number; to: number }[]

/** Ab so vielen Teilen eines Anbieters steht zuerst die Zeile mit allen Folgen (02.01.2027, Naruto Shippuden: 20 Seiten bei Prime). */
const AB_TEILEN = 4

/** Was ein Weg für die Zeile hergibt: seine Folgen und woran er sich von anderen unterscheidet (Zugang, Kanal, Sprache). */
export interface TeilAngabe {
  folgen: Folgen
  gruppe: string
}

/** Eine Zeile der eingeklappten Teile: alle Folgen einer Gruppe; `weg` ist ihr erster Weg (er nennt Zugang und Sprache). */
export interface TeilZeile<W> {
  weg: W
  folgen: Folgen
  /** Wie viele Seiten des Anbieters darin stecken. */
  anzahl: number
}

/** Die Folgen, die ein Weg als Teil nennt: seine belegten deutschen, sonst sein Ausschnitt. Sind darunter Folgen ohne deutschen Ton, keine: Der Weg zeigt das selbst. */
export function teilFolgen(s: Pick<StreamLink, 'dubRanges' | 'teilBereich'>): Folgen | undefined {
  if (s.dubRanges?.length) return s.dubRanges.every((r) => r.dub) ? s.dubRanges : undefined
  return s.teilBereich && [{ from: s.teilBereich.von, to: s.teilBereich.bis }]
}

type Angebot = Partial<Pick<StreamLink, 'zugang' | 'kanal' | 'url'>> & { platform?: string }

/**
 * Führt der Anbieter den Titel im selben Angebot (Kauf, Kanal) auf einer anderen Seite nur in Teilen? Dann gehört die Folgenzahl des Titels nicht an
 * eine Seite ohne Bereich (Naruto Shippuden: „≈ 500 Fg.“ an einer von 19 Prime-Seiten).
 */
export function nebenTeilen(s: Angebot, wege: readonly StreamLink[] | undefined, folgen: number | undefined): boolean {
  const angebot = (w: Angebot): string => [w.platform, w.zugang === 'kauf', w.kanal?.toLowerCase()].join('|')
  return Boolean(s.url) && (wege ?? []).some((w) => w.dub === true && angebot(w) === angebot(s) && seitenKern(w.url) !== seitenKern(s.url!) && !dubAbdeckung(w.dubRanges, folgen).vollstaendig)
}

const enthaelt = (aussen: Folgen, innen: Folgen): boolean => innen.every((i) => aussen.some((a) => a.from <= i.from && i.to <= a.to))

function zeilenAus<W>(teile: readonly W[][], lies: (weg: W) => TeilAngabe | undefined): TeilZeile<W>[] {
  const je = new Map<string, { weg: W; folgen: Folgen; seiten: Set<W[]> }>()
  for (const seite of teile) {
    for (const weg of seite) {
      const { gruppe, folgen } = lies(weg)!
      const z = je.get(gruppe) ?? { weg, folgen: [], seiten: new Set() }
      z.folgen.push(...folgen)
      z.seiten.add(seite)
      je.set(gruppe, z)
    }
  }
  return [...je.values()].map(({ weg, folgen, seiten }) => ({ weg, folgen: zusammengefasst(folgen), anzahl: seiten.size }))
}

/**
 * **Viele Teile eines Anbieters klappen ein** (02.01.2027): Jede Seite, die nur einen Teil der Folgen führt, kommt unter eine Zeile mit allen Folgen.
 * Folgen, die keine Seite nennt, fehlen auch in der Zeile, und je Zugang, Kanal und Sprache steht eine eigene.
 *
 * Alles andere bleibt sichtbar (`rest`): eine Seite ohne Folgenangabe oder mit eigenem Hinweis, Termin oder Knopf (`lies` gibt dort `undefined`) und
 * eine Seite, die schon alles führt. `undefined` heißt nicht einklappen: weniger als vier Teile, oder die Zeilen wären kaum weniger als die Teile.
 */
export function falteTeile<W>(seiten: W[][], lies: (weg: W) => TeilAngabe | undefined): { teile: W[][]; rest: W[][]; zeilen: TeilZeile<W>[] } | undefined {
  const folgenVon = (seite: W[]): Folgen => zusammengefasst(seite.flatMap((w) => lies(w)!.folgen))
  const mitFolgen = seiten.filter((seite) => seite.every(lies))
  const alle = zusammengefasst(mitFolgen.flatMap(folgenVon))
  const teile = mitFolgen.filter((seite) => !enthaelt(folgenVon(seite), alle))
  if (teile.length < AB_TEILEN) return undefined
  const zeilen = zeilenAus(teile, lies)
  return zeilen.length * 2 > teile.length ? undefined : { teile, rest: seiten.filter((s) => !teile.includes(s)), zeilen }
}
