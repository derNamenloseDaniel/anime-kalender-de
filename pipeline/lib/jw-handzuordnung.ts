/**
 * **Handweg: eine JustWatch-Seite fest einem Titel zuordnen** (30.11.2026, `data/jw-zuordnung-von-hand.json`). Der Abruf ordnet sonst nur über die TMDB-Kennung zu;
 * führt JustWatch dasselbe Werk unter einer anderen Kennung (Stilles Wasser: unsere 111834, JustWatch 290164) oder ganz ohne, bleibt der Titel `jw-mehrdeutig`.
 * Ein Eintrag hier gilt für genau diese Seite (`jwId`): der Abruf fragt über `jwPfad` nach, nimmt den Knoten nur bei gleicher `jwId` und schreibt den Befund wie bei einem
 * TMDB-Treffer (Kennung = unsere). Die Gegenliste „anderes Werk“ steht in `ohne-weg-andere-werke.ts`; ein Titel steht nie auf beiden.
 */
import { readJson } from './util.ts'
import type { AndereWerke } from './ohne-weg-andere-werke.ts'

export interface HandZuordnung {
  anilistId: number
  /** JustWatch-Kennung der Seite (`ts…`/`tm…`), muss der Knoten zum Pfad tragen. */
  jwId: string
  jwPfad: string
  /** Woran das dasselbe Werk ist (Jahr, Typ, Folgenzahl, Quelle). */
  grund: string
  geprueftAm: string
}

/** Die Handliste; liegt hier und nicht im Abruf, weil `check-workflows` jedes `data/…`-Literal in einer schreibenden Datei als Schreibziel zählt. */
export const ladeHandzuordnung = (): HandZuordnung[] => readJson('data/jw-zuordnung-von-hand.json', [])

export const handNachTitel = (liste: readonly HandZuordnung[]): ReadonlyMap<number, HandZuordnung> => new Map(liste.map((e) => [e.anilistId, e]))

/** Der Titel kommt vor der Frist dran, solange sein Befund die Handseite noch nicht trägt (kein Befund, ohne Treffer oder andere `jwId`). */
export function handFaellig(vorher: { jwId?: string; ohneTreffer?: boolean } | undefined, hand: HandZuordnung | undefined): boolean {
  return !!hand && (!vorher || !!vorher.ohneTreffer || vorher.jwId !== hand.jwId)
}

const PFAD = /^\/de\/(Serie|Film)\/\S+$/
const KENNUNG = /^t[sm]\d+$/
const TAG = /^\d{4}-\d{2}-\d{2}$/

/** Fehler der Handliste, je Zeile ein Satz: Felder, Format, doppelte Titel oder Seiten, unbekannter Titel, Widerspruch zur Liste „anderes Werk“. */
export function pruefeHandliste(liste: readonly HandZuordnung[], titelIds: ReadonlySet<number>, andere: readonly AndereWerke[]): { anilistId: number; text: string }[] {
  const fehler: { anilistId: number; text: string }[] = []
  const merke = (e: HandZuordnung, text: string) => fehler.push({ anilistId: e.anilistId, text: `Titel ${e.anilistId}: ${text}` })
  const titel = new Set<number>()
  const seiten = new Set<string>()
  for (const e of liste) {
    if (!KENNUNG.test(e.jwId ?? '')) merke(e, `jwId „${e.jwId}“ ist keine JustWatch-Kennung (ts… oder tm…)`)
    if (!PFAD.test(e.jwPfad ?? '')) merke(e, `jwPfad „${e.jwPfad}“ ist keine deutsche JustWatch-Adresse (/de/Serie/… oder /de/Film/…)`)
    if (!(e.grund ?? '').trim()) merke(e, 'grund fehlt')
    if (!TAG.test(e.geprueftAm ?? '')) merke(e, `geprueftAm „${e.geprueftAm}“ ist kein Tag`)
    if (!titelIds.has(e.anilistId)) merke(e, 'kein Titel dieser Kennung im Bestand')
    if (titel.has(e.anilistId)) merke(e, 'zweimal in der Liste')
    if (seiten.has(e.jwId)) merke(e, `JustWatch-Seite ${e.jwId} steht schon bei einem anderen Titel`)
    if (andere.some((a) => a.anilistId === e.anilistId)) merke(e, 'steht auch als „anderes Werk“ in der Gegenliste')
    titel.add(e.anilistId)
    seiten.add(e.jwId)
  }
  return fehler
}
