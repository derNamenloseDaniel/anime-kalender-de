import type { Release, Title } from '../../shared/types.ts'
import type { TmdbFolgenRoh } from './tmdb-folgen-liste.ts'
import { releasesAusTvProgramm, sendungNeuZuordnen, staffelReihe, type WikiListen } from './tv-termine.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { davorOhneBeleg } from './folgen-vor-start.ts'

/** Folgen je TMDB-Staffel (Staffel 0 = Specials zählt nicht), nach Staffelnummer. */
function tmdbStaffelGroessen(roh: TmdbFolgenRoh[string] | undefined): number[] {
  const je = new Map<number, number>()
  for (const f of roh?.folgen ?? []) if (f.s >= 1) je.set(f.s, (je.get(f.s) ?? 0) + 1)
  return [...je.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n)
}

/**
 * Teilt eine franchiseweit durchgezählte Liste mit TMDB-Anhang (`wikiMitTmdbAnhang`) auf die Staffel-Kennungen der Reihe auf (Super Wings, 19.12.2026):
 * Die Liste unter Staffel 1 (52 Folgen) zählt bis 324, also ist Nr. 120 Folge 16 von Staffel 3, nicht von Staffel 1. Jede Staffel bekommt ihren Ausschnitt ab Folge 1,
 * Staffel 1 behält nur ihre eigenen Folgen; Nummern hinter der letzten Kennung der Reihe (Super Wings Staffel 7 ff. ohne Kennung) entfallen. Nur wenn die Aufteilung belegt ist:
 * der Titel ist die erste TV-Staffel seiner Reihe, und die Folgenzahlen aller Kennungen der Reihe sind die der ersten TMDB-Staffeln (`titles.episodes` = TMDB-Staffelgröße).
 * Sonst bleibt die Liste, wie sie ist. Eine Staffel, die schon eine eigene Liste hat, behält sie.
 */
export function staffelListenAusAnhang(listen: WikiListen, titles: Map<number, Title>, tmdb: TmdbFolgenRoh): WikiListen {
  const aus: WikiListen = { ...listen }
  for (const [id, w] of Object.entries(listen)) {
    const titel = titles.get(Number(id))
    if (!w.anhang || !titel?.episodes) continue
    const reihe = staffelReihe(titel, titles)
    const groessen = tmdbStaffelGroessen(tmdb[id])
    if (reihe.length < 2 || reihe[0]!.id !== titel.id || !reihe.every((t, i) => groessen[i] === t.episodes)) continue
    let versatz = 0
    for (const t of reihe) {
      const bis = versatz + t.episodes!
      const folgen = w.folgen.filter((f) => f.nr > versatz && f.nr <= bis).map((f) => ({ ...f, nr: f.nr - versatz }))
      const abHier = w.anhang.ab - versatz
      const tmdbTeil = abHier <= 1
      const anhang = !tmdbTeil && abHier <= t.episodes! ? { ab: abHier, url: w.anhang.url } : undefined
      if (t.id === titel.id) aus[id] = { seite: w.seite, ...(w.url ? { url: w.url } : {}), folgen, ...(anhang ? { anhang } : {}) }
      else if (!listen[String(t.id)] && folgen.length) {
        aus[String(t.id)] = tmdbTeil
          ? { seite: 'TMDB', url: w.anhang.url, folgen, aufgeteilt: true }
          : { seite: w.seite, ...(w.url ? { url: w.url } : {}), folgen, ...(anhang ? { anhang } : {}), aufgeteilt: true }
      }
      versatz = bis
    }
  }
  return aus
}

/**
 * Die Kennungen, an die umgehängte Sendungen keinen belegten Termin ergäben (Super Wings Staffel 3, 19.12.2026): Beginnen die Sendungen der Kennung hinter Folge 1 und fehlt für die Folgen
 * davor jeder Beleg (`davorOhneBeleg`: Handbeleg `dubRanges` oder abgeschlossene deutsche Ausstrahlung), meldete `check-folgen-vor-start-bestand` den Titel. Die Sendungen bleiben dann bei
 * ihrer Kennung, ohne Nummer (`bleibt`, `sendungenHalten`). Geprüft werden nur Kennungen mit aufgeteilter Liste (`aufgeteilt`), die durch das Umhängen Sendungen bekommen haben: bei den übrigen
 * entstehen Belege (`deErstausgabe` aus aniSearch) erst nach diesem Bauschritt, die Probe hielte sonst belegte Termine zurück (Yuna & Stitch 8964, gemessen 19.12.2026).
 */
export function staffelZieleOhneBeleg(vorher: TvSendung[], zugeordnet: TvSendung[], titles: Map<number, Title>, releases: Release[], heute: string, wiki: WikiListen): Set<number> {
  const ziele = new Set(zugeordnet.filter((s, i) => s.titleId !== vorher[i]?.titleId && wiki[String(s.titleId)]?.aufgeteilt).map((s) => s.titleId))
  const kandidaten = [...ziele].flatMap((id) => titles.get(id) ?? [])
  return new Set(davorOhneBeleg(kandidaten, releases, heute).map((f) => f.titleId))
}

/**
 * Markiert die Sendungen, die `sendungNeuZuordnen` an eine Kennung ohne belegte Folgen davor umhängen würde (`bleibt`): erst zuordnen und probeweise Termine bauen, dann die Ziele
 * ohne Beleg (`staffelZieleOhneBeleg`) sperren. Alle anderen Sendungen bleiben unverändert; die Eingabe wird nicht verändert.
 */
export function sendungenHalten(sendungen: TvSendung[], titles: Map<number, Title>, releases: Release[], heute: string, wiki: WikiListen): TvSendung[] {
  const zugeordnet = sendungNeuZuordnen(sendungen, titles, wiki)
  const probe = releasesAusTvProgramm(zugeordnet, titles, releases, wiki)
  const gesperrt = staffelZieleOhneBeleg(sendungen, zugeordnet, titles, [...releases, ...probe], heute, wiki)
  return sendungen.map((s, i) => (zugeordnet[i]!.titleId !== s.titleId && gesperrt.has(zugeordnet[i]!.titleId) ? { ...s, bleibt: true } : s))
}
