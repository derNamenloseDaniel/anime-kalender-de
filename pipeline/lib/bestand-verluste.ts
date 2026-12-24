/**
 * Jeder verlorene Weg einzeln, statt Zähler gegen Zähler (24.12.2026).
 *
 * Anlass: Am 22.12.2026 meldete die Delta-Wache „joyn: 2 Synchro-Belege weniger“, tatsächlich waren 12 Joyn-Wege weg und 12 andere
 * dazugekommen. Wer nur Summen vergleicht, verrechnet Verluste mit Gewinnen und fremde Protokolleinträge mit eigenen.
 *
 * Verloren ist ein Weg (Titel, Anbieter, Adresse samt Parameter, `derselbeWeg`), der `dub === true` trug und es jetzt nicht mehr tut. Er
 * bekommt genau eine Klasse, die erste passende aus `PRUEFUNGEN`. Eine Erklärung gilt nur, wenn Daten genau diesen Weg nennen. Alles andere ist
 * `unbelegt` und färbt die Wache rot, auch „Urteil jetzt offen“, eine Regeländerung ohne Eintrag oder ein alter Katalogstand.
 * Jede Klasse steht mit Zahl und Namen in der Ausgabe. Rein, ohne Dateizugriff; die Quellen kommen als Daten herein.
 *
 * `bestand-betroffen.ts` und `bestand-delta.ts` importieren dieses Modul nicht: Es zieht `js-yaml` mit, und `delta-pruefen.mjs` läuft ohne `npm ci`.
 */
import { diffDays } from '../../shared/time.ts'
import { anzeigeName } from '../../shared/titles.ts'
import type { StreamLink, Title } from '../../shared/types.ts'
import { istBeleg } from '../bau/beleg-art.ts'
import { derselbeWeg, kuerzeZeilen, wegKern } from './bestand-betroffen.ts'
import { kanalTitelSchluessel, type Teilbefunde } from './bestand-delta.ts'

export type Bestand = Pick<Title, 'id' | 'titleDe' | 'titleEn' | 'titleRomaji' | 'streams'>

/** So alt darf die Prüfung hinter einem Protokolleintrag am Tag der Entfernung höchstens sein (gesetzt, nicht gemessen). */
export const PROTOKOLL_HOECHSTENS_TAGE = 30

/** Ein Eintrag aus `data/verweise-entfernt.json` (`verweise` oder `belegWege`). */
export interface ProtokollEintrag {
  titleId: number
  plattform: string
  url: string
  grund?: string
  geprueftAm?: string | null
  entferntAm?: string | null
}

/** Was die Verluste erklären kann; jede Funktion bekommt genau einen Weg und nennt den Grund oder nichts. */
export interface Quellen {
  /** Jüngster Handbeleg für genau diese Adresse sagt Nein. */
  handNein: (titelId: number, anbieter: string, url: string) => string | undefined
  /** Seit der vorigen Zeile neu in `data/belege-entfernt.yaml` oder `data/wege-gewollt-entfernt.yaml`. */
  entzogen: (titelId: number, url: string) => string | undefined
  /** Linkprüfung 404/region, keine jüngere Handprüfung. */
  linkTot: (titelId: number, anbieter: string, url: string) => string | undefined
  /** `kanalTitelSchluessel()` der Titel, deren Ja nur Amazons Sprachangabe war. */
  kanal: ReadonlySet<string>
  protokoll: readonly ProtokollEintrag[]
  /** Tag der vorigen Historie-Zeile: ältere Protokolleinträge erklären nichts Neues. */
  seit: string
  /** Kennungen der Titel in `ohne-synchro.json`. */
  ohneSynchro: () => ReadonlySet<number>
  /** Kennungen, die `data/kennungen.json` auf einen Nachfolger umleitet (`zuAk`). */
  umgeleitet: () => ReadonlySet<number>
}

const KLASSEN = {
  tausch: 'Adresse getauscht',
  verschoben: 'an einen anderen Titel verschoben',
  'hand-nein': 'Handbeleg Nein',
  entzogen: 'gewollt entfernt',
  'link-tot': 'Link tot',
  kanal: 'Kanal-Titel herabgestuft',
  protokolliert: 'Entfernung protokolliert',
} as const

export type ErklaerteKlasse = keyof typeof KLASSEN
export type Klasse = ErklaerteKlasse | 'unbelegt'

export interface VerlorenerWeg {
  id: number
  name: string
  anbieter: string
  url: string
  klasse: Klasse
  /** Womit die Klasse belegt ist; bei `unbelegt`, woran eine Erklärung scheiterte. */
  grund?: string
  /** Was am Titel von dem Weg übrig ist. */
  jetzt: 'weg' | 'Nein' | 'offen'
}

export interface Verluste {
  wege: VerlorenerWeg[]
  /** Verschwundene Titel, je einer Gruppe. */
  titel: { id: number; name: string; art: 'ohne-synchro' | 'zuAk' | 'weg' }[]
  /** Titel im Bestand (oder in `ohne-synchro`), die ihr letztes Ja verloren haben; `rot`, wenn ein Weg davon unbelegt ist. */
  ohneJa: { id: number; rot: boolean }[]
  /** Wege, deren belegtes Nein jetzt offen ist (Adresse steht noch). */
  neinOffen: { id: number; name: string; anbieter: string; url: string }[]
}

/** Alles, was die Prüfungen über einen Weg wissen müssen. */
interface Lage {
  titel: Bestand
  weg: StreamLink
  nun: Bestand | undefined
  jetzt: VerlorenerWeg['jetzt']
  /** Neue, belegte Ja-Wege des Titels, die noch keinen Verlust ersetzen. */
  freieNeue: StreamLink[]
  vorherJa: ReadonlyMap<string, readonly Bestand[]>
  jetztJa: ReadonlyMap<string, readonly Bestand[]>
  protokoll: ReadonlyMap<string, readonly ProtokollEintrag[]>
  q: Quellen
}

const kernVon = (s: Pick<StreamLink, 'platform' | 'url'>) => wegKern(s.platform, s.url)
const nennung = (t: Bestand) => `${anzeigeName(t)} (${t.id})`

/** Alle Titel je Ja-Weg, in Bestandsreihenfolge. */
function jaVerzeichnis(bestand: readonly Bestand[]): Map<string, Bestand[]> {
  const aus = new Map<string, Bestand[]>()
  for (const t of bestand) {
    for (const s of t.streams ?? []) {
      if (s.dub !== true) continue
      const liste = aus.get(kernVon(s))
      if (liste) liste.push(t)
      else aus.set(kernVon(s), [t])
    }
  }
  return aus
}

/** 1:1: Jede neue Adresse ersetzt höchstens einen verlorenen Weg desselben Anbieters und ist danach verbraucht. */
function tausch(l: Lage): string | undefined {
  const i = l.freieNeue.findIndex((s) => s.platform === l.weg.platform)
  if (i < 0) return undefined
  return `neu ${l.freieNeue.splice(i, 1)[0]!.url}`
}

/**
 * Derselbe Weg trägt sein Ja an einem anderen Titel (dieselbe Regel wie `andererBesitzer`; der eigene Titel hat ihn hier verloren). An Serienseiten, die mehrere Titel teilen, war der
 * andere oft schon vorher Besitzer (Haikyu 111790 und 20464 am 21.12.2026): Das steht dabei, denn der Titel hat sein Deutsch dort verloren.
 */
function verschoben(l: Lage): string | undefined {
  const besitzer = l.jetztJa.get(kernVon(l.weg))?.[0]
  if (!besitzer) return undefined
  const schonVorher = l.vorherJa.get(kernVon(l.weg))?.some((t) => t.id === besitzer.id)
  return `jetzt bei ${nennung(besitzer)}${schonVorher ? ', führte ihn schon vorher' : ''}${l.jetzt === 'weg' ? '' : `, hier ${l.jetzt}`}`
}

/** Der Titel trägt bei diesem Anbieter neu einen Weg ohne Ja und steht als Kanal-Titel im Handbeleg (Regel vom 11.10.2026). */
function kanal(l: Lage): string | undefined {
  if (!l.q.kanal.has(kanalTitelSchluessel(l.titel.id, l.weg.platform))) return undefined
  const schonOhneJa = new Set((l.titel.streams ?? []).filter((s) => s.dub !== true).map(kernVon))
  const neuOhneJa = (l.nun?.streams ?? []).some((s) => s.platform === l.weg.platform && s.dub !== true && !schonOhneJa.has(kernVon(s)))
  return neuOhneJa ? 'Ja war nur Amazons Sprachangabe' : undefined
}

const neueEintraege = (l: Lage) => (l.protokoll.get(`${l.titel.id}|${kernVon(l.weg)}`) ?? []).filter((e) => (e.entferntAm ?? '') >= l.q.seit)
const frisch = (e: ProtokollEintrag) => !!e.geprueftAm && !!e.entferntAm && diffDays(e.geprueftAm, e.entferntAm) <= PROTOKOLL_HOECHSTENS_TAGE

function protokolliert(l: Lage): string | undefined {
  const e = neueEintraege(l).find(frisch)
  return e && `${e.grund ?? 'ohne Grundtext'}, geprüft ${e.geprueftAm}`
}

/** Prüfreihenfolge: Die erste Klasse, die einen Grund nennt, gilt. */
const PRUEFUNGEN: readonly (readonly [ErklaerteKlasse, (l: Lage) => string | undefined])[] = [
  ['tausch', tausch],
  ['verschoben', verschoben],
  ['hand-nein', (l) => l.q.handNein(l.titel.id, l.weg.platform, l.weg.url)],
  ['entzogen', (l) => l.q.entzogen(l.titel.id, l.weg.url)],
  ['link-tot', (l) => l.q.linkTot(l.titel.id, l.weg.platform, l.weg.url)],
  ['kanal', kanal],
  ['protokolliert', protokolliert],
]

/** Warum ein vorhandener Protokolleintrag nicht zählt; ohne neuen Eintrag nichts. */
function abgelehntesProtokoll(l: Lage): string | undefined {
  const e = neueEintraege(l)[0]
  return e && `Protokoll „${e.grund ?? 'ohne Grundtext'}“ zählt nicht: ${e.geprueftAm ? `Prüfung vom ${e.geprueftAm} älter als ${PROTOKOLL_HOECHSTENS_TAGE} Tage` : 'ohne Prüfdatum'}`
}

function einordnen(l: Lage): { klasse: Klasse; grund?: string } {
  for (const [klasse, pruefe] of PRUEFUNGEN) {
    const grund = pruefe(l)
    if (grund !== undefined) return { klasse, grund }
  }
  return { klasse: 'unbelegt', grund: abgelehntesProtokoll(l) }
}

function restAmTitel(nun: Bestand | undefined, kern: string): VerlorenerWeg['jetzt'] {
  const rest = (nun?.streams ?? []).filter((s) => derselbeWeg(kernVon(s), kern))
  if (!rest.length) return 'weg'
  return rest.some((s) => s.dub === false) ? 'Nein' : 'offen'
}

/** Die verlorenen Ja-Wege eines Titels (derselbe Weg zweimal am Titel zählt einmal). */
function verloreneWege(titel: Bestand, nun: Bestand | undefined, rest: Pick<Lage, 'vorherJa' | 'jetztJa' | 'protokoll' | 'q'>): VerlorenerWeg[] {
  const ja = (t: Bestand | undefined) => new Map((t?.streams ?? []).filter((s) => s.dub === true).map((s) => [kernVon(s), s]))
  const altJa = ja(titel)
  const neuJa = ja(nun)
  const schonBei = (wege: ReadonlyMap<string, StreamLink>, kern: string) => [...wege.keys()].some((k) => derselbeWeg(k, kern))
  const freieNeue = [...neuJa].filter(([kern, s]) => !schonBei(altJa, kern) && istBeleg(s.dubBeleg)).map(([, s]) => s)
  return [...altJa]
    .filter(([kern]) => !schonBei(neuJa, kern))
    .map(([kern, weg]) => {
      const jetzt = restAmTitel(nun, kern)
      return { id: titel.id, name: anzeigeName(titel), anbieter: weg.platform, url: weg.url, jetzt, ...einordnen({ titel, weg, nun, jetzt, freieNeue, ...rest }) }
    })
}

/** Belegte Neins, deren Adresse noch am Titel steht, aber kein Urteil mehr trägt. */
function neinJetztOffen(titel: Bestand, nun: Bestand): Verluste['neinOffen'] {
  return (titel.streams ?? [])
    .filter((s) => s.dub === false && restAmTitel(nun, kernVon(s)) === 'offen' && !(nun.streams ?? []).some((n) => n.dub === true && derselbeWeg(kernVon(n), kernVon(s))))
    .map((s) => ({ id: titel.id, name: anzeigeName(titel), anbieter: s.platform, url: s.url }))
}

function abgangsart(id: number, q: Quellen): Verluste['titel'][number]['art'] {
  if (q.ohneSynchro().has(id)) return 'ohne-synchro'
  return q.umgeleitet().has(id) ? 'zuAk' : 'weg'
}

/** Ordnet jeden Verlust zwischen zwei Ständen einer Klasse zu; die Reihenfolge folgt `vorher`. */
export function klassifiziereVerluste(vorher: readonly Bestand[], jetzt: readonly Bestand[], q: Quellen): Verluste {
  const neu = new Map(jetzt.map((t) => [t.id, t]))
  const protokoll = new Map<string, ProtokollEintrag[]>()
  for (const e of q.protokoll) {
    const k = `${e.titleId}|${wegKern(e.plattform, e.url)}`
    protokoll.set(k, [...(protokoll.get(k) ?? []), e])
  }
  const rest = { vorherJa: jaVerzeichnis(vorher), jetztJa: jaVerzeichnis(jetzt), protokoll, q }
  const aus: Verluste = { wege: [], titel: [], ohneJa: [], neinOffen: [] }
  for (const t of vorher) {
    const nun = neu.get(t.id)
    const wege = verloreneWege(t, nun, rest)
    aus.wege.push(...wege)
    if (nun) aus.neinOffen.push(...neinJetztOffen(t, nun))
    const art = nun ? undefined : abgangsart(t.id, q)
    if (art) aus.titel.push({ id: t.id, name: anzeigeName(t), art })
    const hatNochJa = (nun?.streams ?? []).some((s) => s.dub === true)
    if (wege.length && !hatNochJa && (nun || art === 'ohne-synchro')) aus.ohneJa.push({ id: t.id, rot: wege.some((w) => w.klasse === 'unbelegt') })
  }
  return aus
}

/** Schlüssel eines unbelegten Verlusts in der Historie-Zeile (`verloren`): „Titel|Anbieter|Adresskern|Parameter“, ein ganzer Titel „Titel|titel“. */
const wegSchluessel = (id: number, anbieter: string, url: string): string => `${id}|${wegKern(anbieter, url)}`
const titelSchluessel = (id: number): string => `${id}|titel`

/** Die roten Verluste als Schlüssel für die Historie-Zeile, Titel zuerst. */
export function verlorenAus(v: Verluste): string[] {
  return [
    ...v.titel.filter((t) => t.art === 'weg').map((t) => titelSchluessel(t.id)),
    ...v.wege.filter((w) => w.klasse === 'unbelegt').map((w) => wegSchluessel(w.id, w.anbieter, w.url)),
  ]
}

/** Welche der früher verlorenen Schlüssel der Bestand jetzt wieder trägt. */
export function wiederDa(offene: readonly string[], jetzt: readonly Bestand[]): string[] {
  if (!offene.length) return []
  const jeTitel = new Map(jetzt.map((t) => [t.id, t]))
  return offene.filter((k) => {
    const [id, kern] = [Number(k.slice(0, k.indexOf('|'))), k.slice(k.indexOf('|') + 1)]
    const t = jeTitel.get(id)
    return !!t && (k === titelSchluessel(id) || (t.streams ?? []).some((s) => s.dub === true && derselbeWeg(kernVon(s), kern)))
  })
}

const liste = (zeilen: readonly string[]) => kuerzeZeilen(zeilen).join('; ')
const weitere = (n: number) => (n ? ` (${n} weitere erklärt)` : '')

function titelZeilen(v: Verluste, b: Teilbefunde['kopf']): void {
  const namen = (art: Verluste['titel'][number]['art']) => v.titel.filter((t) => t.art === art).map((t) => t.name)
  const [ohne, zuAk, weg] = [namen('ohne-synchro'), namen('zuAk'), namen('weg')]
  if (weg.length) b.auffaellig.push(`${weg.length} Titel weniger`)
  if (ohne.length) b.erklaert.push(`${ohne.length} Titel verschoben nach ohne-synchro: ${ohne.join(', ')}`)
  if (zuAk.length) b.erklaert.push(`${zuAk.length} Titel zusammengelegt (zuAk): ${zuAk.join(', ')}`)
}

/** Die Zeilen der Wache aus den Klassen; jede vorkommende Klasse nennt Zahl und Wege, gekürzt wird nur die Aufzählung. */
export function verlustBefunde(v: Verluste): Teilbefunde {
  const aus: Teilbefunde = { kopf: { auffaellig: [], erklaert: [] }, je: { auffaellig: [], erklaert: [] } }
  titelZeilen(v, aus.kopf)
  if (v.neinOffen.length) aus.kopf.auffaellig.push(`${v.neinOffen.length} Nein-Urteile jetzt offen: ${liste(v.neinOffen.map((w) => `${w.anbieter} ${w.name} (${w.id}): ${w.url}`))}`)
  const rot = v.ohneJa.filter((t) => t.rot).length
  const gewollt = v.ohneJa.length - rot
  if (rot) aus.kopf.auffaellig.push(`${rot} Titel ohne Synchro-Beleg${weitere(gewollt)}`)
  else if (gewollt) aus.kopf.erklaert.push(`${gewollt} Titel ohne Synchro-Beleg, jeder Weg erklärt`)

  const jeAnbieter = new Map<string, { unbelegt: number; erklaert: number }>()
  for (const w of v.wege) {
    const z = jeAnbieter.get(w.anbieter) ?? { unbelegt: 0, erklaert: 0 }
    z[w.klasse === 'unbelegt' ? 'unbelegt' : 'erklaert']++
    jeAnbieter.set(w.anbieter, z)
  }
  for (const [anbieter, z] of jeAnbieter) if (z.unbelegt) aus.je.auffaellig.push(`${anbieter}: ${z.unbelegt} Synchro-Belege verloren${weitere(z.erklaert)}`)
  for (const [klasse, text] of Object.entries(KLASSEN)) {
    const wege = v.wege.filter((w) => w.klasse === klasse)
    if (wege.length) aus.je.erklaert.push(`${wege.length} Synchro-Wege: ${text} – ${liste(wege.map((w) => `${w.anbieter} ${w.name} (${w.id}): ${w.url} (${w.grund})`))}`)
  }
  return aus
}

/**
 * Die Verluste eines Laufs als Zeilen: zuerst entfernte Titel und unbelegte Wege (rot), danach die erklärten. `befundZu` liefert je
 * Adresse einen Zusatz (z. B. den link-check-Status) für die unbelegten.
 */
export function betroffeneZeilen(v: Verluste, befundZu: (url: string) => string | undefined = () => undefined): string[] {
  const aus = v.titel.filter((t) => t.art === 'weg').map((t) => `${t.name} (${t.id}) · Titel entfernt`)
  for (const w of v.wege.filter((x) => x.klasse === 'unbelegt')) {
    const was = w.jetzt === 'weg' ? 'Synchro-Beleg weg' : `Synchro-Urteil jetzt ${w.jetzt}`
    const zusatz = [w.grund, befundZu(w.url)].filter(Boolean).join('; ')
    aus.push(`${w.name} (${w.id}) · ${w.anbieter} · ${was}: ${w.url}${zusatz ? ` (${zusatz})` : ''}`)
  }
  for (const w of v.wege.filter((x) => x.klasse !== 'unbelegt')) aus.push(`${w.name} (${w.id}) · ${w.anbieter} · erklärt (${w.klasse}): ${w.url} (${w.grund})`)
  return aus
}
