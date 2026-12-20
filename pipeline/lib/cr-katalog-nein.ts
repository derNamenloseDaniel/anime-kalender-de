/**
 * **Verneint der deutsche Crunchyroll-Katalog Deutsch für diesen Titel?**
 *
 * Anlass N-812 (20.12.2026): „Aldnoah.Zero 2" und „Isekai Quartet 2" trugen einen Crunchyroll-Weg aus der JustWatch-Runde „Titel ohne jeden
 * Weg", obwohl `data/crunchyroll-dub.json` (`deutschImAngebot: false`) und `data/cr-katalog-de.json` (`audio` ohne `de-DE`) Deutsch verneinen.
 * JustWatch ist weder Beleg noch Gegenbeleg für den deutschen Ton; dieses Urteil kommt nur aus den beiden Katalogquellen von Crunchyroll selbst.
 *
 * Nein heißt hier: Der Titel gehört zu einer Serienkennung (Katalogname exakt oder Reihenkopf, `crAdresseZu`), mindestens eine Quelle
 * verneint Deutsch, **keine** nennt es. Fehlt die Serie in beiden Quellen, ist der Namensabgleich mehrdeutig oder sagt eine Quelle Ja, bleibt es
 * bei `false`: Unsicheres wird nicht gestrichen. Aus dem US-Katalog (`katalog` nicht `de`) folgt nichts.
 */
import { readJson } from './util.ts'
import { crAdresseZu, crNamensindex } from './cr-katalog-adresse.ts'
import type { Title } from '../../shared/types.ts'

export interface CrNeinQuellen {
  /** `data/cr-katalog-de.json`, Feld `eintraege`. */
  katalog: { id?: string; titel?: string; slug?: string; audio?: string[]; folgen?: number }[]
  /** `data/crunchyroll-dub.json`, Feld `serien`. */
  dub: { seriesId?: string; katalog?: string; deutschImAngebot?: boolean }[]
}

/** Die Serienkennung aus einer Katalogadresse `…/series/<ID>/<slug>`. */
const kennungAusAdresse = (url: string | undefined): string | undefined => /\/series\/([A-Z0-9]+)\//.exec(url ?? '')?.[1]

export function crKatalogNein(q: CrNeinQuellen): (title: Title) => boolean {
  const index = crNamensindex(q.katalog)
  const jeKennung = new Map<string, { nein: boolean; ja: boolean }>()
  const stand = (id: string) => {
    let s = jeKennung.get(id)
    if (!s) jeKennung.set(id, (s = { nein: false, ja: false }))
    return s
  }
  for (const e of q.katalog) {
    if (!e.id || !(e.folgen && e.folgen > 0) || !e.audio?.length) continue
    stand(e.id)[e.audio.includes('de-DE') ? 'ja' : 'nein'] = true
  }
  for (const s of q.dub) {
    if (!s.seriesId || s.katalog !== 'de' || typeof s.deutschImAngebot !== 'boolean') continue
    stand(s.seriesId)[s.deutschImAngebot ? 'ja' : 'nein'] = true
  }
  return (title) => {
    const kennungen = new Set(
      [title.titleEn, title.titleDe, title.titleRomaji]
        .map((n) => (n ? kennungAusAdresse(crAdresseZu(index, n)) : undefined))
        .filter((k): k is string => !!k),
    )
    if (kennungen.size !== 1) return false
    const s = jeKennung.get([...kennungen][0])
    return !!s && s.nein && !s.ja
  }
}

/** Die Prüfung aus den gespeicherten Dateien; einmal gebaut je Lauf. */
export function crKatalogNeinAusDateien(): (title: Title) => boolean {
  return crKatalogNein({
    katalog: readJson<{ eintraege?: CrNeinQuellen['katalog'] }>('data/cr-katalog-de.json', {}).eintraege ?? [],
    dub: readJson<{ serien?: CrNeinQuellen['dub'] }>('data/crunchyroll-dub.json', {}).serien ?? [],
  })
}
