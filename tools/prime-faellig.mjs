/**
 * Fällige Prime-Termine auf der Prüfliste der Erweiterung (23.12.2026): Prime sperrt Abrufe, nachsehen kann nur ein Browser. Sie stehen oben
 * (`faellig` = Termintag) mit direkter Titelseite und dem Grund. Ohne Titelseite kein Eintrag (die Zahl nennt der Aufrufer).
 */
import { faelligeTermine } from '../pipeline/lib/faellige-termine.ts'

/** Dieselbe Kennung wie `extension/prime-stand-ziele.js`: ASIN, GTI oder JustWatchs `?gti=`. */
export const primeKennung = (url) =>
  /\/(?:dp|detail)\/([A-Z0-9]{10,32}|amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1] ?? /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1]

const deutsch = (iso) => `${iso.slice(8)}.${iso.slice(5, 7)}.`

/**
 * Setzt die fälligen Prime-Termine an den Anfang der Liste (jüngste zuerst); ein vorhandener Eintrag derselben Adresse behält seine Daten und
 * bekommt den Grund. Liefert die neue Liste und die Zahl der Termine ohne Titelseite.
 */
export function mitFaelligen(offen, events, releases, heute) {
  const jeSlug = new Map(releases.map((r) => [r.slug, r]))
  const vorn = {}
  const gesehen = new Set()
  let ohneSeite = 0
  for (const e of faelligeTermine(events, heute)) {
    if (e.platform !== 'primevideo' || gesehen.has(e.releaseSlug)) continue
    gesehen.add(e.releaseSlug)
    const url = jeSlug.get(e.releaseSlug)?.platformUrl
    const kennung = url && primeKennung(url)
    if (!kennung) {
      ohneSeite++
      continue
    }
    if (vorn[kennung]) continue
    const folge = e.episode === undefined ? '' : `Folge ${e.episode} `
    const grund = `Fällig seit ${deutsch(e.date)}: ${folge}${e.sprache ? 'mit deutschem Ton?' : 'mit deutschem Ton da? Bitte melden'}`
    const da = offen[kennung]
    vorn[kennung] = da
      ? { ...da, erneut: grund, faellig: e.date }
      : { titel: e.name, url, erneut: grund, faellig: e.date, eintraege: [{ id: e.titleId, name: e.name, folgen: e.episodeCount ?? null, offen: true }] }
  }
  return { liste: { ...vorn, ...Object.fromEntries(Object.entries(offen).filter(([k]) => !vorn[k])) }, ohneSeite }
}
