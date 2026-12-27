import type { Title } from '../../shared/types.ts'
import { EIGENE_ID_BASIS } from '../../shared/eigene-titel.ts'
import { todayIso } from '../../shared/time.ts'
import type { GespeicherterVorschlag } from '../lib/anime2you-bestand.ts'
import { uebernahmeAus } from '../lib/anime2you-uebernahme.ts'
import type { CuratedEntry } from '../lib/curated.ts'
import { meldungenFuerBau } from '../lib/deutsch-termin-offen.ts'
import { ladeKatalogEintraege } from '../lib/katalog-eingefroren.ts'
import { cartoonPasstZumTermin, releasesAus, terminDerMeldung, type Vorschlag } from '../lib/meldungen.ts'
import { nameDerNeufassung } from '../lib/neufassung-name.ts'
import { vorschlaegeAusAllenSammelartikeln } from '../lib/sammelartikel.ts'
import { spracheDerMeldung } from '../lib/sprachbefund.ts'
import { artikelNamen, norm, titelNamen } from '../lib/titel-name-trifft.ts'
import { log, readJson } from '../lib/util.ts'
import type { ZuletztGebaut } from './gemeldet-aus-katalog.ts'
import { legeKatalogTitelAn } from './katalog-titel.ts'
import { ohneSynchroVonHand } from './ohne-beleg.ts'

/** Die kuratierten Einträge, wie `ladeQuellen` sie liefert; ohne sie zählen nur Meldungen und Lesungen. */
export interface Kuratiert {
  curated?: CuratedEntry[]
  curatedIds?: Record<string, number>
}

/** Kennungen der kuratierten Einträge, aus denen Phase 05 einen Termin baut; ohne Quelle zählt keiner. */
export function kuratierteKennungen({ curated = [], curatedIds = {} }: Kuratiert): number[] {
  return curated.flatMap((e) => (e.schedule?.firstEpisodeDate && e.sources?.length ? [e.anilistId ?? curatedIds[e.slug] ?? 0] : [])).filter((id) => id > 0)
}

/** Ein Katalogtitel zählt nur, wenn sein Jahr zum Termin passt: ein Film von 2018 ist nicht die Serie von 2026. */
const passende = (hinter: Title[], tag: string): Title[] => hinter.filter((t) => cartoonPasstZumTermin(t, tag))

/** Name ohne Satzzeichen; „Love & Lies“ und „Love and Lies“ sind derselbe. */
const schluessel = (name: string): string => norm(name.replace(/&/g, 'and'))

/**
 * Die Titel, die ein Name meinen kann: er steht am Namensanfang, oder ein anderer Teil der Reihe trägt ihn („»X« – Staffel 2“). Vorauswahl, damit nicht
 * jede Meldung gegen alle 20.000 Titel läuft (5,2 s je Bau ohne sie); das Urteil fällt danach `releasesAus`.
 */
function titelZumNamen(z: ZuletztGebaut): (namen: string[]) => ZuletztGebaut {
  const reihe = (t: Title) => t.franchiseId ?? t.id
  const zeilen = [...z.haupt, ...z.hinter].map((t) => ({ reihe: reihe(t), namen: titelNamen(t).map(schluessel) }))
  return (gesucht) => {
    const anfang = gesucht.map(schluessel).filter(Boolean)
    const reihen = new Set(zeilen.filter((e) => e.namen.some((n) => anfang.some((a) => n.startsWith(a)))).map((e) => e.reihe))
    const dabei = (liste: Title[]) => (reihen.size ? liste.filter((t) => reihen.has(reihe(t))) : [])
    return { haupt: dabei(z.haupt), hinter: dabei(z.hinter) }
  }
}

/** Titel, für die eine Meldung einen Tag nennt **und** die deutsche Fassung zusagt. Der Hauptbestand geht vor, sonst verlöre ihn der zweite Bau. */
function ausMeldungen(meldungen: Vorschlag[], z: ZuletztGebaut, heute: string): number[] {
  const zugesagt = meldungen.filter((v) => spracheDerMeldung(v) === 'ja' && terminDerMeldung(v))
  if (!zugesagt.length) return []
  const suche = titelZumNamen(z)
  return zugesagt.flatMap((v) => {
    const tag = terminDerMeldung(v)!
    const { haupt, hinter } = suche([...artikelNamen(v.articleTitle), nameDerNeufassung(v, tag) ?? ''])
    const treffer = releasesAus([v], haupt, [], heute)[0] ?? releasesAus([v], [...haupt, ...passende(hinter, tag)], [], heute)[0]
    return treffer ? [treffer.titleId] : []
  })
}

/** Dasselbe für Claudes Lesungen, mit derselben Prüfung wie der Termin selbst (`uebernahmeAus`): Tag, Titel und deutsche Fassung im Zitat. */
function ausLesungen(lesungen: GespeicherterVorschlag[], z: ZuletztGebaut, heute: string): number[] {
  const deutsch = lesungen.filter((v) => v.datum && v.sprache.startsWith('deutsch'))
  if (!deutsch.length) return []
  const finde = (vorschlaege: GespeicherterVorschlag[], titel: Title[]) => uebernahmeAus({ vorschlaege, titel, vorhanden: [], heute, hoechstens: Infinity }).releases.map((r) => r.titleId)
  const jahre = new Set(deutsch.map((v) => v.datum!.slice(0, 4)))
  return [...finde(deutsch, z.haupt), ...[...jahre].flatMap((j) => finde(deutsch.filter((v) => v.datum!.startsWith(j)), [...z.haupt, ...passende(z.hinter, j)]))]
}

/**
 * **Ein Titel, der bisher nur im Katalog steht, kommt mit seinem belegten Termin sofort in den Bestand** (27.12.2026, Apothekerin-Film 200929: Kinostart
 * mit deutscher Fassung gemeldet, im Kalender nichts; ein kuratierter Termin hätte den Bau mit „Titel 200929 gibt es nicht“ gestoppt).
 * Zwei Wege: ein kuratierter Eintrag mit Quelle zeigt auf ihn, oder eine Meldung bzw. Lesung nennt Tag und deutsche Fassung. Der Termin entsteht wie
 * immer in Phase 05 oder 08; hier kommt nur der Titel dazu, bis `data:fetch` den vollen AniList-Eintrag holt (`fetch.ts`, kuratierte Kennungen).
 * Meldungen mit offener Sprache holt `holeGemeldeteAusKatalog`. Ein Handurteil „keine Synchro“ schlägt Meldung und Lesung, nicht den Handeintrag.
 * Ein Handeintrag nur mit Untertiteln bringt den Titel ebenfalls mit, `verschiebeHinterToggle` nimmt beide wie bisher heraus.
 * **Muss vor `ergaenzeAnisearchTitel` laufen**, sonst bekommt die aniSearch-Seite eine zweite Zeile.
 */
export function holeZugesagteAusKatalog(titles: Map<number, Title>, jpStart: Map<number, string>, jpStartAnzeige: Map<number, string>, zuletzt: ZuletztGebaut, kuratiert: Kuratiert, heute: string = todayIso()): number[] {
  const roh = meldungenFuerBau()
  const lesungen = readJson<{ vorschlaege?: GespeicherterVorschlag[] }>('data/proposals/anime2you-extraktion.json', {}).vorschlaege ?? []
  const handNein = ohneSynchroVonHand()
  const gemeldet = [...ausMeldungen([...roh, ...vorschlaegeAusAllenSammelartikeln(roh)], zuletzt, heute), ...ausLesungen(lesungen, zuletzt, heute)].filter((id) => !handNein.has(id))
  const fehlen = [...new Set([...kuratierteKennungen(kuratiert), ...gemeldet])].filter((id) => !titles.has(id) && id > 0 && id < EIGENE_ID_BASIS)
  /* Eigene Titel, Staffel-Titel und aniSearch-Zeilen (ab `EIGENE_ID_BASIS`) legt ein anderer Schritt an. Der Regelfall: nichts fehlt, dann bleibt der Katalog ungelesen. */
  if (!fehlen.length) return []
  const katalog = new Map(ladeKatalogEintraege().map((e) => [e.id, e]))
  const geholt = fehlen.filter((id) => katalog.has(id))
  for (const id of geholt) legeKatalogTitelAn({ titles, jpStart, jpStartAnzeige }, katalog.get(id)!, { dubConfidence: 'normal' })
  const ohne = fehlen.filter((id) => !katalog.has(id))
  log(`Termin mit deutscher Fassung belegt: ${geholt.length} Titel aus dem Katalog geholt (${geholt.join(', ')}), ${ohne.length} auch dort nicht gefunden (${ohne.join(', ')})`)
  return geholt
}
