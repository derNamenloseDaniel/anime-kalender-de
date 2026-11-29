import type { Title, WatchLink } from '../../shared/types.ts'
import { urteilSchwesterShop, type Beleglage } from '../../shared/vermutung-beleg.ts'
import { robotsErlaubt } from './akibapass-sprache.ts'

/**
 * **Die Sprache eines freenet-meinVOD-Films steht im Katalog-Aufruf `ajax/GetItem.json`** (Daniel, 29.11.2026, F166 A; Aura: die Filmseite ist nur eine
 * JS-Hülle, der Browser holt `languages: ["Deutsch"]` von dort). `/ajax/` ist in der robots.txt offen, `Crawl-delay: 300`. Der Sammler
 * (`pipeline/fetch-freenet-sprache.ts`) fragt mehrere Kennungen je Abruf (`id=a,b,c`), dieser Teil liest die Antwort und trägt den Befund ein.
 * Nur Filme (`-mo<Zahl>`): Serienstaffeln (`-se<Zahl>`) tragen im Katalog keine Sprache (Mushi-Shi S01, 29.11.2026), ihre Wege bleiben unberührt.
 */
export type FreenetSprache = 'de' | 'offen'
export type FreenetBefund = { sprache: FreenetSprache; am: string; sprachen: string[] }
export type FreenetDatei = { geholtAm?: string; items: Record<string, FreenetBefund> }

export const istFreenetWeg = (w: Pick<WatchLink, 'name'>): boolean => /^freenet meinvod$/i.test(w.name)

/** `…/aura-koga-maryuins-last-war-mo43752638` → `mo43752638`; Serien (`se…`) und fremde Adressen: undefined. */
export function freenetFilmKennung(url: string): string | undefined {
  if (!URL.canParse(url)) return undefined
  return /-(mo\d+)$/.exec(new URL(url).pathname.replace(/\/$/, ''))?.[1]
}

/**
 * `languages: ["Deutsch"]` → de; alles andere → offen, mit den gelesenen Sprachen am Befund. „Kein Deutsch“ (nur Japanisch u. Ä.) bleibt offen: Nur „Deutsch“ ist an
 * echten Filmen gemessen (29.11.2026), keine andere Schreibweise und kein Film, den freenet nur als OmU führt; ein `dub: false` wäre geraten.
 */
export function spracheAusItem(item: { languages?: unknown }): { sprache: FreenetSprache; sprachen: string[] } {
  const sprachen = Array.isArray(item.languages) ? item.languages.filter((s): s is string => typeof s === 'string' && s.trim() !== '') : []
  if (sprachen.some((s) => /^deutsch$/i.test(s.trim()))) return { sprache: 'de', sprachen }
  return { sprache: 'offen', sprachen }
}

/**
 * Eine Antwort von `GetItem.json` → ein Befund je angefragter Kennung, auch „offen“ und für Kennungen ohne Item in der Antwort: Mit `am` rückt die Kennung
 * hinter die ungelesenen, statt jeden Lauf wieder zuerst zu kommen. `Status.Code` ≠ 0 oder fremde Gestalt → nichts (nächster Lauf fragt wieder).
 */
export function befundeAusAntwort(json: unknown, angefragt: string[], heute: string): Record<string, FreenetBefund> {
  const antwort = json as { items?: { id?: unknown; languages?: unknown }[]; Status?: { Code?: unknown } } | null
  const aus: Record<string, FreenetBefund> = {}
  if (!antwort || antwort.Status?.Code !== 0 || !Array.isArray(antwort.items)) return aus
  for (const k of angefragt) {
    const item = antwort.items.find((i) => i?.id === k)
    aus[k] = { ...spracheAusItem(item ?? {}), am: heute }
  }
  return aus
}

export const FRIST_TAGE = 28
const tageSeit = (iso: string, heute: string): number => (Date.parse(heute) - Date.parse(iso)) / 864e5

/** Kennungen, die dran sind: nie gelesene zuerst, dann die ältesten; was jünger als `FRIST_TAGE` ist, bleibt. */
export function reihenfolge(kennungen: string[], datei: FreenetDatei, heute: string): string[] {
  const alter = (k: string): number => (datei.items[k] ? tageSeit(datei.items[k].am, heute) : Infinity)
  return kennungen.filter((k) => alter(k) > FRIST_TAGE).sort((a, b) => alter(b) - alter(a))
}

/** `mehrfolgig`: „Anime <id> (<Kennung>)“ je Weg mit Befund an einem Titel mit mehr als einer Folge. */
export type Anwendung = { de: number; mehrfolgig: string[] }

/** Urteil über den Marker „laut Schwester-Shop“ eines freenet-Wegs aus dem Katalogbefund; `bleibt` ohne Befund. */
export function freenetUrteil(w: WatchLink, datei: FreenetDatei): Beleglage {
  const k = freenetFilmKennung(w.url)
  return urteilSchwesterShop(k ? datei.items[k]?.sprache : undefined)
}

/**
 * Trägt den Befund an den freenet-Film-Weg ein: Deutsch → `dubRanges` Folge 1 (belegt, löst „laut Schwester-Shop“ ab), nur bei einem Titel mit genau einer Folge
 * (ein Film-Weg belegt nicht, welche Folge eines längeren Titels er meint, `mehrfolgig`). Ein Befund löst den Marker auch dort ab (`urteilSchwesterShop`).
 * Ein Weg mit eigener Angabe und ein Weg ohne Befund bleiben, wie sie sind.
 */
export function setzeFreenetSprache(titles: Iterable<Title>, datei: FreenetDatei): Anwendung {
  const z: Anwendung = { de: 0, mehrfolgig: [] }
  for (const t of titles) {
    for (const w of t.watchLinks ?? []) {
      if (!istFreenetWeg(w) || w.dubRanges?.length || freenetUrteil(w, datei) === 'bleibt') continue
      delete w.dubAbgeleitet
      if (t.episodes !== 1) { z.mehrfolgig.push(`Anime ${t.id} (${freenetFilmKennung(w.url)})`); continue }
      w.dubRanges = [{ from: 1, to: 1, dub: true }]
      z.de++
    }
  }
  return z
}

/** `Crawl-delay` (Sekunden) der für uns geltenden Gruppen der robots.txt, das größte; ohne Angabe undefined. */
export function crawlDelaySekunden(robots: string, agent: string): number | undefined {
  let gilt = false
  let vorherigeZeileAgent = false
  let delay: number | undefined
  for (const zeile of robots.split(/\r?\n/)) {
    const [, feld, wert] = /^\s*([A-Za-z-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(zeile) ?? []
    if (!feld) continue
    if (feld.toLowerCase() === 'user-agent') {
      const trifft = wert === '*' || agent.toLowerCase().includes(wert.toLowerCase())
      gilt = vorherigeZeileAgent ? gilt || trifft : trifft
      vorherigeZeileAgent = true
      continue
    }
    vorherigeZeileAgent = false
    if (gilt && feld.toLowerCase() === 'crawl-delay' && wert !== '' && Number.isFinite(Number(wert))) delay = Math.max(delay ?? 0, Number(wert))
  }
  return delay
}

/** Abstand und Größe: `Crawl-delay: 300` der robots.txt; die Kennungen je Abruf sind an drei Kennungen gemessen (29.11.2026), fünf sind die Wahl. */
export const ABSTAND_MS = 300_000
export const JE_ABRUF = 5
export const MAX_ABRUFE = 58

export type Abruf = {
  holeRobots: () => Promise<{ status: number; text: string }>
  holeItems: (kennungen: string[]) => Promise<{ status: number; json: () => Promise<unknown> }>
  /** Wartet `ms` Millisekunden (Mindestabstand zwischen zwei Abrufen). */
  pause: (ms: number) => Promise<void>
}
export type Lauf = { abrufe: number; gelesen: number; pausiert: boolean; abstandMs: number }

/**
 * Holt die Kennungen in Gruppen, mit `pause()` nach jedem Abruf (auch nach robots.txt). 403/429 beendet den Lauf (Pause, nie Befund),
 * ein anderer Fehler überspringt die Gruppe; `nachAbruf` bekommt jeden Befund sofort (der Stand wird nach jedem Abruf geschrieben).
 */
export async function holeFreenetItems(kennungen: string[], abruf: Abruf, heute: string, warn: (t: string) => void, nachAbruf: (b: Record<string, FreenetBefund>) => void): Promise<Lauf> {
  const lauf: Lauf = { abrufe: 0, gelesen: 0, pausiert: false, abstandMs: ABSTAND_MS }
  if (!kennungen.length) return lauf
  try {
    const robots = await abruf.holeRobots()
    if (robots.status !== 200 && robots.status !== 404) throw new Error(`HTTP ${robots.status}`)
    const text = robots.status === 200 ? robots.text : ''
    if (!robotsErlaubt(text, '/ajax/GetItem.json', 'anime-kalender-de')) { warn('robots.txt sperrt /ajax/GetItem.json'); return lauf }
    lauf.abstandMs = Math.max(ABSTAND_MS, (crawlDelaySekunden(text, 'anime-kalender-de') ?? 0) * 1000)
  } catch (fehler) {
    warn(`robots.txt von freenet nicht lesbar, Lauf ruht: ${(fehler as Error).message}`)
    return lauf
  }
  await abruf.pause(lauf.abstandMs)
  for (let i = 0; i < kennungen.length && lauf.abrufe < MAX_ABRUFE; i += JE_ABRUF) {
    const gruppe = kennungen.slice(i, i + JE_ABRUF)
    lauf.abrufe++
    try {
      const antwort = await abruf.holeItems(gruppe)
      if (antwort.status === 403 || antwort.status === 429) { warn(`HTTP ${antwort.status} bei freenet: Pause, Rest im nächsten Lauf`); lauf.pausiert = true; break }
      if (antwort.status < 200 || antwort.status >= 300) warn(`freenet GetItem ${gruppe.join(',')}: HTTP ${antwort.status}`)
      else {
        const b = befundeAusAntwort(await antwort.json(), gruppe, heute)
        lauf.gelesen += Object.keys(b).length
        nachAbruf(b)
      }
    } catch (fehler) {
      warn(`freenet GetItem ${gruppe.join(',')}: ${(fehler as Error).message}`)
    }
    if (i + JE_ABRUF < kennungen.length && lauf.abrufe < MAX_ABRUFE) await abruf.pause(lauf.abstandMs)
  }
  return lauf
}
