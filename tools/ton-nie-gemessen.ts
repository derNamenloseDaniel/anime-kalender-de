/**
 * **Deutsch nur angenommen, die Seite nie gelesen** (26.12.2026). Angenommen ist das Ja eines Wegs, wenn es `dubAbgeleitet` trägt (Joyn pauschal,
 * Prime-Kanal vom Anbieter, Telekom, Schwester-Shop) oder von einer anderen Seite bzw. aus der Netflix-Erstausgabe stammt (`dubBeleg` „anderswo“,
 * „netflix-eigen“). Gelesen ist eine Seite, wenn ein Handbeleg oder eine Meldung desselben Titels beim selben Anbieter genau sie nennt, gleich wie
 * sie ausfiel. Leser: Seiten-Detektiv DD-64, Prime-Prüfliste, Joyn-Liste. Ein Artikel und JustWatch sind keine Messung.
 */
import { adressKern } from '../shared/adresse-kern.ts'
import { anbieterName, type StreamLink, type Title } from '../shared/types.ts'
import { kanalImNamen } from '../pipeline/bau/13-1-weg-adresse-bezugsweg.ts'
import type { DubCheck } from '../pipeline/lib/dub-confirmed.ts'
import { primeKennung } from './prime-faellig.mjs'
import { sagtEtwasZumTon } from './pruefliste-termin-ohne-weg.mjs'

export const ART_TEXT: Record<string, string> = {
  'joyn-pauschal': 'pauschal, weil Joyn deutsch ist',
  'kanal-erbt': 'vom Anbieter des Kanals geerbt',
  'telekom-annahme': 'vom Telekom-Shop angenommen',
  'schwester-shop': 'vom Schwester-Shop geerbt',
  anderswo: 'von einer anderen Seite desselben Anbieters',
  'netflix-eigen': 'aus der Netflix-Erstausgabe',
}

export interface AngenommenerWeg {
  t: Title
  url: string
  seite?: string
  art: string
  /** Kennung des Anbieters; beim Bezugsweg ohne eigene Kennung sein Name. */
  platform: string
  /** Wie der Weg in Listen heißt, mit Kanal. */
  anbieter: string
  /** Bezugsweg (`watchLinks`) statt Anbieter-Weg (`streams`). */
  bezug: boolean
}

/** Die Meldungen der Erweiterung (`data/prime-zugeordnet.json`), soweit sie eine Seite nennen. */
export type Meldungen = Record<string, { titleId: number; plattform: string; seite?: string | null; asin?: string | null }>

const artVon = (s: { dub?: boolean; dubAbgeleitet?: string; dubBeleg?: string }): string | undefined =>
  s.dubAbgeleitet ?? (s.dub === true && (s.dubBeleg === 'anderswo' || s.dubBeleg === 'netflix-eigen') ? s.dubBeleg : undefined)

function vomStream(t: Title, s: StreamLink): AngenommenerWeg[] {
  const art = artVon(s)
  if (!art || s.entferntAm) return []
  const anbieter = `${anbieterName(s.platform)}${s.kanal ? ` (${s.kanal})` : ''}`
  return [{ t, url: s.url, seite: s.seite, art, platform: s.platform, anbieter, bezug: false }]
}

/** Alle Wege mit angenommenem Ja; ein Bezugsweg auf der Adresse eines Anbieter-Wegs zählt nicht doppelt. */
export function angenommeneWege(titel: Iterable<Title>): AngenommenerWeg[] {
  const raus: AngenommenerWeg[] = []
  for (const t of titel) {
    const eigene = (t.streams ?? []).flatMap((s) => vomStream(t, s))
    raus.push(...eigene)
    for (const w of t.watchLinks ?? []) {
      if (!w.dubAbgeleitet || eigene.some((e) => adressKern(e.url) === adressKern(w.url))) continue
      const platform = kanalImNamen(w.name) ? 'primevideo' : w.name
      raus.push({ t, url: w.url, art: w.dubAbgeleitet, platform, anbieter: w.name, bezug: true })
    }
  }
  return raus
}

/* Die Seiten, die eine Meldung in ihrer Notiz nennt; eine ASIN hat zehn Zeichen. */
const NOTIZ_SEITE = /(?:Amazon-Seite|Seitenadresse:|gti=) ?(B0[A-Z0-9]{8}|amzn1\.dv\.gti\.[a-z0-9-]+)/g
const seitenDerNotiz = (b: DubCheck): string[] => [...(b.note ?? '').matchAll(NOTIZ_SEITE)].map((m) => m[1]!)

const kennungenDesWegs = (w: AngenommenerWeg): string[] =>
  [w.url, w.seite].flatMap((u) => (u ? [adressKern(u), primeKennung(u) ?? ''] : [])).filter(Boolean)

function jeSchluessel<T>(liste: readonly T[], schluessel: (x: T) => string): Map<string, T[]> {
  const je = new Map<string, T[]>()
  for (const x of liste) {
    const da = je.get(schluessel(x))
    if (da) da.push(x)
    else je.set(schluessel(x), [x])
  }
  return je
}

const juengste = (belege: readonly DubCheck[]): DubCheck | undefined =>
  belege.reduce<DubCheck | undefined>((a, b) => (!a || (b.checkedAt ?? '') >= (a.checkedAt ?? '') ? b : a), undefined)

/**
 * Trennt die Wege: `nie` hat für genau diese Seite keine Lesung; `nein` wurde gelesen, die jüngste Lesung nennt am Kanal kein Deutsch
 * (`kanalMessung: nein`, ohne Kanal-Abo kein Beleg) und der Weg behauptet es trotzdem. Ein Beleg ohne Adresse gilt dem ganzen Anbieter des Titels.
 */
export function teileNachMessung(wege: readonly AngenommenerWeg[], belege: readonly DubCheck[], meldungen: Meldungen = {}) {
  const jeTitel = jeSchluessel(belege.filter((b) => sagtEtwasZumTon(b)), (b) => `${b.anilistId}|${b.platform}`)
  const gemeldet = jeSchluessel(Object.entries(meldungen), ([, m]) => `${m.titleId}|${m.plattform}`)
  const nie: AngenommenerWeg[] = []
  const nein: AngenommenerWeg[] = []
  for (const w of wege) {
    const kennungen = new Set(kennungenDesWegs(w))
    const trifft = (x: string | null | undefined): boolean => Boolean(x) && kennungen.has(x!)
    const hier = (jeTitel.get(`${w.t.id}|${w.platform}`) ?? []).filter((b) => !b.url || [adressKern(b.url), primeKennung(b.url), ...seitenDerNotiz(b)].some(trifft))
    const meldung = (gemeldet.get(`${w.t.id}|${w.platform}`) ?? []).some(([url, m]) => [adressKern(url), primeKennung(url), m.seite, m.asin].some(trifft))
    if (!hier.length && !meldung) nie.push(w)
    else if (juengste(hier)?.kanalMessung === 'nein') nein.push(w)
  }
  return { nie, nein }
}

/** Anbieter-Wege zuerst, dann nach Bewertung und Jahr: eine Zahl für Bekanntheit führt der Datensatz nicht. */
export const nachBekanntheit = (a: AngenommenerWeg, b: AngenommenerWeg): number =>
  Number(a.bezug) - Number(b.bezug) || (b.t.score ?? 0) - (a.t.score ?? 0) || (b.t.jpYear ?? 0) - (a.t.jpYear ?? 0) || a.t.id - b.t.id

/** „Joyn 60, Netflix 1“: Zahl je Anbieter, die größten zuerst. */
export function jeAnbieterText(anbieter: readonly string[]): string {
  const zahl = new Map<string, number>()
  for (const a of anbieter) zahl.set(a, (zahl.get(a) ?? 0) + 1)
  return [...zahl].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([a, n]) => `${a} ${n}`).join(', ')
}

const zelle = (t: Title): string => (t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id)).replaceAll('|', '/')

/** Abschnitt der Prüfliste eines Anbieters ohne Erweiterung (`07-joyn.md`); leer ohne Wege. */
export function angenommenAbschnitt(nie: readonly AngenommenerWeg[]): string[] {
  if (!nie.length) return []
  return [
    `## Nur angenommen, Seite nie gelesen (${nie.length})`,
    '',
    'Auf der Seite steht „deutsch“, gesehen hat es niemand. Antworten wie oben.',
    '',
    '| Titel | Kennung | Seite |',
    '|---|---|---|',
    ...[...nie].sort(nachBekanntheit).map((w) => `| ${zelle(w.t)} | ${w.t.id} | [öffnen](${w.url}) |`),
    '',
  ]
}
