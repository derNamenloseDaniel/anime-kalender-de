/**
 * Pendeln des Bestandsbaus: Wechseln aufeinanderfolgende Historie-Zeilen zwischen genau zwei Ständen (18./19.10.2026: 18 Zeilen
 * zwischen 1999 und 2036 Urteilen), ist das EIN Befund und nicht ein Verlust/Gewinn je Zeile. Endet das Pendeln, zählt nur der
 * Netto-Unterschied gegen den Stand vor dem Pendeln.
 */
import { findeAuffaelliges, type Kennzahlen } from './bestand-delta.ts'
import { kuerzeZeilen } from './bestand-betroffen.ts'
import { offeneVerluste, zurueckAb, type HistorieZeile } from './historie-zeilen.ts'
import { jetztUmgeleitet } from './bestand-verschoben.ts'

export interface Pendel {
  /** Erste und letzte Zeile des Pendelns (Indizes in der Zeilenliste). */
  von: number
  bis: number
  /** Übergänge zwischen den Zeilen von `von` bis `bis`. */
  wechsel: number
  /** Index der Zeile vor dem Pendeln, -1 am Dateianfang. */
  davor: number
}

export type Ereignis =
  | { art: 'zeile'; zeile: HistorieZeile; auffaellig: string[]; erklaert: string[]; netto: boolean }
  | { art: 'pendel'; pendel: Pendel; text: string; laufend: boolean; zeitpunkt: string }

const zahl = (z: HistorieZeile, feld: string) => String(z[feld] ?? '?')
const standText = (z: HistorieZeile) => `${zahl(z, 'mitUrteil')} Urteile, ${zahl(z, 'titelMitSynchro')} Titel mit Synchro`

/** Urteile, die so nah beieinander liegen, gelten als derselbe Stand: Im echten Pendeln (18.10.) wanderten beide Stände um 1–3 Urteile, die Schwingung maß 37. */
export const TOLERANZ = 5
const nah = (a: number, b: number) => Math.abs(a - b) <= TOLERANZ

/** Läufe von mindestens drei Zeilen A,B,A,B…, in denen jede Zeile (bis auf die Toleranz) den Stand der übernächsten wiederholt und sich vom Nachbarn abhebt.
 * Beide Stände bleiben innerhalb der Toleranz ihres Anfangsstands; wandern sie weiter (je Zyklus -5), ist das eine Drift, kein Pendeln. */
export function findePendel(zeilen: HistorieZeile[]): Pendel[] {
  const k = zeilen.map((z) => Number(z.mitUrteil))
  const kehrtZurueck = (n: number) => nah(k[n], k[n - 2]) && !nah(k[n], k[n - 1])
  const gefunden: Pendel[] = []
  let i = 2
  while (i < zeilen.length) {
    if (!kehrtZurueck(i)) {
      i++
      continue
    }
    const von = i - 2
    let bis = i
    const amAnfang = (n: number) => nah(k[n], k[von + ((n - von) % 2)])
    while (bis + 1 < zeilen.length && kehrtZurueck(bis + 1) && amAnfang(bis + 1)) bis++
    gefunden.push({ von, bis, wechsel: bis - von, davor: von - 1 })
    i = bis + 3
  }
  return gefunden
}

const kz = (z: HistorieZeile) => z as unknown as Kennzahlen
const strs = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : [])
const uhr = (iso: unknown) => new Date(String(iso)).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

/** Teilpendel, die lückenlos aneinanderstoßen (langsame Drift: die Stände wandern je Zyklus weiter), bilden eine Kette; zurück bis zu ihrem ersten Glied. */
function kette(pendel: Pendel[], p: Pendel): Pendel[] {
  const glieder = [p]
  for (let q = pendel.find((x) => x.bis === p.von - 1); q; q = pendel.find((x) => x.bis === q.von - 1)) glieder.unshift(q)
  return glieder
}

/** Gesamtverlust der Kette (nur bei mindestens zwei Teilpendeln und bekanntem Stand davor): Urteile vor der Kette gegen die Zeile nach ihrem Ende. */
function kettenText(zeilen: HistorieZeile[], glieder: Pendel[], ende: Pendel): string {
  const davor = glieder[0].davor
  if (glieder.length < 2 || davor < 0) return ''
  const von = Number(zeilen[davor].mitUrteil)
  const nach = Number(zeilen[Math.min(ende.bis + 1, zeilen.length - 1)].mitUrteil)
  const d = nach - von
  return `; Kette aus ${glieder.length} Teilpendeln seit ${uhr(zeilen[glieder[0].von].zeitpunkt)}: ${von} -> ${nach} Urteile (${d > 0 ? '+' : ''}${d}) gegen den Stand davor`
}

function pendelText(zeilen: HistorieZeile[], p: Pendel, laufend: boolean, glieder: Pendel[]): string {
  const zwischen = `zwischen ${standText(zeilen[p.von])} und ${standText(zeilen[p.von + 1])} (${p.wechsel} Wechsel)`
  const kopf = laufend ? `pendelt seit ${uhr(zeilen[p.von].zeitpunkt)} ${zwischen}` : `pendelte von ${uhr(zeilen[p.von].zeitpunkt)} bis ${uhr(zeilen[p.bis].zeitpunkt)} ${zwischen}`
  return kopf + kettenText(zeilen, glieder, p)
}

const ZAHLENFELDER = ['termine', 'verweise', 'mitUrteil', 'titel', 'titelMitSynchro']
const jeAnbieter = (z: HistorieZeile) => (z.jeAnbieter ?? {}) as Record<string, number>

/**
 * Streng: Jedes Feld, das `findeAuffaelliges` melden kann (Titel, Titel mit Synchro, Termine, Verweise, Urteile und die Synchro-Belege je Anbieter),
 * erreicht oder übertrifft die Zahlen der Zeile vor dem Rückgang; die Toleranz von `findeAuffaelliges` gilt hier nicht. Ein Anbieter, den die spätere Zeile nicht mehr führt, zählt 0.
 */
function erreichtStand(z: HistorieZeile, davor: HistorieZeile): boolean {
  if (!ZAHLENFELDER.every((f) => Number(z[f]) >= Number(davor[f]))) return false
  return Object.entries(jeAnbieter(davor)).every(([anbieter, n]) => (jeAnbieter(z)[anbieter] ?? 0) >= n)
}

/**
 * Eine Zeile wie gespeichert. Hat eine spätere Zeile den Rückgang ausgeglichen (`erreichtStand` gegen die Zeile davor),
 * ist er kein Befund mehr und steht unter `erklaert`; besteht er (auch teilweise), bleibt der gespeicherte Text. Spätere Rückgänge hat jeweils ihre eigene Zeile.
 * Nennt die Zeile einzelne Verluste (`verloren`, seit 24.12.2026), müssen genau diese zurück sein: Andere Wege in gleicher Zahl gleichen
 * nichts aus. Ältere Zeilen kennen nur Zahlen. Der Ausgleich wird ohne `verschoben` und `gruende`
 * gerechnet (der Bau kennt sie nur im Moment der Zeile); das ist konservativ, denn begründete Abgänge zählen nicht als Ausgleich und verlangen den vollen Stand.
 */
function gespeicherteZeile(zeilen: HistorieZeile[], i: number): Ereignis {
  const auffaellig = strs(zeilen[i].auffaellig)
  const erklaert = strs(zeilen[i].erklaert)
  const ab = auffaellig.length && i > 0 ? zurueckAb(zeilen, i) : -1
  const ausgleich = ab > 0 ? zeilen.slice(ab).find((z) => erreichtStand(z, zeilen[i - 1])) : undefined
  if (!ausgleich) return { art: 'zeile', zeile: zeilen[i], auffaellig, erklaert, netto: false }
  const spaeter = auffaellig.map((a) => `später ausgeglichen (Stand ${uhr(ausgleich.zeitpunkt)} gegen Stand davor ohne Verlust): ${a}`)
  return { art: 'zeile', zeile: zeilen[i], auffaellig: [], erklaert: [...erklaert, ...spaeter], netto: false }
}

/**
 * „N Titel weniger“, deren fehlende Kennungen (`titelWeg`) `kennungen` inzwischen per `zuAk` umleitet, sind gewollt zusammengelegt: Der Bestandsbau
 * kennt `zuAk` erst im Folge-PR (docs/wissen/datensatz.md), die Zeile blieb deshalb unerklärt. Nie mehr erklärt, als die Zeile als „weniger“ meldet;
 * `titelWeg` enthält auch die Titel, die der Bau schon als zusammengelegt abzog (nur deren Anzahl steht in `erklaert`): Sie zählen nicht doppelt.
 */
export function mitNachtraeglichemZuAk(e: Ereignis, kennungen: number[][]): Ereignis {
  if (e.art !== 'zeile' || !Array.isArray(e.zeile.titelWeg)) return e
  const rest = e.auffaellig.findIndex((a) => /^\d+ Titel weniger$/.test(a))
  if (rest < 0) return e
  const schonErklaert = e.erklaert.reduce((n, t) => n + parseInt(/^(\d+) Titel zusammengelegt \(zuAk\)/.exec(t)?.[1] ?? '0', 10), 0)
  const umgeleitet = jetztUmgeleitet(e.zeile.titelWeg as number[], kennungen)
  const ids = umgeleitet.slice(0, Math.max(0, Math.min(parseInt(e.auffaellig[rest], 10), umgeleitet.length - schonErklaert)))
  if (!ids.length) return e
  const bleibt = parseInt(e.auffaellig[rest], 10) - ids.length
  const auffaellig = e.auffaellig.filter((_, i) => i !== rest)
  if (bleibt > 0) auffaellig.splice(rest, 0, `${bleibt} Titel weniger`)
  return { ...e, auffaellig, erklaert: [...e.erklaert, `${ids.length} Titel zusammengelegt (zuAk nachträglich eingetragen): ${ids.join(', ')}`] }
}

/** Die Zeile nach dem Pendeln gegen den Stand davor: Zähler netto, dazu jeder im Pendeln einzeln gemeldete Verlust, der nicht zurück ist. */
function nettoZeile(zeilen: HistorieZeile[], i: number, bezug: number): Ereignis {
  const b = findeAuffaelliges(kz(zeilen[i]), kz(zeilen[bezug]))
  const offen = offeneVerluste(zeilen.slice(bezug + 1, i + 1))
  if (offen.length) b.auffaellig.push(`${offen.length} seit dem Pendeln verlorene Wege oder Titel nicht zurück: ${kuerzeZeilen(offen).join('; ')}`)
  return { art: 'zeile', zeile: zeilen[i], auffaellig: b.auffaellig, erklaert: [...b.erklaert, 'Pendeln: Wege nicht einzeln verglichen, nur Zähler gegen den Stand davor'], netto: true }
}

/** Die Zeilen der Historie als Ereignisse: Pendeln als eines, die Zeile nach dem Pendeln netto gegen den Stand davor, alle anderen wie gespeichert; `kennungen` (data/kennungen.json) erklärt nachträglich umgeleitete Titel. */
export function ereignisse(zeilen: HistorieZeile[], kennungen: number[][] = []): Ereignis[] {
  const pendel = findePendel(zeilen)
  const aus: Ereignis[] = []
  let i = 0
  while (i < zeilen.length) {
    const p = pendel.find((x) => x.von === i)
    if (p) {
      const laufend = p.bis === zeilen.length - 1
      aus.push({ art: 'pendel', pendel: p, text: pendelText(zeilen, p, laufend, kette(pendel, p)), laufend, zeitpunkt: String(zeilen[p.bis].zeitpunkt) })
      i = p.bis + 1
      continue
    }
    const ende = pendel.find((x) => x.bis === i - 1)
    const bezug = ende ? kette(pendel, ende)[0].davor : -1
    aus.push(bezug >= 0 ? nettoZeile(zeilen, i, bezug) : mitNachtraeglichemZuAk(gespeicherteZeile(zeilen, i), kennungen))
    i++
  }
  return aus
}
