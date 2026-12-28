/**
 * Holt die TV-Guides von Anime2You (REST) und speichert sie roh im Programmbestand (`data/tv-programm.json`, Feld `guides`). Gelesen wird ein Guide
 * erst wieder, wenn Anime2You ihn ändert (oder wir mehr daraus lesen, `LESART`); dann ersetzt die neue Lesung die alte (Ausfälle und Korrekturen). Titel und Zählung ordnet erst der Bau zu
 * (`tv-guide-sendungen.ts`): Ein Titel, den der Bestand später bekommt, zählt so ohne neuen Abruf.
 */
import { addDays } from '../../shared/time.ts'
import { LESART, guideEintraege, guideWoche, wochenMontag, type GuideEintrag } from './tv-guide-anime2you.ts'
import { log, warn } from './util.ts'

const BASIS = 'https://www.anime2you.de/wp-json/wp/v2/posts'
const UA = 'Mozilla/5.0 (compatible; anime-kalender.de/1.0; +https://anime-kalender.de)'
/** Die jüngsten Guides (acht Wochen), damit ein ausgefallener Lauf die Lücke nachholt. */
const GUIDES = 8
const PAUSE_MS = 3000
/** So lange bleibt ein Guide im Bestand, wie die Sendungen der Programmseiten. */
const HALTEN_TAGE = 120

export interface Guide {
  /** Änderungsstand bei Anime2You, der gelesen ist. */
  geaendert: string
  gelesenAm: string
  /** Mit welcher Fassung des Lesers (`LESART`); fehlt bei Lesungen vor dem 28.12.2026. */
  lesart?: number
  montag: string
  link: string
  sender: string[]
  eintraege: GuideEintrag[]
}
/** Artikelkennung → Guide. */
export type Guides = Record<string, Guide>

export interface GuideUmfeld {
  abruf: typeof fetch
  heute: string
  pause?: () => Promise<void>
}

export interface GuideLauf {
  guides: Guides
  /** Zahl der gespeicherten Einträge aller Guides. */
  eintraege: number
  /** Sender, deren Programm der laufenden Woche gelesen ist. */
  gelesen: string[]
  fehler?: string
}

interface GuideKopf {
  id: number
  modified: string
  title: { rendered: string }
}

async function json<T>(abruf: typeof fetch, url: string): Promise<T> {
  const r = await abruf(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

/** Liest einen Guide; ohne eine einzige Sendung gilt er als nicht gelesen (Seite umgebaut), dann bleibt die alte Lesung. */
async function liesGuide(kopf: GuideKopf, u: GuideUmfeld): Promise<Guide> {
  const woche = guideWoche(kopf.title.rendered)!
  const post = await json<{ link: string; content: { rendered: string } }>(u.abruf, `${BASIS}/${kopf.id}?_fields=link,content`)
  const lesung = guideEintraege(post.content.rendered, woche)
  if (!lesung.eintraege.length) throw new Error(`keine Sendung gelesen, Seite umgebaut? ${post.link}`)
  log(`TV-Guide KW ${woche.kw}/${woche.jahr}: ${lesung.eintraege.length} Sendungen gelesen (${lesung.sender.join(', ')})`)
  if (lesung.unklar.length) warn(`TV-Guide KW ${woche.kw}/${woche.jahr}: ${lesung.unklar.length} Zeilen nicht übernommen: ${lesung.unklar.join(' · ')}`)
  return { geaendert: kopf.modified, gelesenAm: u.heute, lesart: LESART, montag: wochenMontag(woche.jahr, woche.kw), link: post.link, sender: lesung.sender, eintraege: lesung.eintraege }
}

/** Die Köpfe der jüngsten Guides; keiner in der Antwort heißt Suche oder Überschrift geändert, nicht „nichts Neues“. */
async function guideKoepfe(abruf: typeof fetch): Promise<GuideKopf[]> {
  const liste = await json<GuideKopf[]>(abruf, `${BASIS}?search=TV-Guide&search_columns=post_title&per_page=${GUIDES}&_fields=id,modified,title`)
  const koepfe = liste.filter((k) => guideWoche(k.title.rendered))
  if (!koepfe.length) throw new Error(`kein TV-Guide unter ${liste.length} Artikeln`)
  return koepfe
}

/** Sucht die jüngsten Guides und liest die neuen, die geänderten und die mit einer älteren Lesart; ein Fehler lässt die gespeicherte Lesung stehen, und der nächste Lauf versucht es wieder. */
export async function guidesLesen(alt: Guides, u: GuideUmfeld): Promise<GuideLauf> {
  const guides: Guides = Object.fromEntries(Object.entries(alt).filter(([, g]) => g.montag >= addDays(u.heute, -HALTEN_TAGE)))
  const fehler: string[] = []
  const pause = u.pause ?? (() => new Promise<void>((ok) => setTimeout(ok, PAUSE_MS)))
  try {
    for (const kopf of await guideKoepfe(u.abruf)) {
      const da = guides[kopf.id]
      if (da?.geaendert === kopf.modified && da.lesart === LESART) continue
      await pause()
      try {
        guides[kopf.id] = await liesGuide(kopf, u)
      } catch (err) {
        fehler.push(`Guide ${kopf.id}: ${(err as Error).message}`)
      }
    }
  } catch (err) {
    fehler.push(`Guide-Liste: ${(err as Error).message}`)
  }
  for (const f of fehler) warn(`TV-Guide: ${f}`)
  const alle = Object.values(guides)
  const laufend = alle.filter((g) => g.montag <= u.heute && u.heute < addDays(g.montag, 7))
  return {
    guides,
    eintraege: alle.reduce((n, g) => n + g.eintraege.length, 0),
    gelesen: [...new Set(laufend.flatMap((g) => g.sender))],
    ...(fehler.length ? { fehler: fehler.join('; ') } : {}),
  }
}
