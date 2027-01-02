import { addDays } from '../../shared/time.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { HERABGESTUFT } from './bestand-warnzeile.ts'
import { anbieterDerMeldung, istAbschied, terminDerMeldung, type Vorschlag } from './meldungen.ts'
import { belegtDurchTermin, istStreamingMeldung, type KalenderTermin } from './meldungen-ohne-release.ts'
import { anbieterDesSammelartikels, sammelAnbieter } from './sammelartikel.ts'
import type { NichtZugeordnet } from './sammel-unzugeordnet.ts'
import { mitZusatz } from './sammel-zeile.ts'
import { nurUntertitelGilt, nurUntertitelMeldungen } from './nur-untertitel-gemeldet.ts'
import { spracheDerMeldung, type Sprachbefund } from './sprachbefund.ts'
import { offenBeiAnbieter } from './termin-sprache-offen.ts'

/** So weit voraus zählt ein gemeldeter Starttag. */
export const VORAUS_TAGE = 30

export interface BekannterTermin extends NichtZugeordnet {
  sprache: Sprachbefund
  /** Tag der Meldung. */
  am: string
}

export interface TerminLage {
  imKalender: BekannterTermin[]
  /** Die Quelle nennt nur Untertitel, oder ein Simulcast-Anbieter nennt keine Sprache (`offenBeiAnbieter`): gezählt, kein Fehler. */
  nurUntertitel: BekannterTermin[]
  /** Bekannt, aber nicht im Kalender. */
  fehlt: BekannterTermin[]
  /** Einzelmeldungen mit Tag und Anbieter, deren Überschrift keinen Titel nennt („Disney+ kündigt vier Anime-Neuzugänge an“). */
  ohneTitelname: string[]
}

const SPRACHE_DER_LESUNG: Record<string, Sprachbefund> = { deutsch: 'ja', 'deutsch+omu': 'ja', omu: 'nein' }

/** Die Starttage aus Einzelmeldungen, Sammelartikeln und Claudes Lesung derselben Artikel, je Titel einer. Wo eine andere Meldung nur Untertitel nennt, gilt das. */
export function gemeldeteStarts(meldungen: Vorschlag[], lesungen: GespeicherterVorschlag[]): { termine: BekannterTermin[]; ohneTitelname: string[] } {
  const termine: BekannterTermin[] = []
  const ohneTitelname: string[] = []
  const nurUt = nurUntertitelMeldungen(meldungen, lesungen)
  for (const v of meldungen) {
    for (const e of v.sammel ?? []) {
      if (!e.datum || e.terminOffen) continue
      termine.push({ titel: mitZusatz(e.titel, e.zusatz), artikel: v.articleUrl, tag: e.datum, anbieter: sammelAnbieter(e, anbieterDesSammelartikels(v)), am: v.publishedAt, quelle: 'Sammelartikel', sprache: e.deutsch ? 'ja' : e.spracheOffen ? 'offen' : 'nein', ...(e.datumGeschaetzt ? { tagGeschaetzt: true as const } : {}) })
    }
    const tag = v.category === 'streaming' && !v.sammel?.length && !istAbschied(v.articleTitle) ? terminDerMeldung(v) : undefined
    const anbieter = anbieterDerMeldung(v)
    if (!tag || !anbieter) continue
    const titel = /»([^«]+)«/.exec(v.articleTitle)?.[1]
    if (titel) termine.push({ titel, artikel: v.articleUrl, tag, anbieter: [anbieter], am: v.publishedAt, quelle: 'Einzelartikel', sprache: spracheDerMeldung(v) })
    else ohneTitelname.push(`${v.articleTitle} (${anbieter}, ${tag})`)
  }
  for (const l of lesungen) {
    if (l.art !== 'start' || l.datum?.length !== 10 || !l.plattform) continue
    termine.push({ titel: l.titel, artikel: l.quelle, tag: l.datum, anbieter: [l.plattform], am: l.veroeffentlicht, quelle: 'Claude-Lesung', sprache: SPRACHE_DER_LESUNG[l.sprache] ?? 'unklar' })
  }
  const mitUrteil = termine.map((t) => (t.anbieter.length && t.anbieter.every((anbieter) => nurUntertitelGilt(nurUt, { ...t, text: t.titel, anbieter })) ? { ...t, sprache: 'nein' as const } : t))
  return { termine: mitUrteil, ohneTitelname }
}

/** Ordnet jeden bekannten Starttag der nächsten `VORAUS_TAGE` Tage ein; je Titel, Anbieter und Tag einmal, die Angabe, die am ehesten Deutsch zulässt, gewinnt. */
export function terminLage(meldungen: Vorschlag[], lesungen: GespeicherterVorschlag[], kalender: KalenderTermin[], heute: string): TerminLage {
  const { termine, ohneTitelname } = gemeldeteStarts(meldungen, lesungen)
  const bis = addDays(heute, VORAUS_TAGE)
  const imFenster = (tag: string): boolean => tag >= heute && tag <= bis
  const rang: Record<Sprachbefund, number> = { ja: 0, offen: 1, unklar: 2, nein: 3 }
  const je = new Map<string, BekannterTermin>()
  for (const t of termine.filter((x) => imFenster(x.tag) && x.anbieter.length && istStreamingMeldung(x)).sort((a, b) => rang[a.sprache] - rang[b.sprache])) {
    const k = `${t.titel.toLowerCase().replace(/[^\p{L}\d]+/gu, '')}|${t.anbieter.join()}|${t.tag}`
    if (!je.has(k)) je.set(k, t)
  }
  const lage: TerminLage = { imKalender: [], nurUntertitel: [], fehlt: [], ohneTitelname: ohneTitelname.filter((z) => imFenster(z.slice(-11, -1))) }
  for (const t of je.values()) {
    const deutschMoeglich = t.sprache === 'ja' || t.anbieter.some((a) => offenBeiAnbieter(t.sprache, a))
    lage[belegtDurchTermin(t, kalender) ? 'imKalender' : deutschMoeglich ? 'fehlt' : 'nurUntertitel'].push(t)
  }
  return lage
}

/** Zählzeile (auch bei null) und, wo etwas fehlt, die Warnzeile für den Posteingang. */
export function terminLageZeilen(lage: TerminLage, heute: string): string[] {
  const zeile = `Gemeldete Starttage der nächsten ${VORAUS_TAGE} Tage (Stand ${heute}): ${lage.imKalender.length} im Kalender, ${lage.nurUntertitel.length} nur mit Untertiteln, ${lage.fehlt.length} fehlen (Ziel 0), ${lage.ohneTitelname.length} ohne Titel in der Überschrift${lage.ohneTitelname.length ? `: ${lage.ohneTitelname.join(' | ')}` : ''}`
  if (!lage.fehlt.length) return [zeile]
  const liste = lage.fehlt.map((t) => `${t.titel} (${t.anbieter.join('/')}, ${t.tag}, Sprache ${t.sprache}, ${t.artikel})`).sort()
  return [zeile, `⚠ WARNUNG ${HERABGESTUFT} Starttag gemeldet, aber nicht im Kalender: ${liste.length}: ${liste.join(' ;; ')}`]
}
