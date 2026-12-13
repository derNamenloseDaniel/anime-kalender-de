/**
 * Ein belegtes Nein („dort keine Synchro“, „dort nicht im Angebot“) kommt wieder zur Prüfung.
 *
 * Ein Nein entfernt den Verweis aus dem Datensatz (`pipeline/bau/09-5-weitere-quellen.ts`, `09-6-anisearch-wege.ts`).
 * Alles, was Verweise prüft, geht von den Verweisen aus; ohne Verweis fragt nichts mehr nach, und ein Anbieter,
 * der die Synchro später nachliefert, bleibt dauerhaft „nein“ (gefunden an „Snowball Earth“, 12.10.2026).
 *
 * Wiedervorlage heißt: neu messen, nie löschen. Ein Handbeleg mit Nein bleibt gültig, bis eine Quelle ihn widerlegt.
 * Fällig ist ein Nein
 *  - sofort, wenn der Kalender oder der Anbieter nach dem Messdatum einen erschienenen, nicht geschätzten Termin
 *    (die „(Deutsch)“-Kachel, vgl. `web/src/lib/anbieter-kachel.ts`) für denselben Titel bei demselben Anbieter meldet (`kachel`),
 *  - sofort, wenn eine Ankündigung (Anime2You-Auswertung, `pipeline/lib/nein-anlass-ankuendigung.ts`) nach der jüngsten Messung
 *    deutschen Ton bei demselben Anbieter nennt (`ankuendigung`),
 *  - nach `NEIN_FRIST_TAGE` Tagen (`frist`) nur noch, wenn die jüngste Messung vor dem Stichtag des Anbieters liegt (`NEIN_STICHTAG`)
 *    oder der Anbieter keinen Stichtag hat (Crunchyroll: der Abruf misst selbst, keine Erweiterung).
 *    Die jüngste Messung ist `checkedAt` des jüngsten Belegs in `data/dub-confirmed.yaml` oder, wenn später, `nachgemessenAm`
 *    (eine Kanal-Meldung „kein Deutsch“, die kein Beleg ist, `pipeline/lib/nein-nachmessung.ts`).
 *
 * Daniel, 13.12.2026: „ein altes nein ist niemals grund für neuauflage, wenn das datum nach der extension version liegt, seit der wir
 * uns sicher sind das die meldungen korrekt sind“. Weitere Anlässe (JustWatch nennt danach deutschen Ton, Kanal-Widerspruch,
 * Tonspur-Verdacht, von Hand erbeten) prüft `tools/verdacht.mjs` vor dieser Regel.
 */
import { diffDays, toIsoDate } from './time.ts'
import { expandEvents, istAusgeblieben } from './logic.ts'
import type { PlatformId, Release } from './types.ts'

/** Wie lange ein Nein vor dem Stichtag gilt, bevor es einmal neu gemessen wird (wie die Crunchyroll-Wiedervorlage `--alter 28`). */
export const NEIN_FRIST_TAGE = 28

/**
 * Ab wann die Erweiterung je Anbieter verlässlich „nein“ meldet: `ab` ist der erste volle Tag mit der Version, die den letzten bekannten
 * Fehler mit falschem Nein behob (Belege tragen nur einen Tag; der Tag des Merges ist gemischt und zählt als davor).
 *
 * - **Prime Video, 4.32.1** (PR 1928, Merge a5f756ed76 am 24.10.2026 20:47 MESZ): Knopf und Klick fragen dieselbe Regel
 *   `akPrimeMeldungErlaubt`, „ein ‚kein Deutsch‘ aus einem Ausschnitt entsteht nie“ (`docs/wissen/erweiterung.md`, „Prime: Knopf und Klick
 *   eine Regel“). Davor schrieben Meldungen aus 0 gelesenen Folgen Neins („nur 0 von N Folgen geladen“, zuletzt 16.10.2026; Pipeline-Riegel
 *   `ladefehlerNein`, PR 3287). Frühere Prime-Fehler: leere Tonspurliste überschrieb eine gefüllte (4.20.10, 15.09.2026, 5c80ce4014),
 *   Staffelwechsel las den alten Block (bis 15.09.2026, cb57345e7/8d67c2f60).
 * - **Netflix, 4.32.151** (PR 4144, „Version gezählt“ 71e1278e am 17.11.2026 18:15:04Z): der Sekundentakt `akNetflixUmgeleitet` meldete Titel
 *   als „nicht bei Netflix“, wenn der Tab auf /browse stand (`pipeline/lib/netflix-umleitung-meldung.ts`, `UMLEITUNG_GILT_AB`).
 * - **Disney+, 4.22.10** (8dcce07d55, 25.09.2026 17:51 MESZ): ein abgebrochenes Nachladen meldete den Ausschnitt als ganze Staffel
 *   (`docs/wissen/erweiterung.md`, „Disney+: abgebrochenes Nachladen hieß ‚vollständig‘“).
 *
 * Trägt ein Beleg die Erweiterungsversion (`version`), entscheidet sie statt des Tages.
 */
export const NEIN_STICHTAG: Partial<Record<PlatformId, { ab: string; version: string }>> = {
  primevideo: { ab: '2026-10-25', version: '4.32.1' },
  netflix: { ab: '2026-11-18', version: '4.32.151' },
  disneyplus: { ab: '2026-09-26', version: '4.22.10' },
}

/** Der Teil eines Handbelegs (`DubCheck`), den die Regel liest. */
export interface NeinBeleg {
  anilistId: number
  platform: string
  dub?: boolean
  available?: boolean
  url?: string
  checkedAt?: string
  /** Tag der jüngsten Kanal-Meldung „kein Deutsch“: zählt als jüngste Messung, ist aber kein Urteil und ändert die Kachel-Regel nicht. */
  nachgemessenAm?: string
  /** Erweiterungsversion der Meldung, falls der Beleg sie trägt (entscheidet dann statt des Tages über den Stichtag). */
  version?: string
  /** Freitext des Belegs; „nicht in deinem Gebiet“ bei Disney+ ist dessen eigene Auskunft für DE (`istGebietsNein`). */
  note?: string
}

/** Ein echter Anlass, ein Nein neu zu messen, mit dem Tag, an dem er bekannt wurde. */
export interface NeinAnlass {
  titleId: number
  platform: string
  /** Tag der Quelle (Artikel veröffentlicht). */
  am: string
  /** Name der Quelle für den Satz, etwa „Anime2You“. */
  quelle: string
  url?: string
}

/** Belegt eine deutsche Quelle (JustWatch DE, Anbieter-News) den Titel bei diesem Anbieter? */
export type DeutscheQuelle = (titleId: number, platform: string) => boolean

/**
 * **Disney+ sagt selbst „nicht in deinem Gebiet verfügbar“** (13.12.2026). Das ist eine Quelle, die den Titel für DE widerlegt,
 * keine Momentaufnahme einer laufenden Synchro: „Children of the Sea“ kam alle 28 Tage zurück auf die Prüfliste, obwohl nur AniList
 * (länderlos) einen Disney+-Verweis nennt und JustWatch DE keinen. Wiedervorgelegt wird ein solches Nein nur, wenn eine deutsche
 * Quelle den Titel bei Disney+ führt oder der Kalender einen Disney+-Termin meldet (Kachel).
 */
export function istGebietsNein(b: NeinBeleg): boolean {
  return b.platform === 'disneyplus' && /nicht in deinem Gebiet/i.test(String(b.note ?? ''))
}

export interface NeinFall {
  titleId: number
  platform: PlatformId
  /** Messdatum des Nein. */
  messAm: string
  alterTage: number
  grund: 'frist' | 'kachel' | 'ankuendigung'
  /** Bei `grund: 'kachel'`: der erste Tag der Kachel nach dem Messdatum. */
  kachelAm?: string
  /** Bei `grund: 'ankuendigung'`: die früheste Ankündigung nach der jüngsten Messung. */
  anlass?: { am: string; quelle: string; url?: string }
  /** Bei `grund: 'frist'` mit Stichtag: das Nein stammt aus der Zeit vor dieser Version. */
  vorStichtag?: { version: string; ab: string }
  /** Adresse aus dem Beleg, falls er eine nennt. */
  url?: string
  /** Nur wenn eine Nachmessung die Frist neu startete: ihr Tag und wie lange sie her ist (der Satz nennt sonst nur das alte Messdatum). */
  zuletztAm?: string
  zuletztTage?: number
}

const tag = (b: NeinBeleg): string => String(b.checkedAt ?? '').slice(0, 10)
/** Die jüngste Messung: das spätere von Messdatum und Nachmessung. */
const fristAb = (b: NeinBeleg): string => {
  const nach = String(b.nachgemessenAm ?? '').slice(0, 10)
  return nach > tag(b) ? nach : tag(b)
}
const hatUrteil = (b: NeinBeleg): boolean => b.dub !== undefined || b.available !== undefined
const istNein = (b: NeinBeleg): boolean => b.dub === false || b.available === false

/** Versionen Stelle für Stelle als Zahl vergleichen („4.32.10“ ist neuer als „4.32.1“); negativ, wenn `a` älter ist. */
export function vergleicheVersion(a: string, b: string): number {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return d
  }
  return 0
}

/** Stammt die jüngste Messung aus der Zeit, in der die Erweiterung des Anbieters verlässlich meldet? `undefined`: Anbieter ohne Stichtag. */
export function nachStichtag(b: NeinBeleg): boolean | undefined {
  const stichtag = NEIN_STICHTAG[b.platform as PlatformId]
  if (!stichtag) return undefined
  if (b.version && /^\d+(\.\d+)*$/.test(b.version)) return vergleicheVersion(b.version, stichtag.version) >= 0
  return fristAb(b) >= stichtag.ab
}

/** Je Titel und Anbieter der jüngste Beleg mit Urteil, sofern er ein Nein ist; ein jüngeres Ja hebt das Nein auf. */
export function juengsteNein(belege: NeinBeleg[]): NeinBeleg[] {
  const jung = new Map<string, NeinBeleg>()
  for (const b of belege) {
    if (!hatUrteil(b) || !tag(b)) continue
    const schluessel = `${b.anilistId}|${b.platform}`
    const alt = jung.get(schluessel)
    if (!alt || tag(b) >= tag(alt)) jung.set(schluessel, b)
  }
  return [...jung.values()].filter(istNein)
}

/** Erster Tag nach `messAm` bis heute, an dem der Anbieter für den Titel einen belegten, nicht ausgebliebenen Termin hat. */
function ersteKachelNach(termine: Release[], messAm: string, heute: string): string | undefined {
  let erste: string | undefined
  for (const r of termine) {
    for (const e of expandEvents(r)) {
      if (e.estimated || e.date <= messAm || e.date > heute || istAusgeblieben(e)) continue
      if (!erste || e.date < erste) erste = e.date
    }
  }
  return erste
}

/** Die früheste Ankündigung nach der jüngsten Messung (am Messtag zählt nicht: die Messung kann sie schon gesehen haben). */
function ersterAnlassNach(anlaesse: NeinAnlass[], ab: string, heute: string): NeinAnlass | undefined {
  let erster: NeinAnlass | undefined
  for (const a of anlaesse) if (a.am > ab && a.am <= heute && (!erster || a.am < erster.am)) erster = a
  return erster
}

/** Der Grund, aus dem ein Nein jetzt neu gemessen wird, oder `undefined`. */
function grundFuer(b: NeinBeleg, kachelAm: string | undefined, anlass: NeinAnlass | undefined, heute: string): NeinFall['grund'] | undefined {
  if (kachelAm) return 'kachel'
  if (anlass) return 'ankuendigung'
  if (nachStichtag(b)) return undefined
  return diffDays(fristAb(b), heute) >= NEIN_FRIST_TAGE ? 'frist' : undefined
}

/**
 * Alle Nein, die jetzt neu gemessen werden sollen, das älteste zuerst.
 * `releases` sind die Termine aus `public/data/releases.json`, `anlaesse` die Ankündigungen (`ankuendigungsAnlaesse`);
 * `deutscheQuelle` fehlt = keine bekannt (`istGebietsNein`).
 */
export function neinWiedervorlage(
  belege: NeinBeleg[],
  releases: Release[],
  jetzt: Date,
  anlaesse: NeinAnlass[] = [],
  deutscheQuelle: DeutscheQuelle = () => false,
): NeinFall[] {
  const heute = toIsoDate(jetzt)
  const jeWeg = new Map<string, Release[]>()
  for (const r of releases) {
    const schluessel = `${r.titleId}|${r.platform}`
    jeWeg.set(schluessel, [...(jeWeg.get(schluessel) ?? []), r])
  }
  const anlassJeWeg = new Map<string, NeinAnlass[]>()
  for (const a of anlaesse) {
    const schluessel = `${a.titleId}|${a.platform}`
    anlassJeWeg.set(schluessel, [...(anlassJeWeg.get(schluessel) ?? []), a])
  }
  const faelle: NeinFall[] = []
  for (const b of juengsteNein(belege)) {
    const messAm = tag(b)
    const schluessel = `${b.anilistId}|${b.platform}`
    const kachelAm = ersteKachelNach(jeWeg.get(schluessel) ?? [], messAm, heute)
    const anlass = ersterAnlassNach(anlassJeWeg.get(schluessel) ?? [], fristAb(b), heute)
    const grund = grundFuer(b, kachelAm, anlass, heute)
    if (!grund) continue
    if (grund === 'frist' && istGebietsNein(b) && !deutscheQuelle(b.anilistId, b.platform)) continue
    const stichtag = NEIN_STICHTAG[b.platform as PlatformId]
    faelle.push({
      titleId: b.anilistId,
      platform: b.platform as PlatformId,
      messAm,
      alterTage: diffDays(messAm, heute),
      grund,
      ...(grund === 'kachel' ? { kachelAm } : {}),
      ...(grund === 'ankuendigung' && anlass ? { anlass: { am: anlass.am, quelle: anlass.quelle, ...(anlass.url ? { url: anlass.url } : {}) } } : {}),
      ...(grund === 'frist' && stichtag ? { vorStichtag: { ...stichtag } } : {}),
      ...(b.url ? { url: b.url } : {}),
      ...(fristAb(b) > messAm ? { zuletztAm: fristAb(b), zuletztTage: diffDays(fristAb(b), heute) } : {}),
    })
  }
  return faelle.sort((a, b) => b.alterTage - a.alterTage || a.titleId - b.titleId)
}
