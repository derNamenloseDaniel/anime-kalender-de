import type { Release, Title } from '../../shared/types.ts'
import { adressKern, type DubCheck } from '../lib/dub-confirmed.ts'
import { kanalNamen } from '../lib/kanal-namen.ts'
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
export function kanaeleJeSeite(belege: readonly DubCheck[]): Map<string, Set<string>> {
  const karte = new Map<string, Set<string>>()
  const jungZuerst = belege.filter((c) => c.platform === 'primevideo' && c.url && /Abos: /.test(c.note ?? '')).sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? ''))
  for (const c of jungZuerst) {
    const kanaele = new Set(kanalNamen(c.note))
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
