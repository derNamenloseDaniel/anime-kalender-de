/* Dateien, die nur das Panel liest: nicht in `data.ts`, damit sie nicht im Start liegen. */
import type { GeschichteEintrag, Geschichten } from '@shared/types.ts'
import { loadJson } from './data.ts'
import { gemerkt } from './lade-neuversuch.ts'

let kinoZuletztPromise: Promise<Record<number, string>> | undefined

/** Monat (`JJJJ-MM`) des letzten deutschen Kinostarts eines Films — eine kleine Datei, erst geladen, wenn ein Film offen ist. */
export function loadKinoZuletzt(titleId: number): Promise<string | undefined> {
  kinoZuletztPromise ??= loadJson<Record<number, string>>('kino-zuletzt.json').catch(() => ({}))
  return kinoZuletztPromise.then((monate) => monate[titleId])
}

/** Belegte Geschichte eines Titels (`geschichte.json`, Issue 7938): eine kleine Datei, erst geladen, wenn ein Panel offen ist. */
export function loadGeschichte(titleId: number): Promise<GeschichteEintrag[]> {
  return gemerkt('geschichte', () => loadJson<Geschichten>('geschichte.json'), (): Geschichten => ({})).then((alle) => alle[titleId] ?? [])
}
