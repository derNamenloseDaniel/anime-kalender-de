/**
 * **Katalogtreffer bei Titeln ohne Streaming-Weg** (17.12.2026): Was ein Anbieterkatalog über einen Titel ohne Weg weiß, wird
 * eingeteilt in `eindeutig` (müsste ein Weg sein), `erklaert` (ein Beleg schließt den Anbieter aus) und `unsicher` (Prüfliste, nie ein Weg).
 *
 * Katalog ist `data/justwatch-audio.json`: über die TMDB-Kennung zugeordnet und je Angebot mit Tonspuren. Eindeutig heißt: der Befund gilt
 * (`befundGilt`), seine JustWatch-Kennung hängt an genau einem unserer Titel, das Angebot ist ein Abo oder frei, führt zu einer unserer
 * Plattformen, nennt `de`, und jede Staffel laut JustWatch führt den Anbieter mit `de`. Ein eindeutiger Treffer ohne Erklärung ist ein
 * stiller Ausfall des Baus (`check-katalog-ohne-weg-bestand.ts`).
 */
import type { PlatformId, Title } from '../../shared/types.ts'
import { ohneStreamingWeg } from '../../shared/ohne-weg.ts'
import { dubKey, urteilVon, type DubCheck } from './dub-confirmed.ts'
import { geteilteJwKennungen } from './jw-kennung-fremd.ts'
import { befundGilt } from './jw-seite.ts'
import { titelJeJustwatchKennung, type JwBefund } from './jw-vertrauen.ts'

export type KatalogUrteil = 'eindeutig' | 'erklaert' | 'unsicher'

export interface KatalogTreffer {
  titleId: number
  titel: string
  plattform: PlatformId
  url: string
  anbieter: string
  urteil: KatalogUrteil
  /** Bei `erklaert` und `unsicher`: warum kein Weg daraus wird. */
  grund?: string
  geprueftAm: string
}

export interface KatalogEingabe {
  titel: Pick<Title, 'id' | 'titleDe' | 'titleEn' | 'titleRomaji' | 'streams' | 'watchLinks'>[]
  justwatch: Record<string, JwBefund>
  handbelege: Pick<DubCheck, 'anilistId' | 'platform' | 'dub' | 'available' | 'dubRanges' | 'juengstesUrteil' | 'checkedAt'>[]
  /** `data/verweise-entfernt.json` → `verweise`: was der Bau mit Grund entfernt hat. */
  entfernt: { titleId?: number; plattform?: string; grund?: string }[]
  heute: string
}

const ABO = new Set(['FLATRATE', 'ADS', 'FREE'])

const PLATTFORMEN: [RegExp, PlatformId][] = [
  [/^netflix/i, 'netflix'],
  [/^disney plus/i, 'disneyplus'],
  [/^crunchyroll/i, 'crunchyroll'],
  [/^wow$/i, 'wow'],
  [/^joyn/i, 'joyn'],
  [/^rtl\+/i, 'rtlplus'],
  [/^animation digital network/i, 'adn'],
]

/** Die Plattformen aus dem Auftrag; ein Amazon-Kanal ist Prime Video, nie der Anbieter, dessen Namen er trägt. */
export function katalogPlattform(anbieter: string): PlatformId | undefined {
  if (/amazon channel\s*$/i.test(anbieter) || /^amazon prime video/i.test(anbieter)) return 'primevideo'
  return PLATTFORMEN.find(([m]) => m.test(anbieter))?.[1]
}

type Angebot = { anbieter: string; art: string; url?: string; audio?: string[] }

/** Je Titel und Plattform das Urteil des jüngsten Handbelegs. */
function juengsteUrteile(belege: KatalogEingabe['handbelege']): Map<string, 'ja' | 'nein' | undefined> {
  const am = new Map<string, string>()
  const urteil = new Map<string, 'ja' | 'nein' | undefined>()
  for (const b of belege) {
    const k = dubKey(b.anilistId, b.platform)
    const tag = b.checkedAt ?? ''
    if (am.has(k) && tag < am.get(k)!) continue
    am.set(k, tag)
    urteil.set(k, urteilVon(b))
  }
  return urteil
}

const deutschBei = (angebote: unknown[], plattform: PlatformId): boolean =>
  (angebote as Angebot[]).some((a) => ABO.has(a.art) && katalogPlattform(a.anbieter) === plattform && (a.audio ?? []).includes('de'))

/**
 * Unsicher, wenn nicht jede Staffel laut JustWatch den Anbieter mit `de` führt: das deutsche Abo kann einer anderen Staffel gehören
 * (Chunibyo 14741: Staffel 1 ohne Angebot, Staffel 2 bei Crunchyroll deutsch, Stand 19.11.2026).
 */
const staffelUnklar = (befund: JwBefund, plattform: PlatformId): boolean => (befund.staffeln ?? []).some((s) => !deutschBei(s.angebote, plattform))

/** Warum ein Angebot mit deutschem oder unbekanntem Ton trotzdem kein sicherer Weg wäre; `undefined` = eindeutig. */
export function zweifelAn(befund: JwBefund & { jwId: string }, a: Angebot, plattform: PlatformId, mehrfach: (jwId: string) => boolean, heute: string): string | undefined {
  if (!befundGilt(befund, heute)) return 'JustWatch-Befund veraltet'
  if (mehrfach(befund.jwId)) return 'JustWatch-Kennung an mehreren Titeln'
  if (!(a.audio ?? []).length) return 'Angebot ohne Tonspurangabe'
  if (staffelUnklar(befund, plattform)) return 'nicht jede Staffel beim Anbieter deutsch'
  return undefined
}

/** Alle Katalogtreffer der Titel ohne Streaming-Weg, je Titel und Plattform höchstens einer; Angebote mit nur fremdem Ton zählen nicht. */
export function katalogTreffer(e: KatalogEingabe): KatalogTreffer[] {
  const geteilt = new Set(geteilteJwKennungen(e.justwatch).keys())
  const jeKennung = titelJeJustwatchKennung(e.justwatch)
  const mehrfach = (jwId: string) => geteilt.has(jwId) || (jeKennung.get(jwId) ?? 0) > 1
  const urteile = juengsteUrteile(e.handbelege)
  const entfernt = new Map(e.entfernt.map((v) => [`${v.titleId}|${v.plattform}`, v.grund ?? 'ohne Grund']))
  const aus: KatalogTreffer[] = []
  for (const t of e.titel) {
    if (!ohneStreamingWeg(t)) continue
    const befund = e.justwatch[String(t.id)]
    if (!befund?.jwId || befund.ohneTreffer) continue
    const gesehen = new Set<PlatformId>()
    for (const a of befund.angebote as Angebot[]) {
      const plattform = katalogPlattform(a.anbieter)
      if (!ABO.has(a.art) || !a.url || !plattform || gesehen.has(plattform)) continue
      if ((a.audio ?? []).length && !(a.audio ?? []).includes('de')) continue
      gesehen.add(plattform)
      const k = dubKey(t.id, plattform)
      const grund = urteile.get(k) === 'nein' ? 'Handbeleg: nein' : entfernt.has(k) ? `entfernt: ${entfernt.get(k)}` : zweifelAn(befund as JwBefund & { jwId: string }, a, plattform, mehrfach, e.heute)
      const urteil: KatalogUrteil = !grund ? 'eindeutig' : grund.startsWith('Handbeleg') || grund.startsWith('entfernt') ? 'erklaert' : 'unsicher'
      aus.push({ titleId: t.id, titel: t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id), plattform, url: a.url, anbieter: a.anbieter, urteil, ...(grund ? { grund } : {}), geprueftAm: befund.geprueftAm })
    }
  }
  return aus
}

/** Zählzeile je Urteil und Grund, für Bau-Log und Prüfung. */
export function katalogZeile(treffer: readonly KatalogTreffer[]): string {
  const n = new Map<string, number>()
  for (const t of treffer) {
    const k = t.grund ? `${t.urteil} (${t.grund})` : t.urteil
    n.set(k, (n.get(k) ?? 0) + 1)
  }
  return `Katalogtreffer ohne Weg: ${treffer.length}${n.size ? ' — ' : ''}${[...n].sort().map(([g, z]) => `${g} ${z}`).join(', ')}`
}
