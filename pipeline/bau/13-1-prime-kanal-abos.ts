import type { Release, Title } from '../../shared/types.ts'
import { adressKern, type DubCheck } from '../lib/dub-confirmed.ts'
import { kanalNameVon } from '../lib/amazon-adresse.ts'
import { aboKennungen, kanalNamen } from '../lib/kanal-namen.ts'
import { belegSeitenKern } from '../lib/kanal-titel.ts'
import { istKeineTitelseite } from './11-7-wege-aus-terminen.ts'

/** „Titel|Adresskern der Prime-Seite“ → die Kanäle (klein, ohne „de“), die der jüngste Handbeleg mit „Abos:“ auf genau dieser Seite gemessen hat. */
export type KanaeleJeSeite = ReadonlyMap<string, ReadonlySet<string>>

/** Die Notiz schreibt „animedigital“, der Termin „ADN“. */
const kanalSchluessel = (name: string): string => {
  const k = name.toLowerCase()
  return k === 'adn' ? 'animedigital' : k
}

/**
 * **Welche Kanäle eine Prime-Seite laut Handbeleg anbietet** (05.12.2026). Eine Seite, die „Abos: animedigitalde, aniversede“ nennt,
 * trägt keinen einzelnen `kanal` am Weg (`kanalAusNotiz` verlangt genau einen), ist aber ein Beleg dafür, dass dort das Aniverse-Abo
 * läuft. Der jüngste Beleg je Seite gilt; Eine Seite kann mehreren Titeln gehören, darum zählt der Schlüssel „Titel|Seite“. Seite = Adresse des Belegs und die Seite, die seine Notiz nennt („Amazon-Seite …“, „Seitenadresse“).
 */
export function kanaeleJeSeite(belege: readonly DubCheck[], lies: (note: string | undefined) => string[] = kanalNamen): Map<string, Set<string>> {
  const karte = new Map<string, Set<string>>()
  const jungZuerst = belege.filter((c) => c.platform === 'primevideo' && c.url && /Abos: /.test(c.note ?? '')).sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? ''))
  for (const c of jungZuerst) {
    const kanaele = new Set(lies(c.note))
    for (const seite of new Set([adressKern(c.url), belegSeitenKern(c)])) if (!karte.has(`${c.anilistId}|${seite}`)) karte.set(`${c.anilistId}|${seite}`, kanaele)
  }
  return karte
}

/**
 * Der Prime-Termin mit Kanal nimmt die Titelseite des einzigen Prime-Weges, dessen Seite laut Handbeleg genau diesen Kanal anbietet.
 * Der Weg selbst trägt keinen Kanal (mehrere Abos auf einer Seite, `kanalAusNotiz`), also fand `adresseDesWegs` ihn nicht und die Pille suchte
 * (19 Titel, 05.12.2026). Zwei Treffer oder kein Beleg mit dem Kanal → keine Übernahme.
 */
export function primeSeiteMitKanalAbo(r: Release, titel: Title, karte: KanaeleJeSeite): string | undefined {
  if (r.platform !== 'primevideo' || !r.kanal) return undefined
  const kanal = kanalSchluessel(r.kanal)
  const treffer = (titel.streams ?? []).filter(
    (s) =>
      s.platform === 'primevideo' &&
      s.url &&
      !istKeineTitelseite(s.url) &&
      (!s.kanal || kanalSchluessel(s.kanal) === kanal) &&
      [s.url, s.seite].some((a) => a && karte.get(`${titel.id}|${adressKern(a)}`)?.has(kanal)),
  )
  return treffer.length === 1 ? treffer[0]!.url : undefined
}

/** Was `setzePrimeZugaenge` an den Prime-Wegen ohne einzelnen Kanal gefunden hat; jeder Weg landet in genau einem der drei ersten Zähler. */
export interface PrimeZugaengeBilanz {
  imPrime: number
  nurKanaele: number
  ohneAngabe: number
  /** Kennungen ohne Anzeigenamen (`KANAL_NAMEN`): der Weg nennt sie nicht. */
  unbekannt: string[]
}

/**
 * **„In Prime enthalten“ kommt aus der Prüfung der Seite, nie aus dem Fehlen eines Kanals** (23.12.2026). Rund ein Drittel der Prime-Wege ohne `kanal`
 * führte auf Seiten, die nur Kanäle anbieten (Detektiv-Conan-Filme: Crunchyroll und RTL+), die Pille sagte „Prime-Abo“. Der jüngste Beleg der Seite
 * nennt Prime: `imPrimeAbo`. Die Kanäle derselben Seite kommen an `kanaele`. Ohne „Abos:“ bleibt der Weg ohne Aussage.
 */
export function setzePrimeZugaenge(titles: Iterable<Title>, belege: readonly DubCheck[]): PrimeZugaengeBilanz {
  const karte = kanaeleJeSeite(belege, aboKennungen)
  const unbekannt = new Set<string>()
  const z: PrimeZugaengeBilanz = { imPrime: 0, nurKanaele: 0, ohneAngabe: 0, unbekannt: [] }
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      if (s.platform !== 'primevideo' || s.kanal || s.zugang === 'kauf') continue
      const abos = [s.url, s.seite].flatMap((a) => (a ? [karte.get(`${t.id}|${adressKern(a)}`)] : [])).find((a) => a?.size)
      if (!abos) {
        z.ohneAngabe++
        continue
      }
      const namen = [...abos].filter((a) => a !== 'prime').flatMap((a) => {
        const name = kanalNameVon(a)
        if (!name) unbekannt.add(a)
        return name ? [name] : []
      })
      const da = new Set((s.kanaele ?? []).map((k) => k.toLowerCase()))
      const neu = [...new Set(namen)].filter((n) => !da.has(n.toLowerCase()))
      if (neu.length) s.kanaele = [...(s.kanaele ?? []), ...neu]
      if (abos.has('prime')) {
        s.imPrimeAbo = true
        z.imPrime++
      } else z.nurKanaele++
    }
  }
  z.unbekannt = [...unbekannt].sort()
  return z
}
