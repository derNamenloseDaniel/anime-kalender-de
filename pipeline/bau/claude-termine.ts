import { readJson, writeJson, log, warn } from '../lib/util.ts'
import { alsTitel, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote } from '../lib/cartoon-aufnahme.ts'
import { synonymeJeTitel } from '../lib/sammel-titel.ts'
import type { NichtZugeordnet } from '../lib/sammel-unzugeordnet.ts'
import { riegelWarnung, uebernahmeAus, uebernahmeZeile } from '../lib/anime2you-uebernahme.ts'
import type { Bestand } from '../lib/anime2you-bestand.ts'
import { autoDiscsOhneKaufwegZurueckhalten } from '../lib/anime2you-disc-kauf.ts'
import { discVerlageSetzen, VERLAGE_DATEI, type VerlagsDatei } from '../lib/anime2you-disc-verlag.ts'
import { discIndexLaden, type DiscIndex } from '../lib/disc-ean.ts'
import { bekannteDiscSlugs } from '../lib/disc-ohne-produktseite.ts'
import { ergaenzeProtokoll, LESER_DATEI, leserFuerBau, leserScharf, leserZeile, schattenLauf, type LeserEintrag, type LeserLauf, type LeserProtokoll } from '../lib/anime2you-leser.ts'
import { istClaudeLesung } from '../lib/claude-lesung.ts'
import { mitWiderspruechen } from '../lib/anime2you-bestand.ts'
import { quellenName } from '../lib/meldungen.ts'
import { todayIso } from '../../shared/time.ts'
import type { Release, Title } from '../../shared/types.ts'

/**
 * Belastbare Claude-Vorschläge als automatische Termine (`lib/anime2you-uebernahme.ts`), von Phase 08 hinter den Feed-Meldungen aufgerufen: was dort oder
 * von Hand schon steht, gewinnt. Die Verluste (kein Titel, mehrdeutig, Handeintrag gewinnt, Riegel …) gehen mit Grund nach `data/proposals/nicht-zugeordnet.json`.
 *
 * Die Leser-Aussagen (`data/proposals/aussagen.json`, `lib/anime2you-leser.ts`) laufen mit: die scharfen Arten (`leserScharf`) werden wie
 * Claudes Vorschläge übernommen, alle übrigen stehen nur in der Schattenzeile (`leser`, Phase 08 schreibt sie über `schreibeLeserSchatten`).
 */
export function termineAusClaude(
  titles: Map<number, Title>,
  vorhanden: Release[],
  lies: typeof readJson = readJson,
  scharf: ReturnType<typeof leserScharf> = leserScharf(),
): { releases: Release[]; nichtZugeordnet: NichtZugeordnet[]; leser: LeserLauf } {
  const gespeichert = lies<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  /* Die gespeicherten Uhrzeit-Warnungen stammen vom letzten Lesen neuer Artikel: hier gilt die heutige Regel. */
  const bestand = { ...gespeichert, vorschlaege: mitWiderspruechen(gespeichert.vorschlaege) }
  const roh = lies<{ aussagen?: LeserEintrag[] }>('data/proposals/aussagen.json', {}).aussagen
  const aussagen = (Array.isArray(roh) ? roh : []).flatMap((e) => (e?.ergebnis?.quelle ? [e.ergebnis] : []))
  const heute = todayIso()
  const leser = schattenLauf(heute, aussagen, bestand.vorschlaege)
  log(leserZeile(leser, scharf))
  const bau = scharf.size ? leserFuerBau(aussagen, bestand.vorschlaege, scharf) : undefined
  if (bau) log(`Leser scharf: ${Object.entries(bau.gezaehlt).map(([k, n]) => `${k} ${n}`).join(', ') || 'nichts'}`)
  const erg = uebernahmeAus({
    vorschlaege: bau ? [...bestand.vorschlaege.filter((v) => !bau.gesperrt.has(v)), ...bau.neu] : bestand.vorschlaege,
    titel: [...titles.values()],
    cartoons: Object.values(ohneTote(lies<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel),
    vorhanden,
    heute,
    synonyme: synonymeJeTitel([...titles.keys()], lies),
  })
  log(uebernahmeZeile(erg.gezaehlt))
  const amRiegel = riegelWarnung(erg.gezaehlt)
  if (amRiegel) warn(amRiegel)
  if (erg.releases.length) log(`Aus Claude-Vorschlägen übernommen: ${erg.releases.map((r) => `${r.name} (${r.sender ?? r.platform}, ${r.schedule.firstEpisodeDate})`).join(', ')}`)
  const nichtZugeordnet = [
    ...erg.verluste.map(({ v, grund, text }) => ({ titel: v.titel, artikel: v.quelle, tag: v.datum!, anbieter: [v.plattform ?? ''], quelle: v.leser ? 'Leser' : 'Claude-Lesung', grund: `${grund}: ${text}` })),
    ...(bau?.widersprueche ?? []).map(({ leser: l, claude, felder }) => ({
      titel: l.titel,
      artikel: l.quelle,
      tag: l.datum!,
      anbieter: [l.plattform ?? ''],
      quelle: 'Leser gegen Claude',
      grund: `widerspruch: Leser und Claude sagen Verschiedenes (${felder.join(', ')}; Claude ${claude.datum ?? 'ohne Tag'}): kein Termin`,
    })),
  ]
  return { releases: erg.releases, nichtZugeordnet, leser }
}

/**
 * Nach den Disc-Schritten (`verschiebungenAnwenden`, aniSearch-Datum) von Phase 08 aufgerufen: eine Disc-Lesung (`auto-a2y-…`) entfällt, wenn derselbe Titel
 * einen anderen Disc-Termin ohne Claude-Slug (Handeintrag, Feed-Termin) am selben Tag führt. Erst nach diesen Schritten tragen die Handeinträge ihren
 * endgültigen Tag; vorher sah `termineAusClaude` noch den Tag aus `data/curated/` und baute zum selben Band einen zweiten Eintrag. Ein anderer Tag
 * bleibt stehen (zwei Quellen, zwei Tage: nichts wird ohne Beleg gestrichen). Ändert `releases` in place und gibt die entfernten Termine zurück.
 */
export function claudeDiscDoppelteEntfernen(releases: Release[]): Release[] {
  const entfernt: Release[] = []
  for (let i = releases.length - 1; i >= 0; i--) {
    const r = releases[i]!
    if (r.platform !== 'disc' || !istClaudeLesung(r)) continue
    const tag = r.schedule.firstEpisodeDate
    const j = releases.findIndex((o) => o !== r && o.platform === 'disc' && !istClaudeLesung(o) && o.titleId === r.titleId && o.schedule.firstEpisodeDate === tag)
    if (j < 0) continue
    const bleibt = mitUeberholtenBelegen(releases[j]!, r)
    /* Die Feed-Meldung kennt keinen Produktlink, die Lesung schon; ein Handeintrag kann eine andere Ausgabe meinen und behält seinen Stand. */
    releases[j] = bleibt.automatisch && !bleibt.buyUrl && r.buyUrl ? { ...bleibt, buyUrl: r.buyUrl } : bleibt
    entfernt.push(...releases.splice(i, 1))
  }
  return entfernt
}

/**
 * Die überholten Belege der entfallenden Lesung (Artikel mit dem Tag vor einer Verschiebung) gehen an den bleibenden Eintrag, sonst wären sie mit ihr weg.
 * Nur Belege mit `stand: 'ueberholt'` und neuer Adresse; ohne einen solchen bleibt der Eintrag unverändert.
 */
function mitUeberholtenBelegen(bleibt: Release, lesung: Release): Release {
  const bekannt = new Set([...bleibt.sources, ...(bleibt.quellen ?? []).map((q) => q.url)])
  const alt = (lesung.quellen ?? []).filter((q) => q.stand === 'ueberholt' && !bekannt.has(q.url))
  if (!alt.length) return bleibt
  const heute = todayIso()
  const bisher = bleibt.quellen ?? bleibt.sources.map((url) => ({ url, name: quellenName(url), gesehenAm: heute, stand: 'aktuell' as const }))
  return { ...bleibt, sources: [...bleibt.sources, ...alt.map((q) => q.url)], quellen: [...bisher, ...alt] }
}

/**
 * Der letzte Disc-Schritt von Phase 08: automatische Disc-Termine bekommen die Produktseite ihres Artikels; wer keine hat und neu ist, wird zurückgehalten
 * (`autoDiscsOhneKaufwegZurueckhalten`) und steht mit Grund in `nicht-zugeordnet.json`. Danach reicht ein Handeintrag mit `buyUrl`.
 * Wird der Ersatz zurückgehalten, für den `claudeDiscDoppelteEntfernen` eine bekannte Lesung gestrichen hat (`entfallen`), kommt die Lesung zurück:
 * ein neuer Artikel nimmt keinen ausgelieferten Termin mit.
 */
export function discsOhneKaufweg(releases: Release[], lies: typeof readJson = readJson, index: DiscIndex = discIndexLaden(), entfallen: readonly Release[] = []): NichtZugeordnet[] {
  const { vorschlaege } = lies<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  const bekannt = bekannteDiscSlugs(lies)
  const zurueck = autoDiscsOhneKaufwegZurueckhalten(releases, vorschlaege, index, bekannt).filter((r) => {
    const alt = entfallen.find((e) => bekannt.has(e.slug) && e.titleId === r.titleId && e.schedule.firstEpisodeDate === r.schedule.firstEpisodeDate)
    if (!alt) return true
    /* Führt ein anderer Eintrag den Tag (Handeintrag), bleibt es bei ihm: der Termin erscheint nie zweimal. */
    if (!releases.some((x) => x.platform === 'disc' && x.titleId === r.titleId && x.schedule.firstEpisodeDate === r.schedule.firstEpisodeDate)) releases.push(alt)
    return false
  })
  if (zurueck.length) warn(`${zurueck.length} neue Disc-Termine ohne Produktseite zurückgehalten (Handeintrag mit buyUrl nötig): ${zurueck.map((r) => `${r.name} (${r.schedule.firstEpisodeDate})`).join(', ')}`)
  return zurueck.map((r) => ({
    titel: r.name,
    artikel: r.sources[0] ?? '',
    tag: r.schedule.firstEpisodeDate,
    anbieter: ['disc'],
    quelle: 'Disc ohne Produktseite',
    grund: 'ohneKaufweg: Der Artikel nennt keine eindeutige Produktseite; ein Handeintrag mit buyUrl macht daraus einen Termin',
  }))
}

/** Automatische Disc-Termine ohne Verlag bekommen den, den ihr Artikel nennt (`lib/anime2you-disc-verlag.ts`). */
function discVerlageErgaenzen(releases: Release[], titles: ReadonlyMap<number, Title>, lies: typeof readJson): void {
  const { vorschlaege } = lies<Pick<Bestand, 'vorschlaege'>>('data/proposals/anime2you-extraktion.json', { vorschlaege: [] })
  const n = discVerlageSetzen(releases, lies<VerlagsDatei>(VERLAGE_DATEI, {}), titles, vorschlaege)
  if (n) log(`${n} automatische Disc-Termine mit dem Verlag aus ihrem Artikel`)
}

/** Phase 08 zum Schluss der Discs: erst der Verlag aus dem Artikel, dann das Zurückhalten ohne Kaufweg. */
export function discsAbschliessen(releases: Release[], titles: ReadonlyMap<number, Title>, lies: typeof readJson = readJson, index?: DiscIndex, entfallen: readonly Release[] = []): NichtZugeordnet[] {
  discVerlageErgaenzen([...releases, ...entfallen], titles, lies)
  return discsOhneKaufweg(releases, lies, index, entfallen)
}

/** Die Tageszeile des Leser-Schattens in `LESER_DATEI`; ein Fehler beim Schreiben stoppt den Bau nicht (er wird gemeldet), die Datei ist nur Messung. */
export function schreibeLeserSchatten(lauf: LeserLauf, lies: typeof readJson = readJson, schreibe: typeof writeJson = writeJson): LeserProtokoll {
  const p = ergaenzeProtokoll(lies<Partial<LeserProtokoll> | null>(LESER_DATEI, null), lauf)
  schreibe(LESER_DATEI, p, true)
  return p
}
