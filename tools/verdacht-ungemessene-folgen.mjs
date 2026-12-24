/**
 * **Laufende Serie, seit Wochen nicht gemessen** (24.12.2026): Nach der ersten Meldung hat ein Titel ein Urteil und fällt aus der Prüfliste.
 * Bei einer Wochenserie sieht danach niemand mehr nach: Ranma Staffel 3 stand am 24.12. noch auf der Messung vom 24.10. (Folge 4), acht
 * Folgen danach waren nur gerechnet (Fund DD-52); The Ramparts of Ice Staffel 2 hatte am 22.11. erst eine deutsche Folge statt acht.
 *
 * Wieder vorgelegt wird ein Titel mit mindestens `AB_FOLGEN` Folgen, die nach der jüngsten Messung hätten erscheinen sollen. Ob sie im
 * Kalender „≈“ tragen, zählt nicht: Ist nur der Start belegt, steht der Rest dort ohne Zeichen.
 * Jede neue Meldung rückt die Messung vor und schließt den Eintrag; ist die Staffel danach zu Ende, kommt er nicht wieder.
 *
 * **Rückkehr ins Angebot** (Issue 8043): Liegt die letzte Messung davor, kommt der Titel ebenso zurück (`shared/rueckkehr-nachmessen.ts`).
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { expandEvents } from '../shared/logic.ts'
import { vorRueckkehrGemessen } from '../shared/rueckkehr-nachmessen.ts'

export const AB_FOLGEN = 3
/** Weiter zurück liegt keine laufende Staffel mehr, sondern eine alte Lücke; die findet die Folgenzahl-Prüfung. */
export const HOECHSTENS_TAGE = 120

/** Der jüngste Tag bis heute, an dem jemand den Titel bei diesem Anbieter gemessen oder eine Folge gesehen hat. */
function zuletztGemessen(release, belege, heute) {
  const s = release.schedule
  const ausBelegen = belege.filter((b) => b.anilistId === release.titleId && b.platform === release.platform).flatMap((b) => [b.nurArtikel ? undefined : b.checkedAt, b.nachgemessenAm])
  return [s.belegtBis?.am, ...Object.values(s.observed ?? {}), ...ausBelegen]
    .filter(Boolean)
    .map((t) => String(t).slice(0, 10))
    .filter((t) => t <= heute)
    .sort()
    .at(-1)
}

/** Deckt der Sendeplan oder ein Beleg „bis Folge N“ diese Folge? Beobachtete Tage stecken schon in `zuletztGemessen`. */
const gedeckt = (s, episode) => Boolean(s.sendeplanBelegt || episode <= (s.belegtBis?.folge ?? 0))

/**
 * @param {import('../shared/types.ts').Release[]} releases
 * @returns {Map<number, {ungemessen: {folgen: number, am?: string}, seit: string, url?: string}>}
 */
export function ungemesseneFolgen(releases, belege, plattform, heute) {
  const raus = new Map()
  const frueh = new Date(Date.parse(heute) - HOECHSTENS_TAGE * 864e5).toISOString().slice(0, 10)
  for (const r of releases) {
    if (r.platform !== plattform) continue
    const am = zuletztGemessen(r, belege, heute)
    const offen = expandEvents(r).filter((e) => !gedeckt(r.schedule, e.episode) && e.date >= frueh && e.date <= heute && e.date > (am ?? ''))
    if (offen.length < AB_FOLGEN) continue
    raus.set(r.titleId, { ungemessen: { folgen: offen.length, ...(am ? { am } : {}) }, seit: offen[AB_FOLGEN - 1].date, ...(r.platformUrl ? { url: r.platformUrl } : {}) })
  }
  return raus
}

/** Titel des Anbieters, deren letzte Messung vor der Rückkehr liegt; dieselbe Form wie `ungemesseneFolgen`. */
export function vorRueckkehr(geschichten, releases, belege, plattform, heute) {
  const raus = new Map()
  const adressen = new Map(releases.filter((r) => r.platform === plattform && r.platformUrl).map((r) => [r.titleId, r.platformUrl]))
  for (const f of vorRueckkehrGemessen(geschichten, releases, belege, heute).values()) {
    if (f.platform !== plattform) continue
    const url = adressen.get(f.titleId)
    raus.set(f.titleId, { ungemessen: { rueckkehr: f.am, am: f.gemessen }, seit: f.am, ...(url ? { url } : {}) })
  }
  return raus
}

export function ungemessenHinweis({ folgen, am, rueckkehr }) {
  if (rueckkehr) return `Zurück seit ${rueckkehr}, die letzte Messung ist vom ${am} — bitte alle Folgen neu melden`
  return `Läuft noch: ${folgen} Folgen sind seit der letzten Messung${am ? ` am ${am}` : ''} nur gerechnet — bitte alle Folgen melden`
}

/** Liest Termine, Belege und Geschichte unter `wurzel`; ohne gebaute Termine (Kulisse, frischer Klon) gibt es keine Fälle. */
export function ladeUngemesseneFolgen(wurzel, plattform, heute) {
  const termine = resolve(wurzel, 'public/data/releases.json')
  const belege = resolve(wurzel, 'data/dub-confirmed.yaml')
  if (!existsSync(termine)) return new Map()
  const releases = JSON.parse(readFileSync(termine, 'utf8'))
  const liste = existsSync(belege) ? (yaml.load(readFileSync(belege, 'utf8')) ?? []) : []
  const geschichte = resolve(wurzel, 'public/data/geschichte.json')
  const geschichten = existsSync(geschichte) ? JSON.parse(readFileSync(geschichte, 'utf8')) : {}
  /* Die Rückkehr geht vor: Sie verlangt alle Folgen neu, nicht nur die seit der Messung gerechneten. */
  return new Map([...ungemesseneFolgen(releases, liste, plattform, heute), ...vorRueckkehr(geschichten, releases, liste, plattform, heute)])
}
