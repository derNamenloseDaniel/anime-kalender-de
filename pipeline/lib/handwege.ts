/**
 * Die von Hand eingetragenen Anbieter-Wege beider Dateien: `data/watch-links.yaml` (`links`, `streams`) und `data/verweise-von-hand.yaml`.
 * Anlass (28.12.2026): Der YouTube-Weg zu 10019036 stand seit dem 10.12.2026 in der Datei und kam nie an, weil die Begrenzung der Titel
 * nur bei aniSearch ihn für erraten hielt. Kein Zähler nannte ihn.
 */
import type { Title } from '../../shared/types.ts'
import { loadWatchLinks } from './curated.ts'
import { adressKern, wegVerneint } from './dub-confirmed.ts'
import { schluessel as wegSchluessel } from './handbeleg-weg.ts'
import { leseVerweiseVonHand } from './verweise-von-hand.ts'

export interface Handweg {
  id: number
  /** Dateiname ohne Pfad, für die Meldung. */
  datei: string
  /** Anbieter wie eingetragen (Name des Bezugswegs oder Plattform). */
  name: string
  url: string
  /** Nur bei Streams; ein Bezugsweg (`links`) hat keine. */
  platform?: string
}

export function ladeHandwege(): Handweg[] {
  const wege: Handweg[] = []
  for (const e of loadWatchLinks()) {
    for (const l of e.links ?? []) wege.push({ id: e.anilistId, datei: 'watch-links.yaml', name: l.name, url: l.url })
    for (const s of e.streams ?? []) wege.push({ id: e.anilistId, datei: 'watch-links.yaml', name: s.platform, url: s.url, platform: s.platform })
  }
  for (const e of leseVerweiseVonHand())
    if (e.anilistId && e.platform && e.url) wege.push({ id: e.anilistId, datei: 'verweise-von-hand.yaml', name: e.platform, url: e.url, platform: e.platform })
  return wege
}

/** Die Streams unter den Handwegen als Schlüssel aus Titel, Plattform und Adresse; ein Nein-Handbeleg (`neinHandbelege`) nimmt dem Eintrag den Weg. */
export function handwegSchluessel(wege: readonly Handweg[], nein: ReadonlySet<string>): Set<string> {
  return new Set(wege.flatMap((w) => (w.platform && w.url && !wegVerneint(nein, w.id, w.platform, w.url) ? [wegSchluessel(w.id, w.platform, w.url)] : [])))
}

/** Steht die Adresse am Titel? Eine auf JustWatchs Form umgestellte Prime-Adresse trägt die eingetragene in `seite`. */
function stehtAmTitel(w: Handweg, t: Title): boolean {
  const kern = adressKern(w.url)
  const gleich = (url: string | undefined): boolean => Boolean(url) && adressKern(url) === kern
  return (t.streams ?? []).some((s) => gleich(s.url) || gleich(s.seite)) || (t.watchLinks ?? []).some((l) => gleich(l.url))
}

export interface HandwegLage {
  titel: ReadonlyMap<number, Title>
  /** Titel ohne Synchro, die der Hauptbestand nicht führt (`ohne-synchro.json`). */
  hinterToggle: ReadonlySet<number>
  nein: ReadonlySet<string>
  istTot: (url: string) => boolean
}

export interface HandwegOhneWirkung {
  weg: Handweg
  /** Fehlt, wenn der Bau keinen Grund kennt: Dann ist der Eintrag still verloren gegangen. */
  grund?: string
}

function grundFuer(w: Handweg, lage: HandwegLage): string | undefined {
  if (lage.hinterToggle.has(w.id)) return 'Titel ohne Synchro'
  if (lage.istTot(w.url)) return 'Seite tot oder gesperrt'
  if (w.platform && wegVerneint(lage.nein, w.id, w.platform, w.url)) return 'Nein-Handbeleg'
  return undefined
}

/** Jeder Handweg, der seinen Titel im fertigen Datensatz nicht erreicht, mit dem Grund, soweit eine Quelle ihn nennt. */
export function handwegeOhneWirkung(wege: readonly Handweg[], lage: HandwegLage): HandwegOhneWirkung[] {
  return wege.flatMap((weg) => {
    const t = lage.titel.get(weg.id)
    return t && stehtAmTitel(weg, t) ? [] : [{ weg, grund: grundFuer(weg, lage) }]
  })
}
