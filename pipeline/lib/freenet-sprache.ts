import type { Title, WatchLink } from '../../shared/types.ts'
import { robotsErlaubt } from './akibapass-sprache.ts'

/**
 * **Die Sprache eines freenet-meinVOD-Films steht im Katalog-Aufruf `ajax/GetItem.json`** (Daniel, 29.11.2026, F166 A; Aura: die Filmseite ist nur eine
 * JS-Hülle, der Browser holt `languages: ["Deutsch"]` von dort). `/ajax/` ist in der robots.txt offen, `Crawl-delay: 300`. Der Sammler
 * (`pipeline/fetch-freenet-sprache.ts`) fragt mehrere Kennungen je Abruf (`id=a,b,c`), dieser Teil liest die Antwort und trägt den Befund ein.
 * Nur Filme (`-mo<Zahl>`): Serienstaffeln (`-se<Zahl>`) tragen im Katalog keine Sprache (Mushi-Shi S01, 29.11.2026), ihre Wege bleiben unberührt.
 */
export type FreenetSprache = 'de' | 'ohne-deutsch' | 'offen'
export type FreenetBefund = { sprache: FreenetSprache; am: string; sprachen: string[] }
export type FreenetDatei = { geholtAm?: string; items: Record<string, FreenetBefund> }

export const istFreenetWeg = (w: WatchLink): boolean => /^freenet meinvod$/i.test(w.name)

/** `…/aura-koga-maryuins-last-war-mo43752638` → `mo43752638`; Serien (`se…`) und fremde Adressen: undefined. */
export function freenetFilmKennung(url: string): string | undefined {
  try {
    return /-(mo\d+)$/.exec(new URL(url).pathname.replace(/\/$/, ''))?.[1]
  } catch {
    return undefined
  }
}

/** `languages: ["Deutsch"]` → de; nur andere Sprachen → ohne-deutsch; leer, fehlend oder uneindeutig („Deutsch (AD)“ ohne reines „Deutsch“) → offen. */
export function spracheAusItem(item: { languages?: unknown }): { sprache: FreenetSprache; sprachen: string[] } {
  const sprachen = Array.isArray(item.languages) ? item.languages.filter((s): s is string => typeof s === 'string' && s.trim() !== '') : []
  if (sprachen.some((s) => /^deutsch$/i.test(s.trim()))) return { sprache: 'de', sprachen }
  if (sprachen.length && !sprachen.some((s) => /deutsch/i.test(s))) return { sprache: 'ohne-deutsch', sprachen }
  return { sprache: 'offen', sprachen }
}

/** Eine Antwort von `GetItem.json` → Befunde nur für die angefragten Kennungen mit gelesener Sprache; `Status.Code` ≠ 0 oder fremde Gestalt → nichts. */
export function befundeAusAntwort(json: unknown, angefragt: string[], heute: string): Record<string, FreenetBefund> {
  const antwort = json as { items?: { id?: unknown; languages?: unknown }[]; Status?: { Code?: unknown } } | null
  const aus: Record<string, FreenetBefund> = {}
  if (!antwort || antwort.Status?.Code !== 0 || !Array.isArray(antwort.items)) return aus
  for (const item of antwort.items) {
    if (typeof item?.id !== 'string' || !angefragt.includes(item.id)) continue
    const b = spracheAusItem(item)
    if (b.sprache !== 'offen') aus[item.id] = { ...b, am: heute }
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

export type Anwendung = { de: number; ohneDeutsch: number; mehrfolgig: number }

/**
 * Trägt den Befund an den freenet-Film-Weg ein: Deutsch → `dubRanges` Folge 1 (belegt, löst „laut Schwester-Shop“ ab); keine deutsche Sprache →
 * `dub: false`. Nur bei einem Titel mit genau einer Folge (ein Film-Weg belegt nicht, welche Folge eines längeren Titels er meint, `mehrfolgig`).
 * Ein Weg mit eigener Angabe und ein Weg ohne Befund bleiben, wie sie sind.
 */
export function setzeFreenetSprache(titles: Iterable<Title>, datei: FreenetDatei): Anwendung {
  const z: Anwendung = { de: 0, ohneDeutsch: 0, mehrfolgig: 0 }
  for (const t of titles) {
    for (const w of t.watchLinks ?? []) {
      if (!istFreenetWeg(w) || w.dubRanges?.length) continue
      const k = freenetFilmKennung(w.url)
      const b = k ? datei.items[k] : undefined
      if (!b || b.sprache === 'offen') continue
      if (t.episodes !== 1) { z.mehrfolgig++; continue }
      w.dubRanges = [{ from: 1, to: 1, dub: b.sprache === 'de' }]
      delete w.dubAbgeleitet
      if (b.sprache === 'de') z.de++
      else z.ohneDeutsch++
    }
  }
  return z
}

/** Abstand und Größe: `Crawl-delay: 300` der robots.txt; die Kennungen je Abruf sind an drei Kennungen gemessen (29.11.2026), fünf sind die Wahl. */
export const ABSTAND_MS = 300_000
export const JE_ABRUF = 5
export const MAX_ABRUFE = 58

export type Abruf = {
  holeRobots: () => Promise<{ status: number; text: string }>
  holeItems: (kennungen: string[]) => Promise<{ status: number; json: () => Promise<unknown> }>
  pause: () => Promise<void>
}
export type Lauf = { abrufe: number; gelesen: number; pausiert: boolean }

/**
 * Holt die Kennungen in Gruppen, mit `pause()` nach jedem Abruf (auch nach robots.txt). 403/429 beendet den Lauf (Pause, nie Befund),
 * ein anderer Fehler überspringt die Gruppe; `nachAbruf` bekommt jeden Befund sofort (der Stand wird nach jedem Abruf geschrieben).
 */
export async function holeFreenetItems(kennungen: string[], abruf: Abruf, heute: string, warn: (t: string) => void, nachAbruf: (b: Record<string, FreenetBefund>) => void): Promise<Lauf> {
  const lauf: Lauf = { abrufe: 0, gelesen: 0, pausiert: false }
  if (!kennungen.length) return lauf
  try {
    const robots = await abruf.holeRobots()
    if (robots.status !== 200 && robots.status !== 404) throw new Error(`HTTP ${robots.status}`)
    if (!robotsErlaubt(robots.status === 200 ? robots.text : '', '/ajax/GetItem.json', 'anime-kalender-de')) { warn('robots.txt sperrt /ajax/GetItem.json'); return lauf }
  } catch (fehler) {
    warn(`robots.txt von freenet nicht lesbar, Lauf ruht: ${(fehler as Error).message}`)
    return lauf
  }
  await abruf.pause()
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
    if (i + JE_ABRUF < kennungen.length && lauf.abrufe < MAX_ABRUFE) await abruf.pause()
  }
  return lauf
}
