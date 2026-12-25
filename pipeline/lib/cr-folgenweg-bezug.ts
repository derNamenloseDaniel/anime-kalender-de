/**
 * **Die Folgenweg-Regel für die Bezugswege** (`watchLinks`, 25.12.2026). JustWatch legt auch dort `/watch/`-Adressen an, oft die erste Folge in
 * englischer oder portugiesischer Fassung (Last Exile: eine Folge der zweiten Staffel). Zu ihnen gibt es keinen Sammler-Befund; welcher Reihe die
 * Folge gehört, sagt die gespeicherte Rohantwort (`data/crunchyroll-raw`). Ohne Rohantwort bleibt der Weg, wie er ist.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'
import type { Title, WatchLink } from '../../shared/types.ts'
import { folgenKennung, mehrereFolgen, namenVon, reihenAdresse, type FolgenwegeErgebnis } from './cr-folgenweg.ts'
import { serienNachKennung } from './cr-nein-ueberholt.ts'
import type { CrSerie } from './crunchyroll-dub.ts'
import { ROOT, warn } from './util.ts'

export interface RohReihe {
  seriesId: string
  /** Alle Staffeltitel der Reihe, aus dem deutschen und dem übrigen Abruf. */
  staffeln: Set<string>
}

type RohDatei = {
  seriesId?: string
  seasons?: { items?: { title?: string }[]; data?: { title?: string }[] }
  episodes?: Record<string, { items?: RohFolge[]; data?: RohFolge[] }>
}
type RohFolge = { id?: string; versions?: { guid?: string }[] | null }

/** Sucht die Folgenkennungen in den Rohantworten; entpackt alle Dateien, liest aber nur die mit einem Treffer. */
export function rohReihenDerFolgen(kennungen: ReadonlySet<string>, ordner = resolve(ROOT, 'data/crunchyroll-raw')): Map<string, RohReihe> {
  const aus = new Map<string, RohReihe>()
  if (!kennungen.size || !existsSync(ordner)) return aus
  const dateien = readdirSync(ordner).filter((d) => d.endsWith('.json.gz'))
  const lies = (datei: string, noetig: (text: Buffer) => boolean): RohDatei | undefined => {
    try {
      const text = gunzipSync(readFileSync(resolve(ordner, datei)))
      return noetig(text) ? (JSON.parse(text.toString()) as RohDatei) : undefined
    } catch {
      warn(`Crunchyroll-Folgenwege: ${datei} ist nicht lesbar`)
      return undefined
    }
  }
  /* Ein Ausdruck über den Text als latin1: sechsmal schneller als je Kennung `Buffer.includes` (318 statt 1829 ms über 222 MB, 25.12.2026). */
  const gesucht = new RegExp(`"(?:${[...kennungen].join('|')})"`) // Kennungen sind [A-Z0-9] (`folgenKennung`)
  for (const datei of dateien) {
    const roh = lies(datei, (text) => gesucht.test(text.toString('latin1')))
    if (!roh?.seriesId) continue
    for (const liste of Object.values(roh.episodes ?? {})) {
      for (const f of liste.items ?? liste.data ?? []) {
        for (const k of [f.id, ...(f.versions ?? []).map((v) => v.guid)]) {
          if (k && kennungen.has(k)) aus.set(k, { seriesId: roh.seriesId, staffeln: new Set() })
        }
      }
    }
  }
  /* Der deutsche Abruf führt oft nur einen Teil der Staffeln: die Namen kommen aus beiden Dateien der Reihe. */
  for (const reihe of aus.values()) {
    for (const datei of dateien.filter((d) => d.split('.')[0] === reihe.seriesId)) {
      const staffeln = lies(datei, () => true)?.seasons
      for (const s of staffeln?.items ?? staffeln?.data ?? []) if (s.title) reihe.staffeln.add(s.title)
    }
  }
  return aus
}

const bezugsKennung = (w: WatchLink) => folgenKennung(w.url)

/** Die `/watch/`-Kennungen der Bezugswege an Titeln mit mehreren Folgen. */
export function bezugsFolgen(titel: Iterable<Title>): Set<string> {
  const aus = new Set<string>()
  for (const t of titel) {
    if (mehrereFolgen(t)) for (const w of t.watchLinks ?? []) if (bezugsKennung(w)) aus.add(bezugsKennung(w)!)
  }
  return aus
}

export function crFolgenwegeBezug(
  titel: Iterable<Title>,
  roh: ReadonlyMap<string, RohReihe>,
  offene: Readonly<Record<string, { herkunft?: string; grund?: string; geprueftAm?: string; seriesId?: string }>>,
  serien: readonly CrSerie[],
  heute: string,
): FolgenwegeErgebnis {
  const jeSerie = serienNachKennung([...serien])
  const ergebnis: FolgenwegeErgebnis = { ersetzt: [], entfernt: [] }
  for (const t of titel) {
    if (!mehrereFolgen(t)) continue
    const vorher = t.watchLinks?.length ?? 0
    for (const w of [...(t.watchLinks ?? [])]) {
      const kennung = bezugsKennung(w)
      if (!kennung) continue
      const b = offene[w.url]
      const ohne = () => (t.watchLinks = t.watchLinks!.filter((x) => x !== w))
      if (b?.herkunft === 'tot') {
        ohne()
        ergebnis.entfernt.push({ titleId: t.id, titel: namenVon(t)[0] ?? String(t.id), plattform: 'crunchyroll', url: w.url, seriesId: b.seriesId ?? null, grund: b.grund ?? 'Adresse führt ins Leere (fetch-crunchyroll-offene)', geprueftAm: b.geprueftAm ?? null, entferntAm: heute, letzterWeg: !t.watchLinks!.length && !t.streams?.length })
        continue
      }
      const reihe = roh.get(kennung)
      const url = reihe && reihenAdresse(t, reihe.seriesId, reihe.staffeln, jeSerie.get(reihe.seriesId) ?? [])
      if (!url) continue
      const schonDa = [...(t.streams ?? []), ...t.watchLinks!].some((x) => x !== w && x.url.includes(`/series/${reihe!.seriesId}`))
      ergebnis.ersetzt.push({ titleId: t.id, von: w.url, nach: url })
      if (schonDa) ohne()
      else w.url = url
    }
    /* Eine schon vorher leere Liste bleibt, wie sie ist. */
    if (vorher && !t.watchLinks!.length) delete t.watchLinks
  }
  return ergebnis
}
