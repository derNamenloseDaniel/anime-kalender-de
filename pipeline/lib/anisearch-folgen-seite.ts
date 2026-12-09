/**
 * Die Folgen aus der Episodenseite von aniSearch lesen (`/anime/<id>/episodes`).
 * Ohne Netz und Dateizugriff, damit Tests die Seite als Fixture einspeisen können.
 */
import { istKalenderTag } from './kalender-tag.ts'

/** Eine Folge, wie aniSearch sie führt. */
export interface AsFolge {
  /** Die Nummer **innerhalb dieses Eintrags** — bei uns wie dort ab 1. */
  nr: number
  /** Japanische Erstausstrahlung, ISO. Der Anker über Anbieter hinweg. */
  datum?: string
  minuten?: number
  /** Der deutsche Titel — der Anker, den kein Anbieter neu vergibt. */
  de?: string
  en?: string
  ja?: string
}

/**
 * „14. Jul 2016" → „2016-07-14".
 *
 * aniSearch schreibt deutsche Monatskürzel. Ein Datum ohne Tag („Jul 2016")
 * kommt vor und wird verworfen — ein halbes Datum ist als Anker wertlos. Ebenso ein Tag, den es im Kalender nicht gibt
 * („32. Jan 2016", „30. Feb 2016", „29. Feb 2015"): Nichtauskunft statt eines falschen Ankers.
 */
const MONATE: Record<string, string> = {
  jan: '01', feb: '02', mär: '03', mar: '03', apr: '04', mai: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', okt: '10', nov: '11', dez: '12',
}
export function alsIso(text: string): string | undefined {
  const t = (text ?? '').replace(/&nbsp;/g, ' ').trim()
  const m = /^(\d{1,2})\.\s*([A-Za-zÄäÖöÜü]{3,})\.?\s*(\d{4})$/.exec(t)
  if (!m) return undefined
  const monat = MONATE[m[2].slice(0, 3).toLowerCase()]
  if (!monat) return undefined
  if (!istKalenderTag(Number(m[3]), Number(monat), Number(m[1]))) return undefined
  return `${m[3]}-${monat}-${m[1].padStart(2, '0')}`
}

/* Nur diese beiden, wie im Bestand seit 29.08.2026 (`&quot;` bleibt stehen); eine andere Entitäten-Behandlung wäre eine eigene Verhaltensänderung. */
function klartext(roh: string): string {
  return roh.replace(/<[^>]*>/g, '').replace(/&#039;/g, "'").replace(/&amp;/g, '&').trim()
}

/**
 * Eine Karte (`<article class="episode-card">`, seit 30.11.2026 statt der Tabellenzeile) → Folge.
 *
 * Je Sprache steht ein Block `episode-translation lang="xx"` mit Titel und Meta (Laufzeit, bei
 * Japanisch zusätzlich die Erstausstrahlung). Eine Karte ohne Blöcke (Film) trägt nur die Nummer.
 */
function ausKarte(karte: string): AsFolge | undefined {
  const nr = Number(/itemprop="episodeNumber"[^>]*>\s*(\d+)/.exec(karte)?.[1])
  if (!Number.isFinite(nr)) return undefined

  const titel: Record<string, string> = {}
  const bloecke: Record<string, string> = {}
  for (const b of karte.split('<div class="episode-translation" lang="').slice(1)) {
    const sprache = b.slice(0, 2)
    bloecke[sprache] = b
    const text = klartext(/<span class="episode-title[^"]*" itemprop="name">([\s\S]*?)<\/span>/.exec(b)?.[1] ?? '')
    if (text) titel[sprache] = text
  }

  /* Maßgeblich ist der japanische Block — er trägt die Erstausstrahlung; die Laufzeit steht in jedem. */
  const meta = (sprache: string) => [...(bloecke[sprache] ?? '').matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1])
  const datum = meta('ja').map(alsIso).find(Boolean)
  const minutenText = [...meta('ja'), ...Object.keys(bloecke).flatMap(meta)].find((s) => /\d+\s*min/i.test(s))
  const minuten = Number(/(\d+)\s*min/i.exec(minutenText ?? '')?.[1])

  return { nr, datum, minuten: Number.isFinite(minuten) ? minuten : undefined, de: titel.de, en: titel.en, ja: titel.ja }
}

/** Die Folgen aus der Seite lesen: eine Karte je Folge, Reihenfolge der Seite. */
export function ausSeite(html: string): AsFolge[] {
  const karten = html.split('<article class="episode-card"').slice(1)
  return karten.flatMap((roh) => ausKarte(roh.slice(0, roh.indexOf('</article>'))) ?? [])
}
