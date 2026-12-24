/**
 * Prime nennt auf der Staffelseite je Folge den Erscheinungstag, die Erweiterung meldet ihn mit. Bis zum 24.12.2026 blieb er ungenutzt: Der Kalender
 * schrieb den Wochentakt fort und zeigte „Die sieben Ritter des Königreichs der Marronniers“ Folge 12 am 19.12., an dem erst Folge 11 kam (am 12.12.
 * fiel eine Woche aus). 48 vergangene Prime-Folgen trugen deshalb noch „≈“.
 *
 * **Der Tag der Seite gilt nur, wenn er zum belegten Start passt.** Amazon nennt den Tag in Japan: Eine Folge um 17:00 MESZ steht dort mit dem nächsten
 * Tag. Erlaubt ist darum derselbe Abstand für alle Folgen, 0 oder 1 Tag. Jeder andere Abstand heißt, dass die deutsche Fassung einem anderen Plan folgt
 * als die Erstausstrahlung; dann bleibt alles, wie es war.
 */
import { addDays } from '../../shared/time.ts'
import type { Release } from '../../shared/types.ts'
import { folgenDatum } from './folgen-datum.ts'
import type { Rohfolge } from './rohfolgen-zeile.ts'

export const FOLGENTAGE_DATEI = 'data/prime-folgentage.json'
/** Nur Seiten mit einer so jungen Folge (Tage vor der Messung) laufen womöglich noch; ältere Staffeln braucht der Kalender nicht. */
export const JUNG_TAGE = 120

export interface FolgentageSeite {
  /** Zeitpunkt der Messung (UTC). */
  gemessen: string
  /** Folgennummer → Tag laut Seite, nur Folgen mit deutschem Ton. */
  tage: Record<number, string>
}
/** Kennung der Staffelseite (ASIN) → jüngste Messung. */
export type Folgentage = Record<string, FolgentageSeite>

const seitenAsin = (url: string | null | undefined): string | undefined => /\/(?:dp|detail)\/([A-Z0-9]{10,})(?:[/?#]|$)/.exec(url ?? '')?.[1]

function hatDeutsch(sprachen: string | null): boolean {
  return /"Deutsch\b/.test(sprachen ?? '')
}

/** Nimmt die Tage neuer Prime-Meldungen auf; je Seite gilt nur die jüngste Meldung. Eine Nummer mit zwei Tagen macht die Seite unbrauchbar. */
export function merkeFolgentage(bisher: Folgentage, zeilen: readonly Rohfolge[]): Folgentage {
  const jeSeite = new Map<string, Rohfolge[]>()
  for (const z of zeilen) {
    if ((z.plattform ?? 'primevideo') !== 'primevideo') continue
    const asin = seitenAsin(z.url)
    if (asin) jeSeite.set(asin, [...(jeSeite.get(asin) ?? []), z])
  }
  const neu: Folgentage = { ...bisher }
  for (const [asin, liste] of jeSeite) {
    const gemessen = liste.map((z) => z.gemeldet_am).sort().at(-1)!
    if (gemessen <= (bisher[asin]?.gemessen ?? '')) continue
    const tage: Record<number, string> = {}
    let doppelt = false
    /* Ein Tag Vorsprung ist Japans Zeitzone, mehr ist eine Ankündigung. */
    for (const z of liste) {
      const tag = folgenDatum(z.erschienen)
      if (z.gemeldet_am !== gemessen || !z.nummer || !tag || tag > addDays(gemessen.slice(0, 10), 1) || !hatDeutsch(z.sprachen)) continue
      if (tage[z.nummer] && tage[z.nummer] !== tag) doppelt = true
      tage[z.nummer] = tag
    }
    const juengster = Object.values(tage).sort().at(-1)
    if (doppelt || !juengster || juengster < addDays(gemessen.slice(0, 10), -JUNG_TAGE)) continue
    neu[asin] = { gemessen, tage }
  }
  return neu
}

/** Abstand Kalender − Seite an den schon belegten Tagen: 0 oder −1, wenn er überall gleich ist, sonst `undefined`. */
function abstand(belegt: Record<number, string>, tage: Record<number, string>): 0 | -1 | undefined {
  const paare = Object.entries(belegt).filter(([n]) => tage[Number(n)])
  if (!paare.length) return undefined
  return ([0, -1] as const).find((v) => paare.every(([n, tag]) => addDays(tage[Number(n)]!, v) === tag))
}

/**
 * Trägt die gemessenen Tage als beobachtet ein (`schedule.observed`); schon Beobachtetes bleibt. Liefert je geändertem Release eine Logzeile.
 * `adresse`: Ein automatischer Termin trägt im Bau noch keine eigene Adresse (die kommt erst beim Schreiben), dann zählt die des Weges.
 */
export function setzeFolgentage(releases: Release[], folgentage: Folgentage, adresse: (r: Release) => string | undefined = (r) => r.platformUrl): string[] {
  const gesetzt: string[] = []
  for (const r of releases) {
    if (r.platform !== 'primevideo' || r.releaseType !== 'weekly') continue
    const s = r.schedule
    const seite = folgentage[seitenAsin(adresse(r)) ?? '']
    if (!seite || !s.firstEpisodeDate) continue
    const versatz = abstand({ [s.firstEpisodeNumber ?? 1]: s.firstEpisodeDate, ...s.observed }, seite.tage)
    if (versatz === undefined) continue
    const neu = Object.entries(seite.tage).filter(([n]) => !s.observed?.[Number(n)])
    if (!neu.length) continue
    s.observed = { ...s.observed, ...Object.fromEntries(neu.map(([n, tag]) => [n, addDays(tag, versatz)])) }
    gesetzt.push(`${r.slug} (${neu.length})`)
  }
  return gesetzt
}
