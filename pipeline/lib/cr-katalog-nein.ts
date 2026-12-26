/**
 * **Verneint der deutsche Crunchyroll-Katalog Deutsch für diesen Titel?**
 *
 * Anlass N-812 (20.12.2026): „Aldnoah.Zero 2" und „Isekai Quartet 2" trugen einen Crunchyroll-Weg aus der JustWatch-Runde „Titel ohne jeden
 * Weg", obwohl `data/crunchyroll-dub.json` (`deutschImAngebot: false`) und `data/cr-katalog-de.json` (`audio` ohne `de-DE`) Deutsch verneinen.
 * JustWatch ist weder Beleg noch Gegenbeleg für den deutschen Ton; dieses Urteil kommt nur aus den beiden Katalogquellen von Crunchyroll selbst.
 *
 * Nein heißt hier: Der Titel gehört zu einer Serienkennung (Katalogname exakt oder Reihenkopf, `crAdresseZu`), mindestens eine Quelle
 * verneint Deutsch, **keine** nennt es. Führt der Katalog die Serie nicht, zählt der gleichlautende Adressname der Messung (Maken-Ki, Domestic
 * Girlfriend: `de/maken-ki`, `deutschImAngebot: false`). Fehlt die Serie in beiden Quellen, ist der Namensabgleich mehrdeutig oder sagt eine Quelle Ja, bleibt es
 * bei `false`: Unsicheres wird nicht gestrichen. Aus dem US-Katalog (`katalog` nicht `de`) folgt nichts.
 */
import { readJson } from './util.ts'
import { crAdresseZu, crNamensindex, nameKern } from './cr-katalog-adresse.ts'
import { geteilteJwKennungen } from './jw-kennung-fremd.ts'
import { zweifelAn } from './katalog-ohne-weg.ts'
import { titelJeJustwatchKennung, type JwBefund } from './jw-vertrauen.ts'
import { todayIso } from '../../shared/time.ts'
import type { Title } from '../../shared/types.ts'

export interface CrNeinQuellen {
  /** `data/justwatch-audio.json` samt Stichtag: Nur für den Amazon-Kanal (siehe `kanalDeutschBelegt`); ohne sie streicht das Nein den Kanal wie bisher. */
  justwatch?: { befunde: Record<string, JwBefund>; heute: string }
  /** `data/cr-katalog-de.json`, Feld `eintraege`. */
  katalog: { id?: string; titel?: string; slug?: string; audio?: string[]; folgen?: number }[]
  /** `data/crunchyroll-dub.json`, Feld `serien`. */
  dub: { url?: string; seriesId?: string; katalog?: string; deutschImAngebot?: boolean }[]
}

/** Die Serienkennung aus einer Katalogadresse `…/series/<ID>/<slug>`. */
const kennungAusAdresse = (url: string | undefined): string | undefined => /\/series\/([A-Z0-9]+)\//.exec(url ?? '')?.[1]

/**
 * Der Amazon-Kanal „Crunchyroll“ ist Prime Video, nicht die Crunchyroll-Seite: Der Crunchyroll-Katalog kennt seine Tonspuren nicht. Weist
 * JustWatch für genau diesen Titel am Kanal `de` aus und gilt der Befund so sicher wie beim Bestandswächter (`zweifelAn`: frisch, Kennung nur an
 * diesem Titel, Tonspur genannt, jede Staffel deutsch), steht Beleg gegen Beleg: Der Weg bleibt, das Nein streicht ihn nicht (N-824).
 */
function kanalDeutschBelegt(justwatch: Record<string, JwBefund>, heute: string): (title: Title, url: string) => boolean {
  let mehrfach: ((jwId: string) => boolean) | undefined
  return (title, url) => {
    if (!/^https?:\/\/watch\.amazon\.de\//.test(url)) return false
    const befund = justwatch[String(title.id)]
    if (!befund?.jwId || befund.ohneTreffer) return false
    const a = befund.angebote?.find((x) => x.url === url)
    if (!a || !(a.audio ?? []).includes('de')) return false
    if (!mehrfach) {
      const geteilt = new Set(geteilteJwKennungen(justwatch).keys())
      const jeKennung = titelJeJustwatchKennung(justwatch)
      mehrfach = (jwId) => geteilt.has(jwId) || (jeKennung.get(jwId) ?? 0) > 1
    }
    return zweifelAn(befund as JwBefund & { jwId: string }, a as Parameters<typeof zweifelAn>[1], 'primevideo', mehrfach, heute) === undefined
  }
}

/** Adressname → Serienkennung der im deutschen Katalog gemessenen Serien (`…/de/<name>`); `null` = mehrdeutig. */
function kennungJeAdressname(dub: CrNeinQuellen['dub']): Map<string, string | null> {
  const je = new Map<string, string | null>()
  for (const s of dub) {
    const k = nameKern(/crunchyroll\.com\/(?:de\/)?([^/?#]+)\/?$/.exec(s.url ?? '')?.[1] ?? '')
    if (!k || !s.seriesId || s.katalog !== 'de') continue
    je.set(k, je.has(k) && je.get(k) !== s.seriesId ? null : s.seriesId)
  }
  return je
}

export function crKatalogNein(q: CrNeinQuellen): (title: Title, kanalUrl?: string) => boolean {
  const index = crNamensindex(q.katalog)
  const jeAdressname = kennungJeAdressname(q.dub)
  const kanalBelegt = q.justwatch ? kanalDeutschBelegt(q.justwatch.befunde, q.justwatch.heute) : () => false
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
  return (title, kanalUrl) => {
    if (kanalUrl && kanalBelegt(title, kanalUrl)) return false
    const namen = [title.titleEn, title.titleDe, title.titleRomaji].filter((n): n is string => !!n)
    const gefunden = (suche: (n: string) => string | null | undefined) => new Set(namen.map(suche).filter((k): k is string => !!k))
    const imKatalog = gefunden((n) => kennungAusAdresse(crAdresseZu(index, n)))
    const kennungen = imKatalog.size ? imKatalog : gefunden((n) => jeAdressname.get(nameKern(n)))
    if (kennungen.size !== 1) return false
    const s = jeKennung.get([...kennungen][0])
    return !!s && s.nein && !s.ja
  }
}

/** Die Prüfung aus den gespeicherten Dateien; einmal gebaut je Lauf. */
export function crKatalogNeinAusDateien(): (title: Title, kanalUrl?: string) => boolean {
  return crKatalogNein({
    justwatch: { befunde: readJson<Record<string, JwBefund>>('data/justwatch-audio.json', {}), heute: todayIso() },
    katalog: readJson<{ eintraege?: CrNeinQuellen['katalog'] }>('data/cr-katalog-de.json', {}).eintraege ?? [],
    dub: readJson<{ serien?: CrNeinQuellen['dub'] }>('data/crunchyroll-dub.json', {}).serien ?? [],
  })
}
