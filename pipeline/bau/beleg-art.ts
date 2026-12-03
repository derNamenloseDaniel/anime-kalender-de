/**
 * **Wodurch ein Weg als deutsch belegt ist** (Daniel, 03.12.2026: der Hinweis am Abzeichen „✓ Deutsch“ soll sagen, wie genau wir es belegt haben).
 *
 * Der Bau setzt `dub: true` an über dreißig Stellen und hält nicht fest, welche es war. Dieser Nachlauf schreibt deshalb nicht die Ursache,
 * sondern die Belege, die für den Weg in den Quelldateien stehen — jeder davon ist für sich eine überprüfbare Aussage:
 *
 * - `hand@JJJJ-MM-TT`   Handbeleg (`data/dub-confirmed.yaml`) oder Zitat am kuratierten Termin, mit Prüfdatum; gilt je Adresse, sonst je Anbieter des Titels
 * - `katalog@JJJJ-MM-TT` Crunchyroll-Katalog nennt Deutsch für die Serie (`data/crunchyroll-dub.json`), mit Abrufdatum
 * - `meldung`           Sprachangabe der Prime-Seite, von einer angemeldeten Sitzung gelesen (`data/prime-zugeordnet.json`)
 * - `tonspur`           Tonspur laut Streaming-Availability-API (`motnTon`)
 *
 * Nicht erfasst (Kernsatz bleibt): ADN-Sprachcode, Termin des Anbieters, Messurteile der Linkprüfung. Wege mit `dubAbgeleitet` bekommen nichts:
 * sie zeigen „Deutsch laut Anbieter“, kein „✓ Deutsch“. Reihenfolge = Stärke; die Oberfläche zeigt den ersten Eintrag (`web/.../beleg-text.ts`).
 */
import { adressKern } from '../../shared/adresse-kern.ts'
import type { StreamLink, Title } from '../../shared/types.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { motnTonSchluessel } from '../lib/belegstaerke.ts'
import { gruppiereJeKennung } from '../lib/je-kennung.ts'

export interface BelegQuellen {
  /** `titel|adressKern` oder `titel|anbieter` → jüngstes Prüfdatum eines Handbelegs mit Deutsch. */
  hand: ReadonlyMap<string, string>
  /** Adresskern und Serienkennung der Crunchyroll-Serien mit Deutsch im Katalog → Abrufdatum. */
  katalog: ReadonlyMap<string, string>
  /** `titel|adressKern` der Prime-Seiten, deren gelesene Sprachangabe Deutsch nennt. */
  meldung: ReadonlySet<string>
  /** Streams, deren Ton nur die Streaming-Availability-API belegt (`motnTonSchluessel`). */
  motnTon: ReadonlySet<string>
}

const juenger = (a: string | undefined, b: string): string => (a && a > b ? a : b)

/** Die Handbelege mit Deutsch als Nachschlagetabelle; `kanalOhneBeleg` zählt nicht (wie `handJaSchluessel`). */
export function handQuelle(checks: readonly DubCheck[]): Map<string, string> {
  const hand = new Map<string, string>()
  for (const c of checks) {
    if (c.dub !== true || c.kanalOhneBeleg) continue
    const schluessel = c.url ? `${c.anilistId}|${adressKern(c.url)}` : `${c.anilistId}|${c.platform}`
    hand.set(schluessel, juenger(hand.get(schluessel), c.checkedAt))
  }
  return hand
}

type KatalogSerie = { url: string; seriesId?: string; geprueftAm?: string; deutschImAngebot?: boolean }

/** Crunchyroll-Serien mit Deutsch im Katalog, unter Adresskern und Serienkennung abrufbar. */
export function katalogQuelle(serien: readonly KatalogSerie[]): Map<string, string> {
  const katalog = new Map<string, string>()
  /* Eine Serienkennung steht oft unter zwei Adressen mit verschieden frischem Abruf: der jüngste Abruf entscheidet, nie der zuletzt gelesene Eintrag. */
  for (const [kennung, liste] of gruppiereJeKennung(serien, (s) => s.seriesId?.toLowerCase())) {
    const neuester = liste.reduce((a, b) => ((b.geprueftAm ?? '') > (a.geprueftAm ?? '') ? b : a))
    if (!neuester.deutschImAngebot || !neuester.geprueftAm) continue
    katalog.set(`serie:${kennung}`, neuester.geprueftAm)
    for (const s of liste) katalog.set(adressKern(s.url), neuester.geprueftAm)
  }
  for (const s of serien.filter((e) => !e.seriesId && e.deutschImAngebot && e.geprueftAm)) katalog.set(adressKern(s.url), s.geprueftAm!)
  return katalog
}

type PrimeMeldung = { titleId: number; asin?: string; folgen?: { sprachen?: string[] }[] }

/** Prime-Seiten, deren Meldung bei mindestens einer Folge „Deutsch“ nennt, als `titel|adressKern` (Seitenadresse und ASIN). */
export function meldungQuelle(meldungen: Readonly<Record<string, PrimeMeldung>>): Set<string> {
  const da = new Set<string>()
  for (const [url, m] of Object.entries(meldungen)) {
    if (!m.folgen?.some((f) => f.sprachen?.includes('Deutsch'))) continue
    da.add(`${m.titleId}|${adressKern(url)}`)
    if (m.asin) da.add(`${m.titleId}|amazon:${m.asin.toLowerCase()}`)
  }
  return da
}

/** Die Belege eines Wegs in fester Reihenfolge (Stärke); leer, wo keine der vier Quellen ihn nennt. */
export function belegArtenVon(titleId: number, s: StreamLink, q: BelegQuellen): string[] {
  if (s.dub !== true || s.dubAbgeleitet) return []
  const kerne = [adressKern(s.url), adressKern(s.seite)].filter(Boolean)
  const handDatum = [...kerne.map((k) => q.hand.get(`${titleId}|${k}`)), q.hand.get(`${titleId}|${s.platform}`)].filter(Boolean).sort().pop()
  const serie = /\/series\/([a-z0-9]+)/i.exec(s.url)?.[1]?.toLowerCase()
  const katalogDatum = s.platform === 'crunchyroll' ? [...kerne.map((k) => q.katalog.get(k)), serie ? q.katalog.get(`serie:${serie}`) : undefined].filter(Boolean).sort().pop() : undefined
  return [
    handDatum ? `hand@${handDatum}` : '',
    katalogDatum ? `katalog@${katalogDatum}` : '',
    s.platform === 'primevideo' && kerne.some((k) => q.meldung.has(`${titleId}|${k}`)) ? 'meldung' : '',
    q.motnTon.has(motnTonSchluessel(titleId, s.url)) ? 'tonspur' : '',
  ].filter(Boolean)
}

/** Schreibt den stärksten Beleg als `dubBeleg` an jeden belegten Weg, der mindestens einen hat (das Panel liest nur diesen); gibt die Zahl der Wege mit Eintrag zurück. */
export function kennzeichneBelege(titel: Iterable<Title>, q: BelegQuellen): number {
  let n = 0
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      const arten = belegArtenVon(t.id, s, q)
      if (arten.length) {
        s.dubBeleg = arten[0]
        n++
      } else delete s.dubBeleg
    }
  }
  return n
}
