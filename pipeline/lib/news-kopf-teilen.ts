/**
 * Teilt die Kopfdatei der News (`baueNewsKopf`): Vor dem größten Bild der Seite zählt am Handy jedes Kilobyte, dafür reichen die großen Kacheln und die neueste
 * Ausgabe. Kino und übrige Tage folgen als `news-rest.json`. Dieselben Regeln wie die Seite (Auswahl, Verlauf, Gruppen), damit beim Nachladen nichts springt.
 */
import { kinoFilmeAus } from '../../shared/kino-filme.ts'
import { aufmacherAus } from '../../shared/news-aufmacher.ts'
import { NEWS_TAGE, newsAussage } from '../../shared/news-fenster.ts'
import type { NewsErst, NewsZahlen } from '../../shared/news-teil.ts'
import type { StartKopf } from '../../shared/start-koepfe.ts'
import { addDays } from '../../shared/time.ts'
import type { NewsEintrag } from '../../shared/types.ts'
import { istEcchi } from '../../web/src/lib/ecchi.ts'
import { gruppeVon } from '../../web/src/lib/news-gruppen.ts'
import { ohneEingeordnete, verlaeufeAus } from '../../web/src/lib/news-verlauf.ts'

const tagVon = (e: NewsEintrag): string => e.am.slice(0, 10)

/** Je Tag die Meldungen je Gruppe, wie die Filterleiste zählt (`useNewsListe`). */
function zahlenJeTag(sichtbar: NewsEintrag[], ecchi: ReadonlySet<number>): NewsErst['zahlen'] {
  const jeTag = new Map<string, NewsErst['zahlen'][number]>()
  for (const e of sichtbar) {
    const tag = jeTag.get(tagVon(e)) ?? { tag: tagVon(e) }
    jeTag.set(tag.tag, tag)
    const zahlen: NewsZahlen = (tag[ecchi.has(e.titelId) ? 'ecchi' : 'offen'] ??= {})
    for (const m of e.meldungen) zahlen[gruppeVon(m)] = (zahlen[gruppeVon(m)] ?? 0) + 1
  }
  return [...jeTag.values()]
}

/** Die Einträge für den ersten Blick, samt den älteren, die mit ihnen eine Aussage teilen (ihr Verlauf). */
function ersteEintraege(news: NewsEintrag[], tage: string[], ab: string, ecchi: ReadonlySet<number>): Set<NewsEintrag> {
  const grosse = tage.flatMap((tag) => [aufmacherAus(news, tag), aufmacherAus(news, tag, (id) => ecchi.has(id))]).flatMap((liste) => liste.map((a) => a.e))
  const erste = new Set([...news.filter((e) => tagVon(e) >= ab), ...grosse])
  const aussagen = (e: NewsEintrag): string[] => e.meldungen.filter((m) => m.release).map((m) => newsAussage(e, m))
  const gezeigt = new Set([...erste].flatMap(aussagen))
  return new Set(news.filter((e) => erste.has(e) || aussagen(e).some((a) => gezeigt.has(a))))
}

/** `stand`: der Tag der Daten. Ohne sichtbare Meldung bleibt die Datei ganz. */
export function teileNewsKopf(ganz: StartKopf, stand: string): { kopf: StartKopf; rest?: StartKopf } {
  const news = ganz.news ?? []
  const ecchi = new Set(ganz.titles.filter(istEcchi).map((t) => t.id))
  const imFenster = news.filter((e) => e.am >= addDays(stand, -NEWS_TAGE))
  const sichtbar = ohneEingeordnete(imFenster, verlaeufeAus(news).eingeordnet)
  const ab = sichtbar.filter((e) => !ecchi.has(e.titelId)).map(tagVon).sort().at(-1)
  if (ab === undefined) return { kopf: ganz }
  const bis = addDays(stand, 1)
  const erste = ersteEintraege(news, [stand, bis], ab, ecchi)
  const gezeigt = new Set([...erste].map((e) => e.titelId))
  const kino = kinoFilmeAus(ganz.releases, stand).filter((f) => !ecchi.has(f.titelId) && ganz.titles.some((t) => t.id === f.titelId)).length
  const erst: NewsErst = { von: stand, bis, ab, zahlen: zahlenJeTag(sichtbar, ecchi), kino, plaetze: news.flatMap((e, i) => (erste.has(e) ? [i] : [])) }
  return {
    kopf: { titles: ganz.titles.filter((t) => ecchi.has(t.id) && gezeigt.has(t.id)), releases: [], news: [...erste], erst },
    rest: { titles: ganz.titles, releases: ganz.releases, news: news.filter((e) => !erste.has(e)) },
  }
}
