import { adressGleich, dubKey, loadDubChecks, neinHandbelege, type DubCheck } from '../lib/dub-confirmed.ts'
import { baueIstTot, type IstTot } from '../lib/adresse-tot.ts'
import { besterWegBeleg } from '../lib/bester-beleg-je-anbieter.ts'
import { merkeHandWeg } from '../lib/handbeleg-weg.ts'
import { urteilAmWeg } from '../lib/weg-aus-beleg.ts'
import { mitGesperrten } from '../lib/staffelseite-gesperrt.ts'
import { loadWatchLinks, type CuratedWatch } from '../lib/curated.ts'
import { handErstausgabe, ladeErstausgabeVonHand, type ErstausgabeVonHand } from '../lib/erstausgabe-von-hand.ts'
import { gruppiereJeKennung } from '../lib/je-kennung.ts'
import { istFilmKennung } from '../../shared/film-kennung.ts'
import type { PlatformId, StreamLink, Title } from '../../shared/types.ts'

export type CartoonBeleg = Pick<DubCheck, 'anilistId' | 'platform' | 'url' | 'dub' | 'available' | 'dubRanges' | 'checkedAt' | 'note'>

/**
 * Adresse, Urteil und Bereiche, die die Belege eines Titels bei einem Anbieter dem Weg geben: alles aus einer Zeile, gewählt wie bei den Anime
 * (`besterWegBeleg`). Eine Ja-Zeile geht jeder ohne Urteil (Kanal-Ausgabe) vor. Bis 02.01.2027 kamen Adresse und Bereiche aus der jeweils letzten
 * Zeile der Datei, also auch aus zwei Seiten (Lost in Oz: Adresse von Staffel 2, Folgen 1–13 von Staffel 1). Tote Seiten kennt dieser Bau nur
 * als „nicht verfügbar“, die stehen nicht in `zeilen`.
 */
function wegAngaben(zeilen: CartoonBeleg[]): Partial<StreamLink> {
  const ja = zeilen.filter((b) => b.dub === true) // dub-lesart: handbeleg – gemessenes Ja des Belegs, nicht abgeleitet
  const wahl = ja.length ? ja : zeilen
  const beleg = besterWegBeleg(wahl, () => false) ?? wahl.at(-1)!
  return { ...(beleg.url ? { url: beleg.url } : {}), ...(ja.length ? urteilAmWeg(beleg) : {}) }
}

/**
 * Handbelege (negative Kennung) tragen Adresse und Sprache an die Wege der Cartoons nach oder nehmen den Weg heraus.
 * Erst kommen alle Ja, dann nimmt `neinHandbelege` den Weg nur, wenn das Nein der ganzen Plattform gilt: Ein Nein zu einer anderen
 * Prime-Ausgabe nimmt den Weg einer Ausgabe mit Ja nicht mit (Hazbin Hotel: zwei Ja, ein Nein, das spätere Nein löschte den Prime-Weg ganz).
 * `gesperrt` sind die gesperrten Staffelseiten: Sie nehmen nur den Weg mit genau ihrer Adresse.
 * Gibt die Zahl der Ja-Wege zurück.
 */
export function wendeCartoonBelegeAn(titel: Title[], belege: CartoonBeleg[], gesperrt: readonly CartoonBeleg[] = []): number {
  const nachId = new Map(titel.map((t) => [t.id, t]))
  let belegt = 0
  const tragende = belege.filter((b) => b.available !== false && b.dub !== false && (b.dub || b.url))
  for (const zeilen of gruppiereJeKennung(tragende, (b) => dubKey(b.anilistId, b.platform)).values()) {
    const b = zeilen[0]!
    const t = nachId.get(b.anilistId)
    if (!t) continue
    /* Ein Kanal ist ein eigener Weg: Der Beleg zu Prime selbst gilt ihm nicht (`westlich-adressen.ts`). */
    let s = t.streams.find((x) => x.platform === b.platform && !x.kanal)
    if (!s) {
      s = { platform: b.platform as PlatformId, url: '' }
      t.streams.push(s)
      merkeHandWeg(t, s.platform)
    }
    Object.assign(s, wegAngaben(zeilen))
    if (zeilen.some((z) => z.dub === true)) belegt++ // dub-lesart: handbeleg – gemessenes Ja des Belegs, nicht abgeleitet
  }
  const nein = neinHandbelege(belege)
  const seiteGesperrt = (t: Title, s: Title['streams'][number]) => gesperrt.some((g) => g.anilistId === t.id && g.platform === s.platform && adressGleich(g.url, s.url))
  for (const t of titel) t.streams = t.streams.filter((s) => !nein.has(dubKey(t.id, s.platform)) && !seiteGesperrt(t, s))
  return belegt
}

/**
 * **Nie weniger Folgen nennen, als beim Anbieter deutsch gemessen sind** (28.12.2026, N205: Team Zenko Go „22 Folgen“ über Netflix „Fg. 1–26“).
 * `episodes` kommt von TMDB; Anbieter zählen Doppelfolgen und Extras anders, oder TMDB hinkt nach. Die Bereiche der Cartoons zählen
 * durchlaufend über alle Staffeln. Nur anheben, nie senken; ohne Zahl bleibt es ohne. Gibt die Zahl der angehobenen Titel zurück.
 */
export function hebeFolgenzahlAufGemessene(titel: Title[]): number {
  let angehoben = 0
  for (const t of titel) {
    const gemessen = Math.max(0, ...t.streams.flatMap((s) => (s.dubRanges ?? []).filter((r) => r.dub).map((r) => r.to)))
    if (!t.episodes || gemessen <= t.episodes) continue
    t.episodes = gemessen
    angehoben++
  }
  return angehoben
}

/**
 * Handwege aus `data/watch-links.yaml` für Cartoons (negative Kennung, 26.12.2026): „Beutolomäus und die Prinzessin“ steht beim ZDF,
 * JustWatch führt die Serie dort nicht. Nur Einträge mit Quelle; eine schon vorhandene oder tote Adresse kommt nicht dazu
 * (Tot-Quelle im Cartoon-Bau sind nur Handbelege „nicht verfügbar“, wie in `cartoon-jw-wege.ts`). Gibt die Zahl der neuen Wege zurück.
 */
export function ergaenzeCartoonHandWege(titel: Title[], eintraege: CuratedWatch[] = loadWatchLinks(), istTot: IstTot = totLautHandbeleg()): number {
  const nachId = new Map(titel.map((t) => [t.id, t]))
  let neu = 0
  for (const e of eintraege) {
    const t = nachId.get(e.anilistId)
    if (!t || !e.sources?.length) continue
    const da = t.watchLinks ?? []
    const dazu = (e.links ?? []).filter((l) => !istTot(l.url) && !da.some((w) => w.url === l.url))
    if (!dazu.length) continue
    t.watchLinks = [...dazu, ...da]
    neu += dazu.length
  }
  return neu
}

/** Tot ist im Cartoon-Bau nur, was ein Handbeleg „nicht verfügbar“ nennt. */
export function totLautHandbeleg(): IstTot {
  return baueIstTot(new Set(mitGesperrten(loadDubChecks()).flatMap((c) => (c.available === false && c.url ? [c.url] : []))), () => false)
}

/** Die Handeinträge der westlichen Filme oder alle übrigen: Serien und Filme liegen in getrennten Dateien, sonst meldete jede Seite die Einträge der anderen als fehlend. */
export const erstausgabenVonHand = (film: boolean): ErstausgabeVonHand[] => ladeErstausgabeVonHand().filter((e) => istFilmKennung(e.anilistId!) === film)

/**
 * Titelbeleg ohne Weg (26.12.2026, Die Simpsons und South Park standen ohne Deutsch da): Die deutsche Erstausstrahlung aus
 * `data/erstausgabe-von-hand.yaml` (negative Kennung) kommt an den Cartoon. Ein Handbeleg in `dub-confirmed.yaml` braucht einen
 * Anbieter, ein Sendetag von früher belegt aber keine Tonspur bei einem Anbieter — deshalb `deErstausgabe`, nie `dub` am Weg.
 * Ohne `sources` oder Datum zählt ein Eintrag nicht. Westliche Einträge (negative Kennung), die nirgends landen, kommen mit Kennung zurück.
 */
export function setzeCartoonErstausgabe(titel: Title[], eintraege: ErstausgabeVonHand[] = erstausgabenVonHand(false)): { gesetzt: number; uebersprungen: number[] } {
  const nachId = new Map(titel.map((t) => [t.id, t]))
  let gesetzt = 0
  const uebersprungen: number[] = []
  for (const e of eintraege) {
    if (!e.anilistId || e.anilistId > 0) continue
    const t = nachId.get(e.anilistId)
    const beleg = e.sources?.[0]
    if (!t || !beleg || !(e.von || e.zeitraum)) {
      uebersprungen.push(e.anilistId)
      continue
    }
    t.deErstausgabe = { ...(beleg.includes('.wikipedia.org/') ? { quelle: 'wikipedia' as const } : {}), ...handErstausgabe(e, t), beleg }
    gesetzt++
  }
  return { gesetzt, uebersprungen }
}
