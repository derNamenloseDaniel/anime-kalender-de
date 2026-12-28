import type { PlatformId, Release, ReleaseStatus, ReleaseType, Title } from '@shared/types.ts'
import { releaseStatus, titleStatus } from '@shared/logic.ts'
import { erstausgabeIstDiscWeg } from '@shared/verlag-anbieter.ts'
import { streamNurOmu } from '@shared/nur-deutsch.ts'
import { anbieterDesShops } from './anbieter-des-wegs.ts'
import type { FilterState, ModusFeld } from './filters.ts'
import { jahrzehnt } from './jahr-filter.ts'

/**
 * **Weg-Filter: Die Einheit der Entscheidung ist der Weg, nicht der Titel** (Daniel, 22.11.2026: „⊘ Disc" warf
 * Yaiba aus der Datenbank, obwohl es als Stream läuft). Ein Weg ist eine Stelle, an der man einen Titel
 * bekommt: ein Release (Plattform, Art, Status, Jahr), ein Stream oder ein Stream-Link.
 * Einziger Ort dieser Logik (`check-filter-wege.ts`, `check-filter-ebenen.ts`); `passtTitel` ruft nur `passtWege`.
 *
 * Titel-Eigenschaften (Genre, FSK, Herkunft …) entscheiden über den Titel, Weg-Eigenschaften über Wege.
 */

export type ModusVon = (feld: ModusFeld) => 'und' | 'oder'

export interface Weg {
  /** Der Anbieter, unter dem die Titelansicht den Weg zeigt (`anbieterDesShops`): Plattform-Kennung, sonst der Name des Shops; bei `titel` leer. */
  plattform: string
  /** Nur bei `link`: der Name des Bezugswegs, nach dem „Bezugsquelle“ filtert. */
  name?: string
  art?: ReleaseType
  status?: ReleaseStatus
  jahr?: number
  /** Der Zugang ist kostenlos (Stream oder Stream-Link). */
  frei?: boolean
  /** `titel`: Platzhalter für Titel ganz ohne Weg, trägt nur Jahr und Status des Titels. */
  quelle: 'release' | 'stream' | 'link' | 'titel' | 'erstausgabe'
}

const wegeMerker = new WeakMap<Title, { releases: Release[]; nurOmu?: Release[]; heute: string; wege: Weg[] }>()

/**
 * Die Wege eines Titels, einmal je Titel und Stichtag berechnet. Streams und Links erben `movie`
 * vom Werk (`format: MOVIE`); Kauflinks sind kein Weg („Disc aus" blendet den Handel aus).
 * Ein Stream, den die Titelansicht als „nur Untertitel“ ausblendet, ist keiner (`streamNurOmu`; `nurOmu`: die Termine mit Untertiteln allein,
 * die `data.ts` aus `releases` heraushält).
 */
export function wegeVon(t: Title, releases: Release[], heute: string, nurOmu?: Release[]): Weg[] {
  const alt = wegeMerker.get(t)
  /* Titel ohne Release bekommen den Wert aus `?? []`, also jedes Mal ein neues leeres Feld: zwei leere Felder gelten als gleich, sonst rechnet die Datenbank (7252 Aufrufe je Start) jeden Titel jedes Mal neu. */
  if (alt && alt.heute === heute && alt.nurOmu === nurOmu && (alt.releases === releases || (alt.releases.length === 0 && releases.length === 0))) return alt.wege
  const ohneRelease = releases.length === 0
  const art: ReleaseType | undefined = t.format === 'MOVIE' ? 'movie' : undefined
  /* Ohne Release trägt der Titel Jahr und Status selbst; die Streams erben sie. „Erschienen“ erben sie auch neben einem künftigen Termin (Neuausgabe), sonst fände der Filter die Pille nicht. */
  const jahr = ohneRelease ? t.jpYear || undefined : undefined
  const titelStatus = titleStatus(releases, heute, t)
  const status = ohneRelease || titelStatus === 'erschienen' ? titelStatus : undefined
  const wege: Weg[] = releases.map((r) => ({
    plattform: r.sprache === 'erwartet' ? '' : r.platform, // „erwartet“ ist kein deutscher Termin, die Titelansicht nennt den Anbieter dort nicht (`sichtbareTermine`)
    art: r.releaseType,
    status: releaseStatus(r, heute),
    jahr: r.year,
    quelle: 'release',
  }))
  for (const s of t.streams) if (!streamNurOmu(t, s, releases.concat(nurOmu ?? []))) wege.push({ plattform: s.platform, art, status, jahr, frei: s.zugang === 'kostenlos', quelle: 'stream' })
  for (const w of t.watchLinks ?? []) {
    if (w.kind === 'stream') wege.push({ plattform: anbieterDesShops(w.name).id, name: w.name, art, status, jahr, frei: w.zugang === 'kostenlos', quelle: 'link' })
  }
  /* Die aniSearch-Erstausgabe ist ein Disc-Weg, wenn ihr Verlag Discs herausgibt (F156, 23.11.2026); `istDiscWeg` ist weiter unten definiert, läuft aber erst beim Aufruf. */
  if (erstausgabeIstDiscWeg(t.deErstausgabe) && (!wege.some(istDiscWeg) || (!ohneRelease && status))) wege.push({ plattform: 'disc', art: 'disc', status, jahr, quelle: 'erstausgabe' })
  const ergebnis = wege.length || !ohneRelease ? wege : [{ plattform: '', status, jahr, quelle: 'titel' as const }]
  wegeMerker.set(t, { releases, nurOmu, heute, wege: ergebnis })
  return ergebnis
}

/** Ein Disc-Weg: Plattform `disc` oder Art `disc` (zwei Releases tragen nur die Plattform). */
export const istDiscWeg = (w: Weg) => w.plattform === 'disc' || w.art === 'disc'

const hatArt = (w: Weg, a: ReleaseType) => (a === 'disc' ? istDiscWeg(w) : w.art === a)
const hatPlattform = (w: Weg, p: PlatformId) => w.plattform === p

/** Trifft ein Ausschluss (Plattform, Anbieter, Art) diesen Weg? */
export function trifftAusschluss(w: Weg, x: FilterState['excluded']): boolean {
  if (x.platforms.some((p) => hatPlattform(w, p))) return true
  if (x.providers.includes(w.name!)) return true
  return x.releaseTypes.some((a) => hatArt(w, a))
}

/** Die Wege, die alle Ausschlüsse bestehen — Grundlage des Einschlusses und der Karte (`wege` leer: der Titel hat keinen). */
export const bestehendeWege = (wege: Weg[], x: FilterState['excluded']): Weg[] =>
  wege.filter((w) => !trifftAusschluss(w, x))

/**
 * Trägt der Weg das Jahr? Ohne Termin tragen alle Wege das Jahr des Werks, mit Termin nur die Termine das ihre (`wegeVon`).
 * Ein Jahrzehnt fragt nach dem Alter des Werks, nicht nach dem Termin: Dragon Ball Z kommt 2027 auf Disc und stammt von 1989.
 */
const hatJahr = (t: Title) => (w: Weg, y: number) => w.jahr === y || jahrzehnt(t.jpYear) === y

/** Ausschluss: Ein Titel bleibt, wenn er keinen Weg hat oder mindestens einen, den kein Ausschluss trifft (Regel R3, docs/konzept/filter/umsetzungsplan.md). */
function passtAusschluss(t: Title, releases: Release[], wege: Weg[], f: FilterState, heute: string): boolean {
  const x = f.excluded
  /* „Film ausschließen" heißt das Werk, nicht nur den Termin (Daniel, 03.09.2026). */
  if (t.format === 'MOVIE' && x.releaseTypes.includes('movie')) return false
  if (x.years.some((y) => wege.some((w) => hatJahr(t)(w, y)))) return false
  if (x.statuses.includes(titleStatus(releases, heute, t))) return false
  const wegDim = x.platforms.length || x.providers.length || x.releaseTypes.length
  return !wegDim || wege.length === 0 || wege.some((w) => !trifftAusschluss(w, x))
}

type Dimension = [werte: readonly unknown[], hat: (w: Weg, v: never) => boolean, modus: 'und' | 'oder']

/** Die gewählten Weg-Dimensionen des Einschlusses (Anbieter bleiben Titel-Eigenschaft: Kauflinks sind kein Weg). */
function dimensionen(t: Title, f: FilterState, modus: ModusVon): Dimension[] {
  const film = t.format === 'MOVIE'
  const alle: Dimension[] = [
    [f.platforms, hatPlattform, modus('platforms')],
    [f.releaseTypes, (w, a: ReleaseType) => hatArt(w, a) || (a === 'movie' && film), modus('releaseTypes')],
    [f.years, hatJahr(t), modus('years')],
    /* Der Status ist einwertig — ohne Modus, aus demselben Grund wie FSK. */
    [f.statuses, (w, s: ReleaseStatus) => w.status === s, 'oder'],
  ]
  return alle.filter(([werte]) => werte.length > 0)
}

/**
 * Einschluss auf gleichem Weg (Regel R4, umsetzungsplan.md): Kandidaten bestehen alle Ausschlüsse und tragen in jeder ODER-Dimension
 * einen gewählten Wert; jede UND-Dimension braucht je Wert einen Zeugen unter den Kandidaten.
 * „kostenlos" verlangt zusätzlich einen kostenlosen Weg, sobald Plattformen gewählt sind.
 */
function passtEinschluss(t: Title, wege: Weg[], f: FilterState, modus: ModusVon): boolean {
  const dims = dimensionen(t, f, modus)
  if (!dims.length) return true
  const frei = f.kostenlosOnly && f.platforms.length > 0
  const kandidaten = bestehendeWege(wege, f.excluded).filter(
    (w) =>
      (!frei || w.frei === true) &&
      dims.every(([werte, hat, m]) => m === 'und' || werte.some((v) => hat(w, v as never))),
  )
  return dims.every(
    ([werte, hat, m]) => (m === 'oder' ? kandidaten.length > 0 : werte.every((v) => kandidaten.some((w) => hat(w, v as never)))),
  )
}

const WEG_LISTEN = ['platforms', 'providers', 'releaseTypes', 'years', 'statuses'] as const

/**
 * Alle Weg-Filter eines Titels: Plattform, Anbieter, Art, Jahr, Status. Anbieter im Einschluss
 * bleiben Titel-Eigenschaft (Wer nach „maxdome" filtert, will auch den Kauf sehen).
 */
export function passtWege(t: Title, releases: Release[], f: FilterState, heute: string, modus: ModusVon, nurOmu?: Release[]): boolean {
  /* Ohne Weg-Filter keine Wege: Die Wochenansicht rechnet die Datenbankliste mit, ihre Startdatei trägt nicht alle Felder dafür (`ankuendigung`). */
  if (WEG_LISTEN.every((k) => !f[k].length && !f.excluded[k].length)) return true
  const wege = wegeVon(t, releases, heute, nurOmu)
  if (!passtAusschluss(t, releases, wege, f, heute)) return false
  if (f.providers.length) {
    const anbieter = new Set((t.watchLinks ?? []).map((w) => w.name))
    const hat = (p: string) => anbieter.has(p)
    if (!(modus('providers') === 'und' ? f.providers.every(hat) : f.providers.some(hat))) return false
  }
  return passtEinschluss(t, wege, f, modus)
}
