/**
 * **Laufende Serie, seit Wochen nicht gemessen** (24.12.2026): Nach der ersten Meldung hat ein Titel ein Urteil und fällt aus der Prüfliste.
 * Bei einer Wochenserie sieht danach niemand mehr nach: Ranma Staffel 3 stand am 24.12. noch auf der Messung vom 24.10. (Folge 4), acht
 * Folgen danach waren nur gerechnet (Fund DD-52); The Ramparts of Ice Staffel 2 hatte am 22.11. erst eine deutsche Folge statt acht.
 *
 * Wieder vorgelegt wird ein Titel mit mindestens `AB_FOLGEN` Folgen, die nach der jüngsten Messung hätten erscheinen sollen. Ob sie im
 * Kalender „≈“ tragen, zählt nicht: Ist nur der Start belegt, steht der Rest dort ohne Zeichen.
 * Jede neue Meldung rückt die Messung vor und schließt den Eintrag; ist die Staffel danach zu Ende, kommt er nicht wieder.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { expandEvents } from '../shared/logic.ts'

export const AB_FOLGEN = 3
/** Weiter zurück liegt keine laufende Staffel mehr, sondern eine alte Lücke; die findet die Folgenzahl-Prüfung. */
export const HOECHSTENS_TAGE = 120

/** Der jüngste Tag bis heute, an dem jemand den Titel bei diesem Anbieter gemessen oder eine Folge gesehen hat. */
function zuletztGemessen(release, belege, heute) {
  const s = release.schedule
  const ausBelegen = belege.filter((b) => b.anilistId === release.titleId && b.platform === release.platform).flatMap((b) => [b.checkedAt, b.nachgemessenAm])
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

export function ungemessenHinweis({ folgen, am }) {
  return `Läuft noch: ${folgen} Folgen sind seit der letzten Messung${am ? ` am ${am}` : ''} nur gerechnet — bitte alle Folgen melden`
}

/** Liest Termine und Belege unter `wurzel`; ohne gebaute Termine (Kulisse, frischer Klon) gibt es keine Fälle. */
export function ladeUngemesseneFolgen(wurzel, plattform, heute) {
  const termine = resolve(wurzel, 'public/data/releases.json')
  const belege = resolve(wurzel, 'data/dub-confirmed.yaml')
  if (!existsSync(termine)) return new Map()
  return ungemesseneFolgen(JSON.parse(readFileSync(termine, 'utf8')), existsSync(belege) ? (yaml.load(readFileSync(belege, 'utf8')) ?? []) : [], plattform, heute)
}
