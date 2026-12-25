/**
 * Titel, die ein Anbieter nur als Termin hat (23.12.2026): gestartet, mit Titelseite, ohne Weg am Titel und nie gemessen. Die Prüfliste las nur
 * `streams`; Sword Art Online: War of Underworld stand ab 18.12. bei Netflix als deutsch im Kalender, nur laut Anime2You, und auf keiner Liste.
 * Prime hat dafür `prime-faellig.mjs`. Eine Messung beim selben Anbieter seit dem Start nimmt den Titel herunter, gleich wie sie ausfällt.
 */
import { addDays } from '../shared/time.ts'

/** So weit zurück zählt ein Start. */
export const START_TAGE = 120

/** Hat jemand für diesen Handbeleg den Ton gelesen? Zeilen, die nur die Adresse festhalten (Netflix-Staffel von Hand nachgesehen) oder einen Artikel zitieren (`nurArtikel`), zählen nicht als Messung. */
export const sagtEtwasZumTon = (b) => (b.dub !== undefined && !b.nurArtikel) || b.kanalMessung !== undefined || b.available === false || /Tonspuren:/.test(b.note ?? '')

export function termineOhneWeg({ titel, releases, belege, plattform, heute }) {
  const ab = addDays(heute, -START_TAGE)
  const jeId = new Map(titel.map((t) => [t.id, t]))
  const raus = []
  for (const r of releases) {
    const start = r.schedule?.firstEpisodeDate ?? ''
    const t = jeId.get(r.titleId)
    if (r.platform !== plattform || !r.platformUrl || r.widerlegt || r.sprache === 'omu' || !t) continue
    if (start < ab || start > heute || (t.streams ?? []).some((s) => s.platform === plattform)) continue
    if (belege.some((b) => b.anilistId === r.titleId && b.platform === plattform && String(b.checkedAt ?? '') >= start && sagtEtwasZumTon(b))) continue
    if (!raus.some((x) => x.t === t && x.url === r.platformUrl)) raus.push({ t, url: r.platformUrl })
  }
  return raus
}
