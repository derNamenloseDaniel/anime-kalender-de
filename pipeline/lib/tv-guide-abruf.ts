/**
 * Holt die TV-Guides von Anime2You (REST) und führt sie als Sendungen im Programmbestand (`data/tv-programm.json`). Gelesen wird ein Guide erst
 * wieder, wenn Anime2You ihn ändert; dann ersetzt die neue Lesung seine Sendungen (Ausfälle und Korrekturen). Lesen: `tv-guide-anime2you.ts`.
 */
import type { Title } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { guideEintraege, guideWoche, staffelDerNummer, type GuideEintrag } from './tv-guide-anime2you.ts'
import { log, warn } from './util.ts'

const BASIS = 'https://www.anime2you.de/wp-json/wp/v2/posts'
const UA = 'Mozilla/5.0 (compatible; anime-kalender.de/1.0; +https://anime-kalender.de)'
/** Die jüngsten Guides (acht Wochen), damit ein neuer oder ausgefallener Lauf die Lücke nachholt. */
const GUIDES = 8
const PAUSE_MS = 3000
/** So nah beieinander meinen Guide und Programmseite dieselbe Ausstrahlung. */
const GLEICH_MINUTEN = 10

/** Guide-Kennung → Änderungsstand, der schon gelesen ist. */
export type GuideStand = Record<string, string>
type Bestand = Record<string, TvSendung>

export interface GuideUmfeld {
  abruf: typeof fetch
  titles: Map<number, Title>
  zuordnen: (titel: string) => number | undefined
  /** Berliner Zeitversatz eines Tages („+01:00“). */
  versatz: (tag: string) => string
  heute: string
  pause?: () => Promise<void>
}

async function json<T>(abruf: typeof fetch, url: string): Promise<T> {
  const r = await abruf(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

const schluessel = (woche: string, e: GuideEintrag): string => `a2y_${woche}+${e.sender}+${e.tag}T${e.zeit}+${e.titel}+${e.nr}`

/** Die Sendungen eines Guides ersetzen die seiner früheren Lesung. */
function uebernehmen(eintraege: GuideEintrag[], woche: string, quelle: string, bestand: Bestand, u: GuideUmfeld): { neu: number; unbekannt: Set<string> } {
  const frueher = new Map(Object.entries(bestand).filter(([k]) => k.startsWith(`a2y_${woche}+`)))
  for (const k of frueher.keys()) delete bestand[k]
  const unbekannt = new Set<string>()
  let neu = 0
  for (const e of eintraege) {
    const id = u.zuordnen(e.titel)
    const ziel = id === undefined ? undefined : staffelDerNummer(id, e.nr, u.titles)
    if (!ziel) {
      unbekannt.add(e.titel)
      continue
    }
    const k = schluessel(woche, e)
    if (!frueher.has(k)) neu++
    bestand[k] = {
      titleId: ziel.titleId,
      titel: e.titel,
      sender: e.sender,
      start: `${e.tag}T${e.zeit}:00${u.versatz(e.tag)}`,
      ende: `${e.ende.tag}T${e.ende.zeit}:00${u.versatz(e.ende.tag)}`,
      gesehenAm: frueher.get(k)?.gesehenAm ?? u.heute,
      staffelFolge: ziel.nr,
      quelle,
    }
  }
  return { neu, unbekannt }
}

/** Führt eine andere Quelle dieselbe Ausstrahlung, fällt die Guide-Sendung weg (sonst stünde sie doppelt am Termin). */
export function doppelteEntfernen(bestand: Bestand): number {
  const andere = new Map<string, number[]>()
  const platz = (s: TvSendung): string => `${s.sender}|${s.titel.toLowerCase()}`
  for (const [k, s] of Object.entries(bestand)) if (!k.startsWith('a2y_')) andere.set(platz(s), [...(andere.get(platz(s)) ?? []), Date.parse(s.start)])
  let weg = 0
  for (const [k, s] of Object.entries(bestand)) {
    if (!k.startsWith('a2y_') || !andere.get(platz(s))?.some((t) => Math.abs(t - Date.parse(s.start)) <= GLEICH_MINUTEN * 60_000)) continue
    delete bestand[k]
    weg++
  }
  return weg
}

interface GuideKopf {
  id: number
  modified: string
  title: { rendered: string }
}

/** Liest einen Guide in den Bestand; `false`, wenn er nichts hergab (dann bleibt der alte Stand, und der nächste Lauf liest ihn wieder). */
async function liesGuide(kopf: GuideKopf, bestand: Bestand, u: GuideUmfeld): Promise<{ ok: boolean; neu: number }> {
  const woche = guideWoche(kopf.title.rendered)!
  const name = `${woche.jahr}-${String(woche.kw).padStart(2, '0')}`
  const post = await json<{ link: string; content: { rendered: string } }>(u.abruf, `${BASIS}/${kopf.id}?_fields=link,content`)
  const lesung = guideEintraege(post.content.rendered, woche)
  if (!lesung.eintraege.length) {
    warn(`TV-Guide KW ${name}: keine Serienfolge gelesen — Seite umgebaut? ${post.link}`)
    return { ok: false, neu: 0 }
  }
  const { neu, unbekannt } = uebernehmen(lesung.eintraege, name, post.link, bestand, u)
  log(`TV-Guide KW ${name}: ${lesung.eintraege.length} Folgen gelesen, ${neu} neu${unbekannt.size ? `; ohne Titel im Bestand: ${[...unbekannt].join(', ')}` : ''}`)
  if (lesung.unklar.length) warn(`TV-Guide KW ${name}: ${lesung.unklar.length} Zeilen ohne eindeutigen Tag: ${lesung.unklar.join(' · ')}`)
  return { ok: true, neu }
}

export interface GuideLauf {
  neu: number
  stand: GuideStand
  /** Sender mit einer Guide-Sendung ab heute: ihr Programm ist gelesen. */
  gelesen: string[]
  fehler?: string
}

/** Sucht die jüngsten Guides und liest die neuen und geänderten in den Bestand. */
export async function guidesLesen(bestand: Bestand, alt: GuideStand, u: GuideUmfeld): Promise<GuideLauf> {
  const stand: GuideStand = {}
  const fehler: string[] = []
  let neu = 0
  const pause = u.pause ?? (() => new Promise<void>((ok) => setTimeout(ok, PAUSE_MS)))
  try {
    const liste = await json<GuideKopf[]>(u.abruf, `${BASIS}?search=TV-Guide&search_columns=post_title&per_page=${GUIDES}&_fields=id,modified,title`)
    /* Älteste zuerst: Die jüngere Lesung gewinnt. */
    for (const kopf of liste.filter((k) => guideWoche(k.title.rendered)).reverse()) {
      if (alt[kopf.id] === kopf.modified) {
        stand[kopf.id] = kopf.modified
        continue
      }
      await pause()
      try {
        const g = await liesGuide(kopf, bestand, u)
        neu += g.neu
        if (g.ok) stand[kopf.id] = kopf.modified
        else fehler.push(`Guide ${kopf.id} ohne Folgen`)
      } catch (err) {
        fehler.push(`Guide ${kopf.id}: ${(err as Error).message}`)
      }
    }
  } catch (err) {
    fehler.push(`Guide-Liste: ${(err as Error).message}`)
    Object.assign(stand, alt)
  }
  for (const f of fehler) warn(`TV-Guide: ${f}`)
  const doppelt = doppelteEntfernen(bestand)
  if (doppelt) log(`TV-Guide: ${doppelt} Sendungen führt schon eine andere Quelle`)
  const gelesen = [...new Set(Object.entries(bestand).filter(([k, s]) => k.startsWith('a2y_') && s.start.slice(0, 10) >= u.heute).map(([, s]) => s.sender))]
  return { neu, stand, gelesen, ...(fehler.length ? { fehler: fehler.join('; ') } : {}) }
}
