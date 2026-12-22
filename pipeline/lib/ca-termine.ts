/**
 * **Termine mit „≈“ in den nächsten Tagen, samt Ursache** (Daniel, 20.12.2026: „es steht noch bei vielen ein ca zeichen … die infos existieren“).
 *
 * Zwei Arten, beide stehen auf der Karte: `episodeCountAssumed` („Folge 12/≈12“) und `estimated` ohne Uhrzeit („≈ Folge 9“).
 * Die Regel DD-26 des Daten-Detektivs (`tools/daten-detektiv/regeln-termine.ts`) macht daraus Funde, damit die Wache sie abarbeitet.
 * Fernsehen zeigt keine Gesamtzahl (`Marken.tsx`: tv.de kennt sie nicht), dort zählt nur der Tag.
 */
import type { Release, ReleaseEvent } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'

export type CaArt = 'zahl' | 'tag'

export interface CaFund {
  /** `<Slug>#zahl` oder `<Slug>#tag`: stabil zwischen zwei Läufen. */
  schluessel: string
  slug: string
  name: string
  platform: string
  art: CaArt
  /** Zahl der Termine dieses Releases im Fenster mit dem Zeichen. */
  termine: number
  erster: string
  ursache: string
}

/** Höchste beobachtete Folge samt Tag, für den Satz „belegt bis Folge N am D“. */
function belegtBis(r: Release): string {
  const beob = Object.entries(r.schedule.observed ?? {}).map(([n, d]) => ({ n: Number(n), d })).sort((a, b) => b.n - a.n)
  return beob.length ? `belegt bis Folge ${beob[0]!.n} am ${beob[0]!.d}` : 'keine Folge je gesichtet'
}

/** Warum die Gesamtzahl nur angenommen ist, und wo nachzusehen wäre. */
export function ursacheZahl(r: Release): string {
  const s = r.schedule
  const herkunft =
    s.episodeCountSource === 'anisearch'
      ? 'aniSearch führt die Zahl nur vorläufig'
      : s.episodeCountSource === 'cours'
        ? `aus einer Cours-Aussage abgeleitet (${s.zahlHinweis ?? 'data/curated/cours.yaml'})`
        : s.episodeCount === 12
          ? 'zwölf angenommen (Pauschale oder Handschätzung, kein Beleg am Eintrag)'
          : 'von Hand angenommen, kein Beleg am Eintrag'
  return `${herkunft}; ${belegtBis(r)}. Nachsehen: AniList (episodes, Status), Crunchyroll-Staffel, Netflix-/Prime-Titelseite`
}

/** Warum der Tag nur fortgeschrieben oder aus einer Meldung abgeleitet ist. */
export function ursacheTag(r: Release): string {
  const batch = r.releaseType === 'batch' || r.releaseType === 'movie' || r.releaseType === 'disc'
  return batch
    ? `Starttag abgeleitet (Meldetag oder Katalogstempel), keine Sichtung am Starttag oder davor; ${belegtBis(r)}`
    : `Wochentag fortgeschrieben; ${belegtBis(r)}. Nachsehen: Anbieter-Kalender oder Titelseite am Termin`
}

/** Jeder Termin von `heute` bis `heute + tage` mit „≈“, je Release und Art ein Fund. `geprueft` = Releases mit Terminen im Fenster. */
export function caTermine(releases: readonly Release[], events: readonly ReleaseEvent[], heute: string, tage = 14): { geprueft: number; funde: CaFund[] } {
  const bis = addDays(heute, tage)
  const nachSlug = new Map<string, ReleaseEvent[]>()
  for (const e of events) {
    if (e.date < heute || e.date > bis) continue
    const liste = nachSlug.get(e.releaseSlug) ?? []
    liste.push(e)
    nachSlug.set(e.releaseSlug, liste)
  }
  const funde: CaFund[] = []
  for (const r of releases) {
    const im = nachSlug.get(r.slug)
    if (!im) continue
    const zahl = r.platform === 'tv' ? [] : im.filter((e) => e.episodeCountAssumed)
    const tag = im.filter((e) => e.estimated && !e.time)
    const fund = (art: CaArt, liste: ReleaseEvent[], ursache: string): void => {
      if (!liste.length) return
      funde.push({ schluessel: `${r.slug}#${art}`, slug: r.slug, name: r.name, platform: r.platform, art, termine: liste.length, erster: liste.map((e) => e.date).sort()[0]!, ursache })
    }
    fund('zahl', zahl, ursacheZahl(r))
    fund('tag', tag, ursacheTag(r))
  }
  return { geprueft: nachSlug.size, funde }
}
