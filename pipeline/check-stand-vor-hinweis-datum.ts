/**
 * Unser datierter Stand gilt, bis es einen neueren Hinweis mit Deutsch gibt (20.12.2026, N-828, Daniel: „ist dessen Quelle verlässlich → zeigen, sonst auf die Prüfliste“).
 *
 * Ein Weg „Deutsch laut JustWatch“ (`dubQuelle: 'justwatch'`, ohne `dub`) ist ein Hinweis, nie ein Beleg. Ist sein Befund nicht jünger als der Stand einer früheren Staffel
 * an derselben Seite (`dubStand <= Datum des Stands`), fällt er; ist er jünger, bleibt er und steht im Baulog als „neuerer Hinweis“. Ein Stand ohne Datum vergleicht nichts.
 * „Zeigen“ bei verlässlicher Quelle baut dieser Schritt nicht neu: Ein Weg mit eigener Sprachangabe (`dub: true` + `dubBeleg`) ist kein Hinweis und bleibt immer (Gegenglieder unten).
 *
 * Aufruf: `npx tsx pipeline/check-stand-vor-hinweis-datum.ts`
 */
import { readFileSync } from 'node:fs'
import { entferneUeberholteHinweise, istJwHinweis, pruefeHinweise, standDatum } from './bau/13-0-stand-vor-hinweis.ts'
import type { StreamLink, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NETFLIX = 'https://www.netflix.com/title/80238012'
const PRIME = 'https://www.amazon.de/gp/video/detail/B0FIXTURE1'
const DISNEY = 'https://www.disneyplus.com/browse/entity-fixture-1'
const nein: StreamLink['dubRanges'] = [{ from: 1, to: 155, dub: true }, { from: 156, to: 170, dub: false }]
const ja: StreamLink['dubRanges'] = [{ from: 1, to: 155, dub: true }, { from: 156, to: 170, dub: true }]
const stream = (zusatz: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: NETFLIX, zugang: 'abo', ...zusatz }) as StreamLink
const titel = (id: number, jpYear: number, episodes: number | undefined, streams: StreamLink[]): Title =>
  ({ id, franchiseId: 1, jpYear, episodes, format: 'TV', titleEn: 'Fixture Clover', streams, watchLinks: [] }) as unknown as Title
const s1 = (streams: StreamLink[]) => titel(1, 2017, 170, streams)
const s2 = (streams: StreamLink[]) => titel(2, 2026, undefined, streams)
const stand = (zusatz: Partial<StreamLink> = {}) => stream({ dub: true, dubRanges: nein, dubBeleg: 'hand@2026-08-31', ...zusatz })
const jw = (dubStand: string, zusatz: Partial<StreamLink> = {}) => stream({ dubQuelle: 'justwatch', dubStand, ...zusatz })
const fund = (titles: Title[]) => pruefeHinweise(titles)
const faellt = (titles: Title[]) => fund(titles).ueberholt.length === 1 && fund(titles).neuer.length === 0
const neuer = (titles: Title[]) => fund(titles).neuer.length === 1 && fund(titles).ueberholt.length === 0
const keiner = (titles: Title[]) => fund(titles).neuer.length === 0 && fund(titles).ueberholt.length === 0

console.log('\nstandDatum (reine Funktion):')
pruefe('hand@Datum: das Datum', standDatum('hand@2026-08-31') === '2026-08-31')
pruefe('katalog@Datum: das Datum', standDatum('katalog@2026-12-01') === '2026-12-01')
pruefe('meldung: kein Datum', standDatum('meldung') === undefined)
pruefe('tonspur: kein Datum', standDatum('tonspur') === undefined)
pruefe('ohne Beleg: kein Datum', standDatum(undefined) === undefined)
pruefe('hand ohne Datum: kein Datum', standDatum('hand@') === undefined)
pruefe('Datum ohne Muster (hand@2026-8-1): kein Datum', standDatum('hand@2026-8-1') === undefined)
pruefe('fremde Art mit Datum (tonspur@2026-08-31): kein Datum', standDatum('tonspur@2026-08-31') === undefined)

console.log('\nistJwHinweis (reine Funktion):')
pruefe('JustWatch mit Datum, ohne dub: Hinweis', istJwHinweis(jw('2026-12-01')))
pruefe('JustWatch mit Datum, aber dub true: kein Hinweis (eigenes Urteil)', !istJwHinweis(jw('2026-12-01', { dub: true })))
pruefe('Weg ohne dubQuelle: kein JW-Hinweis', !istJwHinweis(stream({ dubStand: '2026-12-01' })))
pruefe('JustWatch ohne Datum: kein JW-Hinweis', !istJwHinweis(stream({ dubQuelle: 'justwatch' })))
pruefe('JustWatch mit fehlerhaftem Datum: kein JW-Hinweis', !istJwHinweis(jw('01.12.2026')))

console.log('\nRolle Hinweis (Datum gegen Stand hand@2026-08-31):')
pruefe('JW-Hinweis jünger als der Stand: bleibt, steht als neuer', neuer([s1([stand()]), s2([jw('2026-12-12')])]), fund([s1([stand()]), s2([jw('2026-12-12')])]))
pruefe('der neuere Hinweis nennt Titel, Datum und Stand', (() => { const n = fund([s1([stand()]), s2([jw('2026-12-12')])]).neuer[0]; return n?.titleId === 2 && n.dubStand === '2026-12-12' && /hand@2026-08-31 an Titel 1/.test(n.stand) })())
pruefe('JW-Hinweis älter als der Stand: fällt', faellt([s1([stand()]), s2([jw('2026-08-30')])]))
pruefe('JW-Hinweis vom Tag des Stands (gleich): fällt, der Stand gilt', faellt([s1([stand()]), s2([jw('2026-08-31')])]))
pruefe('JW-Hinweis einen Tag nach dem Stand: bleibt, neuer', neuer([s1([stand()]), s2([jw('2026-09-01')])]))
pruefe('Hinweis ohne Sprache (7505): fällt unverändert', faellt([s1([stand()]), s2([stream({})])]))
pruefe('Weg mit eigenem Urteil (dub true + dubBeleg): kein Hinweis, bleibt immer', keiner([s1([stand()]), s2([stream({ dub: true, dubBeleg: 'hand@2026-08-01' })])]))
pruefe('Weg mit eigenem Urteil (dub true + dubBeleg katalog, älter als der Stand): bleibt', keiner([s1([stand()]), s2([stream({ dub: true, dubBeleg: 'katalog@2026-01-01' })])]))
pruefe('JW-Hinweis als nur Hinweis (dubHintOnly), älter: fällt auch', faellt([s1([stand()]), s2([jw('2026-08-30', { dubHintOnly: true })])]))
pruefe('JW-Hinweis als nur Hinweis (dubHintOnly), jünger: bleibt, neuer', neuer([s1([stand()]), s2([jw('2026-12-12', { dubHintOnly: true })])]))

console.log('\nRolle Stand:')
pruefe('Stand mit Bereichsende Nein (hand@): JW älter fällt', faellt([s1([stand()]), s2([jw('2026-08-01')])]))
pruefe('Stand katalog@2026-12-01 mit dub false: JW älter fällt', faellt([s1([stream({ dub: false, dubBeleg: 'katalog@2026-12-01' })]), s2([jw('2026-11-30')])]))
pruefe('Stand katalog@2026-12-01 mit dub false: JW jünger bleibt, neuer', neuer([s1([stream({ dub: false, dubBeleg: 'katalog@2026-12-01' })]), s2([jw('2026-12-02')])]))
pruefe('Stand endet mit Deutsch: kein Fall', keiner([s1([stand({ dubRanges: ja })]), s2([jw('2026-08-01')])]))
pruefe('Stand endet mit Deutsch: auch jüngerer JW-Hinweis kein neuer Eintrag', keiner([s1([stand({ dubRanges: ja })]), s2([jw('2026-12-12')])]))
pruefe('Stand ohne Datum (meldung, Ende Nein): älterer JW-Hinweis bleibt', keiner([s1([stand({ dubBeleg: 'meldung' })]), s2([jw('2026-08-01')])]))
pruefe('Stand ohne Datum (meldung, Ende Nein): jüngerer JW-Hinweis bleibt ohne Neu-Eintrag', keiner([s1([stand({ dubBeleg: 'meldung' })]), s2([jw('2026-12-12')])]))
pruefe('Stand ohne Beleg: kein Stand, kein Fall', keiner([s1([stand({ dubBeleg: undefined })]), s2([jw('2026-08-01')])]))
pruefe('Stand ohne Datum (tonspur), Hinweis ohne Sprache: fällt wie in 7505', faellt([s1([stand({ dubBeleg: 'tonspur' })]), s2([stream({})])]))
pruefe('zwei Stände, der jüngere gilt: JW zwischen beiden fällt', faellt([titel(1, 2015, 12, [stand({ dubBeleg: 'hand@2026-03-01' })]), titel(2, 2017, 12, [stand({ dubBeleg: 'hand@2026-08-31' })]), titel(3, 2026, undefined, [jw('2026-05-01')])]))
pruefe('zwei Stände, der jüngere gilt: JW nach beiden ist neuer', fund([titel(1, 2015, 12, [stand({ dubBeleg: 'hand@2026-03-01' })]), titel(2, 2017, 12, [stand({ dubBeleg: 'hand@2026-08-31' })]), titel(3, 2026, undefined, [jw('2026-09-02')])]).neuer.length === 1)

console.log('\nRolle Seite:')
pruefe('dieselbe Seite mit Ländersegment (de-en): fällt', faellt([s1([stand()]), s2([jw('2026-08-01', { url: 'https://www.netflix.com/de-en/title/80238012' })])]))
pruefe('dieselbe Seite mit Ländersegment (de-en): jünger ist neuer', neuer([s1([stand()]), s2([jw('2026-12-12', { url: 'https://www.netflix.com/de-en/title/80238012' })])]))
pruefe('andere Seite: bleibt, kein Fall', keiner([s1([stand()]), s2([jw('2026-08-01', { url: 'https://www.netflix.com/title/99999999' })])]))
pruefe('andere Seite, jünger: kein Neu-Eintrag', keiner([s1([stand()]), s2([jw('2026-12-12', { url: 'https://www.netflix.com/title/99999999' })])]))

console.log('\nRolle Anbieter:')
const primeStand = stand({ platform: 'primevideo', url: PRIME })
pruefe('Netflix: älterer JW-Hinweis fällt', faellt([s1([stand()]), s2([jw('2026-08-01')])]))
pruefe('Prime: älterer JW-Hinweis fällt', faellt([s1([primeStand]), s2([jw('2026-08-01', { platform: 'primevideo', url: PRIME })])]))
pruefe('Prime: jüngerer JW-Hinweis ist neuer', neuer([s1([primeStand]), s2([jw('2026-12-12', { platform: 'primevideo', url: PRIME })])]))
pruefe('Stand Disney+ gegen JW-Hinweis Netflix: bleibt, kein Fall', keiner([s1([stand({ platform: 'disneyplus', url: DISNEY })]), s2([jw('2026-08-01')])]))
pruefe('Stand Disney+ gegen jüngeren JW-Hinweis Netflix: kein Neu-Eintrag', keiner([s1([stand({ platform: 'disneyplus', url: DISNEY })]), s2([jw('2026-12-12')])]))

console.log('\nRolle Kennzeichen (`dubBeleg` ohne Belegwert, kein eigener Stand):')
for (const art of ['anderswo', 'netflix-eigen']) {
  const nur = s1([stand({ dubBeleg: art })])
  pruefe(`Stand nur mit Kennzeichen ${art}: Hinweis ohne Sprache bleibt`, keiner([nur, s2([stream({})])]), fund([nur, s2([stream({})])]))
  pruefe(`Stand nur mit Kennzeichen ${art}: JW-Hinweis bleibt ohne Eintrag`, keiner([nur, s2([jw('2026-08-01')])]))
  const daneben = s1([stand({ dubBeleg: art }), stand({ dubBeleg: 'hand@2026-08-31' })])
  pruefe(`Kennzeichen ${art} vor dem belegten Weg derselben Seite: der Beleg gilt`, /hand@2026-08-31/.test(fund([daneben, s2([stream({})])]).ueberholt[0]?.stand ?? ''), fund([daneben, s2([stream({})])]))
}

console.log('\nRolle Datum (Zeichenkettenvergleich JJJJ-MM-TT):')
const jahresende = (hinweis: string) => [s1([stand({ dubBeleg: 'hand@2026-12-31' })]), s2([jw(hinweis)])]
pruefe('Jahresgrenze: JW 2027-01-01 gegen Stand 2026-12-31 ist neuer', neuer(jahresende('2027-01-01')))
pruefe('Jahresgrenze: JW 2026-12-31 gegen Stand 2026-12-31 fällt', faellt(jahresende('2026-12-31')))
pruefe('Jahresgrenze: JW 2026-12-30 gegen Stand 2026-12-31 fällt', faellt(jahresende('2026-12-30')))
const monatsende = (hinweis: string) => [s1([stand({ dubBeleg: 'hand@2026-01-31' })]), s2([jw(hinweis)])]
pruefe('Monatsgrenze: JW 2026-02-01 gegen Stand 2026-01-31 ist neuer', neuer(monatsende('2026-02-01')))
pruefe('Monatsgrenze: JW 2026-01-31 gegen Stand 2026-01-31 fällt', faellt(monatsende('2026-01-31')))
pruefe('fehlerhaftes Datum (dubStand ohne Muster): kein Fall', keiner([s1([stand()]), s2([jw('Dezember 2026')])]))
pruefe('fehlerhaftes Datum (Tag ohne Null): kein Fall', keiner([s1([stand()]), s2([jw('2026-9-1')])]))

console.log('\nBau (entferneUeberholteHinweise, Baulog):')
const zeilen: string[] = []
const alt = console.log
const mitLog = <T>(f: () => T): T => {
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return f()
  } finally {
    console.log = alt
  }
}
const aelter = stream({ url: 'https://www.netflix.com/de-en/title/80238012', dubQuelle: 'justwatch', dubStand: '2026-08-01' })
const juenger = stream({ platform: 'primevideo', url: PRIME, dubQuelle: 'justwatch', dubStand: '2026-12-12' })
const T2 = s2([aelter, juenger, stream({ platform: 'netflix', url: NETFLIX, dub: true, dubBeleg: 'hand@2026-12-01' })])
const T1 = s1([stand(), stand({ platform: 'primevideo', url: PRIME })])
const n = mitLog(() => entferneUeberholteHinweise([T1, T2]))
pruefe('ein Weg fällt (der ältere JW-Hinweis), Zahl gemeldet', n === 1, n)
pruefe('der jüngere JW-Hinweis (Prime) bleibt und bleibt ohne dub', T2.streams?.some((s) => s.platform === 'primevideo' && s.dubQuelle === 'justwatch' && s.dub === undefined) === true, T2.streams)
pruefe('der Weg mit eigenem Urteil an Netflix bleibt', T2.streams?.some((s) => s.dub === true && s.dubBeleg === 'hand@2026-12-01') === true, T2.streams)
pruefe('der ältere JW-Hinweis (Netflix) ist weg', !T2.streams?.some((s) => s.dubStand === '2026-08-01'), T2.streams)
pruefe('Baulog: „Neuerer Hinweis als der Stand: 1 Weg(e)“ mit Titel, Anbieter, Datum und Stand', zeilen.some((z) => /Neuerer Hinweis als der Stand: 1 Weg\(e\) bleiben, nur Prüfliste \(2 primevideo: JustWatch 2026-12-12 jünger als Stand hand@2026-08-31 an Titel 1/.test(z)), zeilen)
pruefe('Baulog: die Zeile „Stand schlägt Hinweis“ nennt den gefallenen Weg', zeilen.some((z) => /Stand schlägt Hinweis: 1 Weg\(e\) ohne eigene Sprachangabe bei 1 Titel\(n\)/.test(z) && /2 netflix: Stand hand@2026-08-31/.test(z)), zeilen)
const leer: string[] = []
console.log = (...a: unknown[]) => void leer.push(a.join(' '))
const keinFund = entferneUeberholteHinweise([s1([stand()]), s2([])])
console.log = alt
pruefe('ohne Fund: 0, die Zeile „Neuerer Hinweis“ steht trotzdem mit Zahl 0', keinFund === 0 && leer.some((z) => /Neuerer Hinweis als der Stand: 0 Weg\(e\)/.test(z)), leer)
const gleich = s2([jw('2026-08-31')])
mitLog(() => entferneUeberholteHinweise([s1([stand()]), gleich]))
pruefe('JW-Hinweis vom Tag des Stands wird im Bau entfernt', !gleich.streams?.length, gleich.streams)

const doppelt = s2([jw('2026-08-01'), jw('2026-12-12')])
mitLog(() => entferneUeberholteHinweise([s1([stand()]), doppelt]))
pruefe('zwei JW-Hinweise an derselben Adresse: nur der ältere fällt, der jüngere bleibt', doppelt.streams?.length === 1 && doppelt.streams[0]?.dubStand === '2026-12-12', doppelt.streams)

console.log('\nVerdrahtung (13-schreiben.ts):')
const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
const gesperrt = schreiben.indexOf('streicheGesperrteBelegeImBau(allTitles)')
const aufruf = schreiben.indexOf('entferneUeberholteHinweise(allTitles)')
pruefe('der Schritt läuft im Schreiben, nach den gesperrten Belegen und vor der Auslieferung', gesperrt > 0 && aufruf > gesperrt && aufruf < schreiben.indexOf('baueAuslieferung('), { gesperrt, aufruf })

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
