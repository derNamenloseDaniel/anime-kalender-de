/**
 * Die Folgen aus der Episodenseite von aniSearch lesen (`/anime/<id>/episodes`).
 * Ohne Netz und Dateizugriff, damit Tests die Seite als Fixture einspeisen können.
 */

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
 * kommt vor und wird verworfen — ein halbes Datum ist als Anker wertlos.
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
  return `${m[3]}-${monat}-${m[1].padStart(2, '0')}`
}

/**
 * Die Folgen aus der Seite lesen.
 *
 * Gearbeitet wird über die `itemprop`-Auszeichnungen, nicht über Klassennamen:
 * Sie sind schema.org und ändern sich mit dem Aussehen der Seite nicht.
 */
export function ausSeite(html: string): AsFolge[] {
  const folgen: AsFolge[] = []
  const zeilen = html.split('<tr data-episode="true"').slice(1)
  for (const roh of zeilen) {
    const zeile = roh.slice(0, roh.indexOf('</tr>') + 5)
    const nr = Number(/itemprop="episodeNumber"[^>]*>\s*<b>(\d+)/.exec(zeile)?.[1])
    if (!Number.isFinite(nr)) continue

    const titel: Record<string, string> = {}
    for (const t of zeile.matchAll(/<span itemprop="name" lang="(ja|en|de)"[^>]*>([\s\S]*?)<\/span>/g)) {
      const text = t[2].replace(/<[^>]*>/g, '').replace(/&#039;/g, "'").replace(/&amp;/g, '&').trim()
      if (text && text !== '&nbsp;') titel[t[1]] = text
    }

    /*
      Datum und Laufzeit stehen je Sprache; maßgeblich ist die japanische Spalte
      — sie trägt die Erstausstrahlung, die deutschen Spalten sind meist leer.
    */
    const datumZelle = /data-title="Veröffentlichung"([\s\S]*?)<\/td>/.exec(zeile)?.[1] ?? ''
    const datumJa = /lang="ja">([^<]*)</.exec(datumZelle)?.[1] ?? ''
    const minutenZelle = /data-title="Laufzeit"([\s\S]*?)<\/td>/.exec(zeile)?.[1] ?? ''
    const minuten = Number(/(\d+)\s*min/i.exec(minutenZelle)?.[1])

    folgen.push({
      nr,
      datum: alsIso(datumJa),
      minuten: Number.isFinite(minuten) ? minuten : undefined,
      de: titel.de,
      en: titel.en,
      ja: titel.ja,
    })
  }
  return folgen
}
