/**
 * **Zwei Teile einer Reihe zeigen nie denselben Namen** (28.12.2026: „Frieren: Nach dem Ende der Reise“ stand für Staffel 1 und 2, in 45 Reihen des
 * Hauptbestands so). Der belegte deutsche Titel bleibt, wie er ist; was die Teile unterscheidet, steht als `namensZusatz` daneben, und `anzeigeName` hängt es an.
 *
 * Der Zusatz ist abgelesen, nie gezählt: Staffel, Teil, Nummer oder Untertitel aus dem englischen oder japanischen Namen, sonst das Startjahr. Eigenständige
 * Werke mit demselben Namen (Baki 2001 und 2018) nennen darin keine Staffel und bekommen so das Jahr. Der früheste Teil behält seinen Namen, wenn alle
 * übrigen einen eigenen Zusatz haben.
 */
import { FORMAT_DE } from '../../shared/mappings.ts'
import { staffelZusatz, zusatzTrenner } from '../../shared/staffel-zusatz.ts'
import { anzeigeName, eindeutschenStaffel, grundName, jahrZumSortieren } from '../../shared/titles.ts'
import type { Release, Title } from '../../shared/types.ts'

export type Reihenteil = Pick<Title, 'id' | 'titleDe' | 'titleEn' | 'titleRomaji' | 'format' | 'jpYear' | 'jpStart' | 'franchiseId' | 'namensZusatz'>

const kern = (name: string): string => name.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const originale = (t: Reihenteil): string[] => [t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))
const jahrVon = (t: Reihenteil): number | undefined => t.jpYear || Number(t.jpStart?.slice(0, 4)) || undefined

/** „Staffel 2“, „Staffel 2 - Teil 2“, „Teil B“ am Ende des Originalnamens; was der deutsche Name schon sagt, fällt weg. */
function staffelAus(original: string, name: string): string | undefined {
  const buchstabe = /\bPart ([A-Z])\)?$/.exec(original)?.[1]
  const zusatz = buchstabe ? `Teil ${buchstabe}` : staffelZusatz(eindeutschenStaffel(original)).zusatz.replace(/[()]/g, '')
  const schon = staffelZusatz(name).zusatz
  const rest = schon && zusatz.startsWith(schon) ? zusatz.slice(schon.length).replace(/^ - /, '') : zusatz
  return rest ? `${zusatzTrenner(name)}${rest}` : undefined
}

/** „Tokyo Ghoul:re 2“ neben „Tokyo Ghoul:re“: die Nummer, wie der Originalname sie schreibt. */
function nummerAus(original: string, name: string): string | undefined {
  const m = /^(.+) (\d{1,2})$/.exec(original)
  return m && kern(m[1]!) === kern(name) ? ` ${m[2]}` : undefined
}

/** „The Conflict“ aus „BLEACH: Thousand-Year Blood War - The Conflict“: nur, wenn davor genau unser Name steht. */
function untertitelAus(original: string, name: string): string | undefined {
  for (const m of original.matchAll(/(?::| [-–—]) /g)) {
    if (kern(original.slice(0, m.index)) === kern(name)) return `${zusatzTrenner(name)}${eindeutschenStaffel(original.slice(m.index + m[0].length))}`
  }
  return undefined
}

/** Der Zusatz, den ein Originalname selbst nennt; die Staffel geht dem Untertitel vor („Sonic X Season 2“ vor „The Metarex Saga“). */
function benannt(t: Reihenteil): string | undefined {
  for (const lies of [staffelAus, nummerAus, untertitelAus])
    for (const original of originale(t)) {
      const zusatz = lies(original, grundName(t))
      if (zusatz) return zusatz
    }
  return undefined
}

type Stufe = (t: Reihenteil) => string | undefined

/** Wo kein Originalname eine Staffel nennt: Jahr, bei gleichem Jahr mit Format, zuletzt der Untertitel oder der ganze Originalname. */
const STUFEN: readonly Stufe[] = [
  (t) => (jahrVon(t) ? ` (${jahrVon(t)})` : undefined),
  (t) => (jahrVon(t) && t.format ? ` (${FORMAT_DE[t.format] ?? t.format}, ${jahrVon(t)})` : undefined),
  (t) => {
    const original = originale(t)[0]
    return original && `${zusatzTrenner(grundName(t))}${original.split(': ').at(-1)}`
  },
]

const mitZusatz = (t: Reihenteil, zusatz: string): string => `${grundName(t)}${zusatz}`.toLowerCase()

/** Nimmt aus `offen`, wer auf dieser Stufe einen Namen bekommt, den in der Reihe sonst keiner trägt, und gibt die übrigen zurück. */
function vergib(offen: Reihenteil[], stufe: Stufe, besetzt: Set<string>, vergeben: Map<number, string>): Reihenteil[] {
  const vorschlaege = offen.flatMap((t) => {
    const zusatz = stufe(t)
    return zusatz ? [{ t, zusatz, name: mitZusatz(t, zusatz) }] : []
  })
  const klar = vorschlaege.filter((v) => !besetzt.has(v.name) && vorschlaege.filter((x) => x.name === v.name).length === 1)
  for (const v of klar) {
    vergeben.set(v.t.id, v.zusatz)
    besetzt.add(v.name)
  }
  return offen.filter((t) => !vergeben.has(t.id))
}

/** Teile mit demselben Namen → Zusatz je Kennung; wer keinen braucht oder keinen belegten hat, fehlt. */
function zusaetzeDerGleichnamigen(teile: Reihenteil[], besetzt: Set<string>): Map<number, string> {
  const vergeben = new Map<number, string>()
  let offen = vergib(teile, benannt, besetzt, vergeben)
  const start = (t: Reihenteil): number => jahrZumSortieren(jahrVon(t))
  if (offen.length === 1 && teile.every((t) => start(t) >= start(offen[0]!))) return vergeben
  for (const stufe of STUFEN) offen = vergib(offen, stufe, besetzt, vergeben)
  return vergeben
}

function gruppiere<T, K>(liste: Iterable<T>, schluessel: (x: T) => K): Map<K, T[]> {
  const gruppen = new Map<K, T[]>()
  for (const x of liste) {
    const gruppe = gruppen.get(schluessel(x))
    if (gruppe) gruppe.push(x)
    else gruppen.set(schluessel(x), [x])
  }
  return gruppen
}

/** Je Reihe die Teile unter demselben Namen (Groß- und Kleinschreibung zählt nicht), mindestens zwei, dazu alle Namen der Reihe. */
function gleichnamige<T extends Reihenteil>(titel: Iterable<T>, name: (t: T) => string): { teile: T[]; namen: Set<string> }[] {
  return [...gruppiere(titel, (t) => t.franchiseId ?? t.id).values()].flatMap((reihe) => {
    const jeName = gruppiere(reihe, (t) => name(t).toLowerCase())
    const namen = new Set(jeName.keys())
    return [...jeName.values()].filter((g) => g.length > 1).map((teile) => ({ teile, namen }))
  })
}

/** Der Zusatz je Titel, über alle Dateien des Bestands zusammen gerechnet: Ein Teil ohne Synchro trägt oft denselben Namen wie einer mit. */
export function namensZusaetze(titel: Iterable<Reihenteil>): Map<number, string> {
  return new Map(gleichnamige(titel, grundName).flatMap((g) => [...zusaetzeDerGleichnamigen(g.teile, g.namen)]))
}

/** Teile einer Reihe, die trotz Zusatz gleich heißen (Soll: keine). */
export const gleicheAnzeige = <T extends Reihenteil>(titel: Iterable<T>): T[][] => gleichnamige(titel, anzeigeName).map((g) => g.teile)

/**
 * Der Name eines Termins, wie er im Kalender steht: Beginnt er mit dem Namen des Titels und nennt danach selbst keinen Teil, kommt der Zusatz dazwischen
 * („Fate/Zero – Vol. 1“ → „Fate/Zero: Staffel 2 – Vol. 1“). `undefined`: Der Name aus der Quelle reicht.
 */
export function terminAnzeige(name: Release['name'], t: Reihenteil): string | undefined {
  const grund = grundName(t)
  const voll = eindeutschenStaffel(name)
  if (!t.namensZusatz || !voll.toLowerCase().startsWith(grund.toLowerCase())) return undefined
  const rest = voll.slice(grund.length)
  if (rest && !/^(?: [-–—(]|:)/.test(rest)) return undefined
  return /staffel|teil \d|\(\d{4}\)/i.test(rest) || kern(rest).startsWith(kern(t.namensZusatz)) ? undefined : `${grund}${t.namensZusatz}${rest}`
}
