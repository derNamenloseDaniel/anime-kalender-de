/**
 * **Wem gehört eine Prime-Adresse, die kein Weg wörtlich führt? Die belegte gti sagt es** (28.12.2026, Just Bruno).
 *
 * Der Auftrag der Prüfliste nennt JustWatchs Adresse (`…?gti=amzn1.dv.gti.…`), Amazon leitet auf eine Seite mit eigener Kennung weiter,
 * und die Meldung kommt unter dieser Kennung an. `data/amazon-gti-belegt.json` kennt zu jeder gelesenen Seite ihre gti; gleiche gti heißt
 * dieselbe Ausgabe. Der Weg gilt in beide Richtungen: Die Meldung nennt die Seite und der Titel die gti, oder umgekehrt.
 *
 * Besitzer einer Ausgabe sind die Prime-Wege der Titel und die Prime-Handbelege. Bei westlichen Serien und Filmen (negative Kennung) zählt
 * auch JustWatchs eigene Angabe (`data/justwatch-audio.json`): Sie sind ein Titel für das ganze Werk, und nach der ersten Meldung steht am Weg
 * die gelesene Staffelseite statt der Auftragsadresse (Mascha und der Bär, SpongeBob). Bei Anime zählt sie nicht: JustWatch nennt dort
 * auch die Seite einer anderen Staffel (Tokyo Ghoul √A mit der gti von Staffel 1).
 */
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { gtiDerAdresse } from './amazon-gti.ts'
import { adressKern, type DubCheck } from './dub-confirmed.ts'
import { kanalSeitenOhneBeleg } from './kanal-titel.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'
import { readJson, warn } from './util.ts'
import { titelSchluessel } from './zuordnung.ts'

interface GtiTitel {
  id: number
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  streams?: { platform?: string; url?: string; seite?: string }[]
}

type JwAngebote = Record<string, { angebote?: { url?: string }[] }>

export interface GtiLage {
  belegt: GtiBelegt
  /** gti → Kennungen der Titel, die diese Ausgabe führen. */
  besitzer: ReadonlyMap<string, ReadonlySet<number>>
  /** Die Titel, an die der Aufrufer zuordnen darf. */
  bestand: ReadonlySet<number>
  /** Name (`titelSchluessel`) → Kennungen; dient nur dem Widerspruch, nie als Treffer. */
  namen: ReadonlyMap<string, ReadonlySet<number>>
  /** `Kennung|Adresskern` und `Kennung|gti` der Kanal-Seiten ohne eigenen Beleg (`kanal-titel.ts`); nur für Rohfolgen, sonst leer. */
  kanal: ReadonlySet<string>
  /** `Kennung|gti`, wo jeder Handbeleg „kein Deutsch“ sagt; nur für Rohfolgen, sonst leer (eine neue Prüfung löst ein altes Nein ab). */
  nein: ReadonlySet<string>
}

const merke = <K>(karte: Map<K, Set<number>>, schluessel: K, id: number): void => {
  const da = karte.get(schluessel)
  if (da) da.add(id)
  else karte.set(schluessel, new Set([id]))
}

/** Die Sperren für Rohfolgen: Kanal-Ausgaben ohne Beleg und Ausgaben, zu denen jeder Handbeleg „kein Deutsch“ sagt. */
function sperrenFuerRohfolgen(belege: DubCheck[], belegt: GtiBelegt): Pick<GtiLage, 'kanal' | 'nein'> {
  const kanal = kanalSeitenOhneBeleg(belege)
  for (const eintrag of [...kanal]) {
    const [id, kern] = eintrag.split('|') as [string, string]
    const gti = kern.startsWith('amazon-gti:') ? kern.slice('amazon-gti:'.length) : belegt[kern]
    if (gti) kanal.add(`${id}|${gti}`)
  }
  const urteile = new Map<string, boolean[]>()
  for (const b of belege) {
    const gti = b.platform === 'primevideo' && b.url ? gtiDerAdresse(b.url, belegt) : undefined
    if (gti) urteile.set(`${b.anilistId}|${gti}`, [...(urteile.get(`${b.anilistId}|${gti}`) ?? []), b.dub === false])
  }
  return { kanal, nein: new Set([...urteile].filter(([, nein]) => nein.every(Boolean)).map(([k]) => k)) }
}

interface GtiQuellen {
  titel: readonly GtiTitel[]
  /** Handbelege, für Rohfolgen samt Kanal-Merkliste (`kanalWissen`). */
  belege: DubCheck[]
  justwatch: JwAngebote
  belegt: GtiBelegt
  fuerRohfolgen: boolean
}

/** Alles, was die Zuordnung über die gti braucht, einmal je Lauf. */
export function baueGtiLage({ titel, belege, justwatch, belegt, fuerRohfolgen }: GtiQuellen): GtiLage {
  const besitzer = new Map<string, Set<number>>()
  const namen = new Map<string, Set<number>>()
  const dazu = (url: string | undefined, id: number): void => {
    const gti = url ? gtiDerAdresse(url, belegt) : undefined
    if (gti) merke(besitzer, gti, id)
  }
  for (const t of titel) {
    for (const s of t.streams ?? []) if (s.platform === 'primevideo') for (const url of [s.url, s.seite]) dazu(url, t.id)
    for (const name of [t.titleDe, t.titleEn, t.titleRomaji]) if (name) merke(namen, titelSchluessel(name), t.id)
    if (t.id < 0) for (const a of justwatch[String(t.id)]?.angebote ?? []) dazu(a.url, t.id)
  }
  for (const b of belege) if (b.platform === 'primevideo') dazu(b.url, b.anilistId)
  const sperren = fuerRohfolgen ? sperrenFuerRohfolgen(belege, belegt) : { kanal: new Set<string>(), nein: new Set<string>() }
  return { belegt, besitzer, bestand: new Set(titel.map((t) => t.id)), namen, ...sperren }
}

/** `baueGtiLage` mit den beiden Dateien aus `data/`. Ohne belegte gti fände der Weg nichts: Das wird gemeldet. */
export function ladeGtiLage(quellen: Pick<GtiQuellen, 'titel' | 'belege' | 'fuerRohfolgen'>): GtiLage {
  const belegt = readJson<GtiBelegt>('data/amazon-gti-belegt.json', {})
  if (!Object.keys(belegt).length) warn('data/amazon-gti-belegt.json fehlt oder ist leer: Prime-Meldungen finden ihren Titel nicht über die gti')
  return baueGtiLage({ ...quellen, belegt, justwatch: readJson<JwAngebote>('data/justwatch-audio.json', {}) })
}

export interface GtiMeldung {
  url: string
  /** Kennung der Seite, auf der gelesen wurde. */
  seite?: string | null
  /** Der gemeldete Werkname: Amazons Name oder der unserer Prüfliste („Deutsch (Englisch)“). */
  name?: string | null
  /** Nennt die Meldung deutschen Ton? */
  deutsch: boolean
}

/** `titel`: genau ein Titel führt die Ausgabe. `offen`: die gti trifft, aber nicht sicher. `keiner`: keine gti oder kein Titel mit ihr. */
export type GtiUrteil = { art: 'titel'; id: number } | { art: 'offen'; ids: number[]; grund: string } | { art: 'keiner' }

export const KEIN_GTI_URTEIL: GtiUrteil = { art: 'keiner' }

/** Amazons Zusatz für „Originalton, höchstens mit Untertiteln“. */
const NUR_ORIGINALTON = /[[(](?:OV|OmU|OmdU|German subtitles)[\])]/i

/**
 * Meint der Name einen anderen Titel? Gelesen wird er im Ganzen, wo ein Titel so heißt, sonst als „Deutsch (Englisch)“ mit jeder Klammer als
 * möglicher Grenze („Dr. Stone: New World (Cour 2) (Dr. STONE New World Part 2)“). Eine Lesart, in der jede bekannte Hälfte diesen Titel
 * nennt, genügt; ein Name, den kein Titel trägt, sagt nichts.
 */
function meintAnderen(name: string, id: number, namen: GtiLage['namen']): boolean {
  const treffer = (teile: string[]) => teile.map((n) => namen.get(titelSchluessel(n))).filter((t) => t !== undefined)
  const ganz = treffer([name])
  const grenzen = name.endsWith(')') ? [...name.matchAll(/ \(/g)].map((m) => m.index) : []
  const lesarten = ganz.length ? [ganz] : grenzen.map((i) => treffer([name.slice(0, i), name.slice(i + 2, -1)])).filter((l) => l.length)
  return lesarten.length > 0 && !lesarten.some((l) => l.every((ids) => ids.has(id)))
}

/**
 * Warum die Meldung trotz passender gti offen bleibt; `null`, wenn nichts dagegen spricht. Bei Anime ist jede Staffel ein eigener Titel:
 * Dort widerspricht eine gelesene Seite mit anderer gti (Staffelwechsel) und ein Name, der einen anderen Titel meint (Haganai gegen
 * Haganai Next). Deutsch auf einer Kanal-Ausgabe ohne Beleg bleibt offen, wenn `rohDeutsch` die gemeldete Seite nicht als Kanal kennt.
 */
function einwand(m: GtiMeldung, id: number, gti: string, lage: GtiLage): string | null {
  const gelesen = m.seite ? amazonTitelAdresse(m.seite) : m.url
  if (id > 0) {
    const seitenGti = gtiDerAdresse(gelesen, lage.belegt)
    if (seitenGti && seitenGti !== gti) return `gelesen wurde Seite ${m.seite}, eine andere Ausgabe`
    if (m.name && meintAnderen(m.name, id, lage.namen)) return `der Name „${m.name}“ meint einen anderen Titel`
  }
  if (!m.deutsch) return null
  if (NUR_ORIGINALTON.test(m.name ?? '')) return `Amazon nennt Deutsch, der Name „${m.name}“ sagt Originalton`
  if (lage.nein.has(`${id}|${gti}`)) return 'der Handbeleg sagt kein Deutsch, die Meldung nennt Deutsch (Widerspruch prüfen)'
  if (lage.kanal.has(`${id}|${gti}`) && !lage.kanal.has(`${id}|${adressKern(gelesen)}`)) return 'Kanal-Ausgabe: Amazons Sprachangabe ist kein Beleg'
  return null
}

export function titelUeberGti(m: GtiMeldung, lage: GtiLage): GtiUrteil {
  const gti = gtiDerAdresse(m.url, lage.belegt)
  const ids = [...((gti && lage.besitzer.get(gti)) || [])]
  if (!gti || !ids.length) return KEIN_GTI_URTEIL
  if (ids.length > 1) return { art: 'offen', ids, grund: `${ids.length} Titel teilen diese Ausgabe (gleiche gti): ${ids.join(', ')}` }
  const id = ids[0]!
  const grund = lage.bestand.has(id) ? einwand(m, id, gti, lage) : 'nicht im Bestand'
  return grund ? { art: 'offen', ids, grund: `gleiche gti wie Titel ${id}, aber ${grund}` } : { art: 'titel', id }
}

/** Dasselbe für eine Prüfung (`fetch-pruefungen.ts`): Nur Prime-Adressen tragen eine gti, „nicht verfügbar“ und „kein Deutsch“ nennen keinen Ton. */
export function titelDerPruefung(p: { plattform: string; url: string; befund: string; seiten_kennung?: string | null; serientitel: string | null; titel: string | null }, lage: GtiLage): GtiUrteil {
  if (p.plattform !== 'primevideo') return KEIN_GTI_URTEIL
  return titelUeberGti({ url: p.url, seite: p.seiten_kennung, name: p.serientitel ?? p.titel, deutsch: p.befund === 'dub' }, lage)
}
