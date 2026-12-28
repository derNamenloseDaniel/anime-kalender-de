/**
 * Zusicherungen zum Schnitt der geteilten Woche (`lib/wochen-teilen.ts`, `shared/wochen-teil.ts`): welche Tage in der Startdatei stehen, was ihre Kacheln mitbringen,
 * die Zahlen der übrigen Tage, ein Tag, der allein zu groß ist, und Teile aus zwei Ständen. Die Grenze am ganzen Seitenbau prüft `check-wochen-start-grenze.ts`,
 * die Anzeige `check-wochen-rest.ts`. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-wochen-teilen.ts`.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { gzipSync } from 'node:zlib'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { terminSorte } from '../shared/termin-sorte.ts'
import type { WochenDatei } from '../shared/wochen-datei.ts'
import { entpackeKachel, packeKachel } from '../shared/wochen-packen.ts'
import { fuegeWoche, WOCHE_START_GRENZE, type WochenRest, type WochenTeil } from '../shared/wochen-teil.ts'
import { kulisseRelease, kulisseTermin, kulisseTitel, TAGE, wochenKulisse } from './lib/wochen-kulisse.ts'
import { ergaenzeWochenTeile, gzipGroesse, teileWoche, teilungZeile, zahlenJeTag, type WochenTeilung } from './lib/wochen-teilen.ts'

const g = globalThis as Record<string, unknown>
g.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }
g.window = { localStorage: g.localStorage, addEventListener() {}, removeEventListener() {} }
const { baueDataset } = await import('../web/src/lib/data.ts')
const { EMPTY_FILTERS, eventsFuerAnsichtGen } = await import('../web/src/lib/filters.ts')
const { istStaffelstart } = await import('../web/src/lib/staffelstart.ts')
const { tvPremiere } = await import('../web/src/lib/tv-premiere.ts')
const { neuesteErschienen } = await import('../web/src/lib/gesehen.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const META = { genres: ['Action'], keywords: [] } as never
const roh = <T>(x: T): T => structuredClone(x)
const auspacken = (t: WochenTeilung): { start: WochenTeil; rest: WochenRest } => ({ start: entpackeKachel(roh(t.start)), rest: entpackeKachel(roh(t.rest!)) as WochenRest })
const ids = (liste: readonly { id: unknown }[]): string => liste.map((x) => x.id).join()
const VOLL = wochenKulisse(24)

console.log('\nWelche Tage')
{
  pruefe('die Grenze sind 10 KB, gemessen wie im Start-Budget', WOCHE_START_GRENZE === 10240 && gzipGroesse(VOLL) === gzipSync(JSON.stringify(VOLL), { level: 9 }).length)
  const lage = (heute: string) => { const { von, bis } = teileWoche(VOLL, heute).start.erst!; return `${von} ${bis}` }
  pruefe('ab heute vorwärts: vergangene Tage nie', TAGE.every((t) => lage(t).startsWith(t)), TAGE.map(lage))
  pruefe('bis sie voll ist: am Anfang der Woche mehrere Tage, sonntags einer', TAGE.slice(0, 5).every((t) => lage(t).slice(11) > t) && lage(TAGE[6]).slice(11) === TAGE[6], TAGE.map(lage))
  pruefe('ein Stand vor der Woche füllt ab Montag, einer danach den Sonntag', lage('2026-12-20') === lage(TAGE[0]) && lage('2027-01-03') === `${TAGE[6]} ${TAGE[6]}`, [lage('2026-12-20'), lage('2027-01-03')])
  const bis = teileWoche(VOLL, TAGE[1]).start.erst!.bis
  const groesse = (grenze: number) => teileWoche(VOLL, TAGE[1], grenze)
  const genau = gzipGroesse(teileWoche(VOLL, TAGE[1]).start)
  pruefe('genau an der Grenze passt der Tag noch, ein Byte darunter nicht mehr', groesse(genau).start.erst!.bis === bis && groesse(genau - 1).start.erst!.bis < bis, [bis, groesse(genau).start.erst!.bis, groesse(genau - 1).start.erst!.bis])
  const ganz = gzipGroesse(packeKachel(VOLL))
  pruefe('passt die ganze Woche, bleibt sie eine Datei ohne Vermerk', !groesse(ganz).rest && groesse(ganz).start.erst === undefined && isDeepStrictEqual(entpackeKachel(roh(groesse(ganz).start)), VOLL) && groesse(ganz - 1).rest !== undefined)
}

console.log('\nWas die Startdatei mitbringt')
{
  const { start, rest } = auspacken(teileWoche(VOLL, TAGE[1]))
  const da = (e: ReleaseEvent) => e.date >= start.erst!.von && e.date <= start.erst!.bis
  const gezeigt = new Set(VOLL.events.filter(da).map((e) => e.titleId))
  pruefe('jeder Termin ihrer Tage steht darin', ids(start.events.filter(da)) === ids(VOLL.events.filter(da)))
  pruefe('Titel nur zu diesen Tagen, samt allen ihren übrigen Terminen', start.titles.every((t) => gezeigt.has(t.id)) && start.titles.length === gezeigt.size && ids(start.events) === ids(VOLL.events.filter((e) => gezeigt.has(e.titleId))) && start.events.some((e) => !da(e)))
  pruefe('jeder Termin hat Release und Titel, in beiden Teilen', [start, rest].every((t) => t.events.every((e) => t.releases.some((r) => r.slug === e.releaseSlug) && t.titles.some((x) => x.id === e.titleId))))
  pruefe('zusammen ist es die Woche, in ihrer Reihenfolge', isDeepStrictEqual(fuegeWoche(start, rest), VOLL))
  const doppelt = start.titles.filter((t) => rest.titles.some((x) => x.id === t.id)).length + start.events.filter((e) => rest.events.some((x) => x.id === e.id)).length + start.releases.filter((r) => rest.releases.some((x) => x.slug === r.slug)).length
  pruefe('nichts steht in beiden', doppelt === 0, doppelt)
}

console.log('\nEin Termin ohne Titel im Bestand (-1) und ein Titel mit zwei Releases')
{
  const film = kulisseRelease(-1, { slug: 'film', platform: 'adn', releaseType: 'movie' })
  const frueher = kulisseRelease(900001, { slug: 'r-frueher', schedule: { firstEpisodeDate: '2026-10-01', firstEpisodeNumber: 1 } as Release['schedule'] })
  const woche: WochenDatei = { ...VOLL, releases: [...VOLL.releases.slice(0, 9), film, frueher, ...VOLL.releases.slice(9)], events: [...VOLL.events, kulisseTermin(film, TAGE[0], 1), kulisseTermin(film, TAGE[6], 1)] }
  const { start, rest } = auspacken(teileWoche(woche, TAGE[0]))
  pruefe('sein Release kommt über den Namen mit, sein Termin am letzten Tag bleibt im Rest', start.releases.some((r) => r.slug === 'film') && start.events.filter((e) => e.titleId === -1).length === 1 && rest.events.filter((e) => e.titleId === -1).length === 1)
  pruefe('auch das ältere Release eines gezeigten Titels kommt mit (Premiere, Staffelstart)', start.releases.some((r) => r.slug === 'r-frueher'))
  pruefe('und zusammen ist es wieder die Woche', isDeepStrictEqual(fuegeWoche(start, rest), woche))
}

console.log('\nDie Kacheln der ersten Tage sehen aus wie mit der ganzen Woche')
{
  const { start } = auspacken(teileWoche(VOLL, TAGE[2]))
  const [klein, gross] = [start, VOLL].map((w) => baueDataset(roh(w.titles), roh(w.releases), roh(w.events), META)) as [ReturnType<typeof baueDataset>, ReturnType<typeof baueDataset>]
  const bild = (d: typeof klein) => d.events.filter((e) => e.date >= start.erst!.von && e.date <= start.erst!.bis).map((e) => [e.id, istStaffelstart(e, d), tvPremiere(e, d), neuesteErschienen(d.events as never, e.titleId, TAGE[2], '19:00')])
  pruefe('Staffelstart, TV-Premiere und neueste Folge gleich', isDeepStrictEqual(bild(klein), bild(gross)) && bild(klein).some((z) => z[3] === 4), bild(klein)[0])
}

console.log('\nZahlen der übrigen Tage')
{
  const omu = kulisseRelease(900001, { slug: 'r-omu', sprache: 'omu' } as never)
  const ecchi = kulisseTitel(900777, { genres: ['Action', 'Ecchi'] })
  const eRelease = kulisseRelease(900777)
  const tv = VOLL.releases.find((r) => r.platform === 'tv')!
  const woche: WochenDatei = { ...VOLL, titles: [...VOLL.titles, ecchi], releases: [...VOLL.releases, omu, eRelease], events: [...VOLL.events, kulisseTermin(omu, TAGE[4], 9, { sprache: 'omu' } as never), kulisseTermin(eRelease, TAGE[4], 2), kulisseTermin(tv, TAGE[4], 8)] }
  const d = baueDataset(roh(woche.titles), roh(woche.releases), roh(woche.events), META)
  const lauf = eventsFuerAnsichtGen(d, EMPTY_FILTERS, TAGE[0], new Set(), false)
  let schritt = lauf.next()
  while (!schritt.done) schritt = lauf.next()
  const { liste } = schritt.value
  const soll = TAGE.map((tag) => ['stream', 'tv', 'disc'].map((s) => liste.filter((e) => e.date === tag && terminSorte(e) === s).length))
  const ist = zahlenJeTag(woche)
  pruefe('dieselben wie in der echten Ansicht der Vorgabe: ohne Untertitel-Fassungen, ohne Ecchi', isDeepStrictEqual(TAGE.map((t) => ist.get(t)), soll) && soll[4]![1] === soll[4]![2]! + 1, [soll, [...ist.values()]])
  const { erst } = teileWoche(woche, TAGE[1]).start
  pruefe('sie stehen für jeden Tag dabei, der nicht ganz da ist, und nur für die', Object.keys(erst!.zahlen).join() === TAGE.filter((t) => t < erst!.von || t > erst!.bis).join() && isDeepStrictEqual(erst!.zahlen[TAGE[0]], soll[0]), erst)
  pruefe('ein Tag ohne Termine steht mit Nullen da', zahlenJeTag({ ...woche, events: [] }).get(TAGE[3])?.join() === '0,0,0')
}

console.log('\nEin Tag, der allein zu groß ist')
{
  const riesig = wochenKulisse(75)
  const t = teileWoche(riesig, TAGE[2])
  const { start, rest } = auspacken(t)
  const { tag, drin, alle } = t.angeschnitten!
  const heutige = riesig.events.filter((e) => e.date === TAGE[2])
  pruefe('die Startdatei bleibt unter der Grenze und trägt den Anfang des Tages', gzipGroesse(t.start) <= WOCHE_START_GRENZE && tag === TAGE[2] && alle === heutige.length && drin > 20 && drin < alle && heutige.slice(0, drin).every((e) => start.events.some((x) => x.id === e.id)), [gzipGroesse(t.start), drin, alle])
  pruefe('ein Termin mehr hätte nicht gepasst', gzipGroesse(t.start) > WOCHE_START_GRENZE - 400, gzipGroesse(t.start))
  pruefe('kein Tag gilt als ganz da, auch der angeschnittene steht mit seiner Zahl dabei', start.erst!.von === '' && start.erst!.bis === '' && Object.keys(start.erst!.zahlen).join() === TAGE.join())
  pruefe('und zusammen ist es die Woche', isDeepStrictEqual(fuegeWoche(start, rest), riesig))
  pruefe('der Bau meldet es als Warnung', /^woche-start\.json (\d\.\d|10\.0) KB gzip, 2026-12-23; woche-rest\.json \d+\.\d KB gzip\n::warning::2026-12-23 passt nicht ganz in woche-start\.json \(\d+ von 94 Terminen\)/.test(teilungZeile(t)), teilungZeile(t))
  pruefe('selbst wenn gar nichts passt, entsteht eine Datei', teileWoche(riesig, TAGE[2], 500).angeschnitten?.drin === 0)
}

console.log('\nMeldung, Marke, Dateien')
{
  const t = teileWoche(VOLL, TAGE[1])
  pruefe('sonst eine Zeile ohne Warnung', /^woche-start\.json \d\.\d KB gzip, 2026-12-22 bis 2026-12-2\d; woche-rest\.json \d+\.\d KB gzip$/.test(teilungZeile(t)) && /^woche-start\.json 2\.\d KB gzip, die ganze Woche$/.test(teilungZeile(teileWoche(wochenKulisse(2), TAGE[1]))), teilungZeile(t))
  const andere = auspacken(teileWoche(wochenKulisse(23), TAGE[1])).rest
  let fehler = ''
  try { fuegeWoche(auspacken(t).start, andere) } catch (e) { fehler = (e as Error).message }
  pruefe('Teile aus zwei Ständen fügen sich nicht zusammen', fehler.includes('anderen Stand') && andere.marke !== t.rest!.marke && t.rest!.marke === t.start.erst!.marke, fehler)
  const ordner = mkdtempSync(join(tmpdir(), 'wochen-teile-'))
  try {
    const pfad = (n: string) => join(ordner, `${n}.json`)
    /* 23:30 UTC ist in Berlin schon der nächste Tag. */
    const META_DATEI = JSON.stringify({ generatedAt: '2026-12-22T23:30:00Z' })
    writeFileSync(pfad('meta'), META_DATEI)
    pruefe('ohne Kachel-Datei entsteht nichts', ergaenzeWochenTeile(ordner) === undefined && !existsSync(pfad('woche-start')))
    rmSync(pfad('meta'))
    writeFileSync(pfad('woche-kacheln'), JSON.stringify(packeKachel(VOLL)))
    pruefe('ohne meta.json auch nicht', ergaenzeWochenTeile(ordner) === undefined && !existsSync(pfad('woche-start')))
    writeFileSync(pfad('meta'), META_DATEI)
    ergaenzeWochenTeile(ordner)
    const lies = (n: string) => JSON.parse(readFileSync(pfad(n), 'utf8'))
    pruefe('sonst beide, ab dem Berliner Tag der Daten', lies('woche-start').erst.von === '2026-12-23' && lies('woche-rest').marke === lies('woche-start').erst.marke, lies('woche-start').erst)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) zur geteilten Woche verletzt.` : '\nGeteilte Woche: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
