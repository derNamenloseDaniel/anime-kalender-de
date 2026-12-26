import type { Release, Title } from '@shared/types.ts'
import { streamStatus, streamWegStatus } from './legende-zeilen.ts'
import type { sortiereNachZugang } from './wege-sortieren.ts'

type Wege = ReturnType<typeof sortiereNachZugang>

/** „Amazon Prime (Aniverse)“ — der Bezugsweg über einen Prime-Kanal; Gruppe 1 ist der Kanal. */
const PRIME_KANAL_WEG = /^(?:Amazon Prime|Prime Video) \((.+)\)$/i

/* Ein Weg aus einer Bündelung (`einzelneWege`) zählt nicht als „Kanal schon da“ und weicht keinem Verweis: seine Adresse bliebe sonst unerreichbar. */
const kanalVon = (w: { shop: string; gebuendelt?: boolean }): string | undefined => (w.gebuendelt ? undefined : PRIME_KANAL_WEG.exec(w.shop)?.[1].toLowerCase())

/** Deutsch ohne Bereichsangabe oder für alle Folgen des Titels — sonst könnte ein zweiter Weg den Rest führen. */
const deckt = (bereiche: Array<{ from: number; to: number; dub: boolean }> | undefined, folgen: number | undefined): boolean =>
  !bereiche?.length || bereiche.some((r) => r.dub && r.from <= 1 && r.to >= (folgen ?? Infinity))

/** Alle Kanäle einer Pille, klein geschrieben: der eigene und die gebündelten. */
const kanaeleDer = (s: Wege[number]['plattformen'][number]): (string | undefined)[] => [s.kanal, ...(s.kanaele ?? [])].map((k) => k?.toLowerCase())

/** Trägt die Zeile eine Sprachaussage (Beleg, JustWatch, laut Anbieter) — nicht offen, nicht nur Untertitel, nicht abgeleitet? */
const belegt = (art: ReturnType<typeof streamStatus>): boolean => art !== 'offen' && art !== 'omu' && art !== 'schwester'

/**
 * **Welche Stream-Wege als Pille stehen** (Daniel, 26.11.2026, Most Heretical Last Boss Queen: Akibapass „nur Untertitel“,
 * dazu „Prime Video (Aniverse)“ und „Amazon Prime (Aniverse)“ nebeneinander).
 *
 * 1. Nur Untertitel ist nie eine Pille: Synchro, nicht Untertitel ist das Projektziel.
 * 2. Ein Kanal ist eine Pille: Verweis („Prime Video (X)“) und Bezugsweg („Amazon Prime (X)“) desselben Kanals sind einer; der Weg mit
 *    Sprachbeleg gewinnt, sonst der Verweis. Gestrichen wird nur diese Dublette, nie ein Weg ohne Widerlegung (Projektregel).
 * 3. Dasselbe gilt für einen offenen Bezugsweg neben einer voll belegten Pille desselben Kanals (26.12.2026, Dan Da Dan Staffel 2: „ADN,
 *    aniverse, Crunchyroll ✓ Deutsch“ und dazu „Amazon Prime (Aniverse)“ offen), beim Film (ein Werk, ein Umfang) auch für einen offenen
 *    zweiten Verweis (Hanasaku Iroha). Deckt der Beleg nicht alle Folgen, bleiben beide stehen.
 */
export function sichtbareWege(gruppen: Wege, title: Title, releases: Release[]): Wege {
  /* Erst die Wege ohne Untertitel-Befund; der Kanalabgleich gilt nur zwischen Zeilen, die selbst stehen bleiben. */
  const ohneOmu = gruppen.map((g) => ({
    ...g,
    plattformen: g.plattformen.filter((s) => streamStatus(title, s, releases) !== 'omu'),
    streamWege: g.streamWege.filter((w) => streamWegStatus(w, title) !== 'omu'),
  }))
  const verweise = ohneOmu.flatMap((g) => g.plattformen).filter((s) => s.kanal)
  const verweisBelegt = new Set(verweise.filter((s) => belegt(streamStatus(title, s, releases))).map((s) => s.kanal!.toLowerCase()))
  const verweisKanaele = new Set(verweise.map((s) => s.kanal!.toLowerCase()))
  const vollBelegt = (s: Wege[number]['plattformen'][number]): boolean => deckt(s.dubRanges, title.episodes) && streamStatus(title, s, releases) === 'belegt'
  const volleKanaele = new Set(ohneOmu.flatMap((g) => g.plattformen).filter(vollBelegt).flatMap(kanaeleDer))
  const wegBelegt = new Set(ohneOmu.flatMap((g) => g.streamWege).filter((w) => belegt(streamWegStatus(w, title))).map(kanalVon))
  return ohneOmu
    .map((g) => ({
      ...g,
      /* Der Verweis weicht nur einem belegten Bezugsweg, dessen Verweis keinen Beleg trägt. */
      plattformen: g.plattformen.filter((s) => {
        const kanal = s.kanal?.toLowerCase()
        const weicht = kanal !== undefined && ((title.format === 'MOVIE' && volleKanaele.has(kanal)) || (wegBelegt.has(kanal) && !verweisBelegt.has(kanal)))
        return !(weicht && !s.dubRanges?.length && streamStatus(title, s, releases) === 'offen')
      }),
      /* Der Bezugsweg weicht dem Verweis desselben Kanals, außer er trägt den Beleg und der Verweis nicht. */
      streamWege: g.streamWege.filter((w) => {
        /* Regel 3 gilt auch für Wege aus einer Bündelung: der Kanal bleibt über seine belegte Pille erreichbar. */
        const jeder = PRIME_KANAL_WEG.exec(w.shop)?.[1].toLowerCase()
        if (jeder !== undefined && volleKanaele.has(jeder) && streamWegStatus(w, title) === 'offen') return false
        const kanal = kanalVon(w)
        if (!kanal) return true
        return !(verweisKanaele.has(kanal) && (verweisBelegt.has(kanal) || !belegt(streamWegStatus(w, title))))
      }),
    }))
    .filter((g) => g.plattformen.length || g.shops.length || g.streamWege.length)
    .map((g, _i, alle) => ({ ...g, zeigeUeberschrift: alle.length > 1 || g.art === 'kauf' }))
}

/** Die Kanäle, die nach `sichtbareWege` noch als Pille stehen (Verweis oder Bezugsweg, auch gebündelt: DRAMAtical Murder nannte Aniverse als Termin und als Weg). */
const sichtbareKanaele = (wege: Wege): Set<string> =>
  new Set(
    wege
      .flatMap((g) => [...g.plattformen.flatMap(kanaeleDer), ...g.streamWege.map((w) => PRIME_KANAL_WEG.exec(w.shop)?.[1].toLowerCase())])
      .filter((k): k is string => Boolean(k)),
  )

/**
 * **Ein Termin ist keine Verfügbarkeit.** Nur Untertitel steht nie da; ein Kanal-Termin entfällt, wo der Kanal schon als Weg dasteht.
 */
export function sichtbareTermine(termine: Release[], wege: Wege): Release[] {
  const kanaele = sichtbareKanaele(wege)
  return termine.filter((r) => r.platform === 'tv' || (r.sprache !== 'omu' && r.sprache !== 'erwartet' && !(r.kanal && kanaele.has(r.kanal.toLowerCase()))))
}
