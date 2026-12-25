/**
 * **Ein Crunchyroll-Weg auf eine einzelne Folge an einem Titel mit mehreren Folgen** (24.12.2026, Steins;Gate 0, Takagi-san Staffel 2, Grimgar).
 *
 * Fällt der AniList-Verweis auf die Reihe weg (tote Seite), legt `ergaenzeAboWege` den JustWatch-Link an: eine `/watch/`-Adresse, ohne Blick
 * auf Staffel oder das „tot“ des Sammlers. Geprüft wird spät, wenn `dub` und `dubBeleg` stehen. Filme und Einzelfolgen bleiben.
 */
import type { StreamLink, Title } from '../../shared/types.ts'
import type { EntfernterVerweis } from '../bau/grundlagen.ts'
import { todayIso } from '../../shared/time.ts'
import { blockNamenJeFolge, folgeAusAndererStaffel } from './cr-folge-staffel.ts'
import { type OffenerBefund, gleicherBlock, serienNachKennung } from './cr-nein-ueberholt.ts'
import type { CrSerie } from './crunchyroll-dub.ts'
import { bezugsFolgen, crFolgenwegeBezug, rohReihenDerFolgen } from './cr-folgenweg-bezug.ts'
import { log, readJson } from './util.ts'

type Befund = OffenerBefund & { grund?: string }

export interface FolgenwegeErgebnis {
  ersetzt: { titleId: number; von: string; nach: string }[]
  entfernt: EntfernterVerweis[]
}

export const folgenKennung = (url: string): string | undefined => /crunchyroll\.com\/(?:[a-z-]+\/)?watch\/([A-Z0-9]+)/.exec(url)?.[1]

export const namenVon = (t: Title) => [t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => Boolean(n))

export const mehrereFolgen = (t: Title): boolean => t.format !== 'MOVIE' && Number(t.episodes) > 1

/** Die Reihenadresse zur Folge, wenn ein Block der Folge zum Titel passt und die Reihenseite nach dem jüngsten deutschen Abruf erreichbar ist. */
export function reihenAdresse(t: Title, seriesId: string | undefined, bloecke: ReadonlySet<string>, abrufe: readonly CrSerie[]): string | undefined {
  if (!seriesId || ![...bloecke].some((b) => namenVon(t).some((n) => gleicherBlock(b, n)))) return undefined
  const juengster = abrufe.filter((s) => s.katalog === 'de').sort((a, b) => b.geprueftAm.localeCompare(a.geprueftAm))[0]
  if (juengster?.nichtVerfuegbar) return undefined
  const slug = abrufe.map((s) => /crunchyroll\.com\/de\/([a-z0-9-]+)$/.exec(s.url)?.[1]).find(Boolean)
  return `https://www.crunchyroll.com/de/series/${seriesId}${slug ? `/${slug}` : ''}`
}

export function crFolgenwege(titel: Iterable<Title>, offene: Readonly<Record<string, Befund>>, serien: readonly CrSerie[], heute: string): FolgenwegeErgebnis {
  const jeFolge = blockNamenJeFolge(serien)
  const jeSerie = serienNachKennung([...serien])
  const ergebnis: FolgenwegeErgebnis = { ersetzt: [], entfernt: [] }

  const entferne = (t: Title, s: StreamLink, grund: string, seriesId: string | undefined) => {
    t.streams = t.streams.filter((x) => x !== s)
    ergebnis.entfernt.push({
      titleId: t.id,
      titel: namenVon(t)[0] ?? String(t.id),
      plattform: 'crunchyroll',
      url: s.url,
      seriesId: seriesId ?? null,
      grund,
      geprueftAm: offene[s.url]?.geprueftAm ?? null,
      entferntAm: heute,
      letzterWeg: t.streams.length === 0,
    })
  }

  for (const t of titel) {
    if (!mehrereFolgen(t)) continue
    for (const s of [...(t.streams ?? [])]) {
      const kennung = s.platform === 'crunchyroll' ? folgenKennung(s.url) : undefined
      if (!kennung) continue
      const b = offene[s.url]
      if (b?.herkunft === 'tot') {
        entferne(t, s, b.grund ?? 'Adresse führt ins Leere (fetch-crunchyroll-offene)', b.seriesId)
        continue
      }
      if (folgeAusAndererStaffel(s.url, t, jeFolge)) {
        /* Der Wortlaut bindet den Eintrag an diesen Titel (`NUR_DIESER_TITEL`): Die Folge gehört zu Recht an die andere Staffel. */
        entferne(t, s, 'der Anbieter führt unter dieser Adresse eine Folge einer anderen Staffel', b?.seriesId)
        continue
      }
      const reihe = reihenAdresse(t, b?.seriesId, jeFolge.get(kennung) ?? new Set(), jeSerie.get(b?.seriesId ?? '') ?? [])
      if (!reihe) continue
      const schonDa = t.streams.some((x) => x !== s && x.platform === 'crunchyroll' && x.url.includes(`/series/${b!.seriesId}`))
      ergebnis.ersetzt.push({ titleId: t.id, von: s.url, nach: reihe })
      if (schonDa) t.streams = t.streams.filter((x) => x !== s)
      else s.url = reihe
    }
  }
  return ergebnis
}

/** Schritt 13: wendet die Regel an, nennt jeden Fall im Bau-Protokoll und merkt die entfernten Wege in `verweiseEntfernt`. */
export function bereinigeCrFolgenwege(titel: Iterable<Title>, verweiseEntfernt: EntfernterVerweis[]): void {
  const offene = readJson<Record<string, Befund>>('data/crunchyroll-offene.json', {})
  const serien = readJson<{ serien?: CrSerie[] }>('data/crunchyroll-dub.json', {}).serien ?? []
  const alle = [...titel]
  const e = crFolgenwege(alle, offene, serien, todayIso())
  const bezug = crFolgenwegeBezug(alle, rohReihenDerFolgen(bezugsFolgen(alle)), offene, serien, todayIso())
  e.ersetzt.push(...bezug.ersetzt)
  e.entfernt.push(...bezug.entfernt)
  verweiseEntfernt.push(...e.entfernt)
  log(`Crunchyroll-Wege auf eine einzelne Folge: ${e.ersetzt.length} durch die Reihe ersetzt, ${e.entfernt.length} entfernt`)
  for (const x of e.ersetzt) log(`  ${x.titleId}: ${x.von} → ${x.nach}`)
  for (const x of e.entfernt) log(`  ${x.titleId}: ${x.url} entfernt (${x.grund})`)
}
