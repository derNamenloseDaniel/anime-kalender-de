/**
 * Unser Stand schlägt einen Hinweis ohne Sprachangabe (19.12.2026, Black Clover Staffel 2): An Staffel 2 stand ein Netflix-Link ohne Sprache („Sprache offen“),
 * obwohl unser eigener, datierter Stand an derselben Netflix-Seite (Staffel 1: Folgen 1-155 Deutsch, 156-170 nicht, `hand@2026-08-31`) am Ende „kein Deutsch“ sagt
 * und nichts Neueres vorlag. Der Hinweis fällt weg und steht im Baulog; ein Weg mit eigener Sprachangabe bleibt.
 *
 * Aufruf: `npx tsx pipeline/check-stand-vor-hinweis.ts`
 */
import { readFileSync } from 'node:fs'
import { endetOhneDeutsch, entferneUeberholteHinweise, findeUeberholteHinweise } from './bau/13-0-stand-vor-hinweis.ts'
import type { StreamLink, Title, WatchLink } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const SEITE = 'https://www.netflix.com/title/80238012'
const nein: StreamLink['dubRanges'] = [{ from: 1, to: 155, dub: true }, { from: 156, to: 170, dub: false }]
const ja: StreamLink['dubRanges'] = [{ from: 1, to: 155, dub: true }, { from: 156, to: 170, dub: true }]
const stream = (zusatz: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: SEITE, zugang: 'abo', ...zusatz }) as StreamLink
const link = (zusatz: Partial<WatchLink> = {}): WatchLink => ({ name: 'Netflix', url: SEITE, kind: 'stream', zugang: 'abo', ...zusatz }) as WatchLink
const titel = (id: number, jpYear: number, episodes: number | undefined, extra: Partial<Title>): Title =>
  ({ id, franchiseId: 1, jpYear, episodes, format: 'TV', titleEn: 'Fixture Clover', streams: [], watchLinks: [], ...extra }) as unknown as Title
const s1 = (streams: StreamLink[]) => titel(1, 2017, 170, { streams })
const s2 = (extra: Partial<Title>) => titel(2, 2026, undefined, extra)

console.log('\nendetOhneDeutsch (reine Funktion):')
pruefe('letzter Bereich ohne Deutsch: ja', endetOhneDeutsch({ dubRanges: nein }))
pruefe('letzter Bereich mit Deutsch: nein', !endetOhneDeutsch({ dubRanges: ja }))
pruefe('Bereiche unsortiert: zählt der mit der höchsten Folge', endetOhneDeutsch({ dubRanges: [nein![1]!, nein![0]!] }))
pruefe('ohne Bereiche, dub false: ja', endetOhneDeutsch({ dub: false }))
pruefe('ohne Bereiche, dub true: nein', !endetOhneDeutsch({ dub: true }))
pruefe('ohne jede Angabe: nein', !endetOhneDeutsch({}))

console.log('\nfindeUeberholteHinweise (Black Clover nachgebaut):')
const stand = stream({ dub: true, dubRanges: nein, dubBeleg: 'hand@2026-08-31' })
const gef = (titles: Title[]) => findeUeberholteHinweise(titles)
pruefe('Netflix-Link ohne Sprache an Staffel 2, Stand von Staffel 1 endet ohne Deutsch: überholt', gef([s1([stand]), s2({ watchLinks: [link()] })]).map((f) => `${f.titleId}|${f.art}|${f.plattform}`).join() === '2|link|Netflix', gef([s1([stand]), s2({ watchLinks: [link()] })]))
pruefe('derselbe Hinweis als Stream ohne Urteil: überholt', gef([s1([stand]), s2({ streams: [stream({})] })]).length === 1)
pruefe('Seite mit Ländersegment (de-en) ist dieselbe Seite', gef([s1([stand]), s2({ watchLinks: [link({ url: 'https://www.netflix.com/de-en/title/80238012' })] })]).length === 1)
pruefe('Stand nennt der Fund mit Datum und Titel', /hand@2026-08-31 an Titel 1/.test(gef([s1([stand]), s2({ watchLinks: [link()] })])[0]?.stand ?? ''))
pruefe('andere Netflix-Seite: bleibt', gef([s1([stand]), s2({ watchLinks: [link({ url: 'https://www.netflix.com/title/99999999' })] })]).length === 0)
pruefe('Stand endet mit Deutsch: bleibt', gef([s1([stream({ dub: true, dubRanges: ja, dubBeleg: 'hand@2026-08-31' })]), s2({ watchLinks: [link()] })]).length === 0)
pruefe('Stand ohne Beleg (kein eigener, datierter Stand): bleibt', gef([s1([stream({ dub: true, dubRanges: nein })]), s2({ watchLinks: [link()] })]).length === 0)
pruefe('anderer Anbieter-Stand (Disney+) gilt nicht für Netflix: bleibt', gef([s1([stream({ platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-x', dub: true, dubRanges: nein, dubBeleg: 'hand@2026-08-31' })]), s2({ watchLinks: [link()] })]).length === 0)
pruefe('Weg mit eigener Sprachangabe (dubRanges): kein Hinweis, bleibt', gef([s1([stand]), s2({ watchLinks: [link({ dubRanges: [{ from: 1, to: 10, dub: true }] })] })]).length === 0)
pruefe('Stream „laut JustWatch“ (dubQuelle): trägt eine Aussage, bleibt', gef([s1([stand]), s2({ streams: [stream({ dubQuelle: 'justwatch', dubStand: '2026-12-12' })] })]).length === 0)
pruefe('Stream nur als Hinweis „laut JustWatch“ (dubHintOnly): bleibt', gef([s1([stand]), s2({ streams: [stream({ dubHintOnly: true })] })]).length === 0)
pruefe('Stream mit Bereichen ohne dub: bleibt', gef([s1([stand]), s2({ streams: [stream({ dubRanges: [{ from: 1, to: 10, dub: true }] })] })]).length === 0)
pruefe('Stream mit Beleg ohne dub: bleibt', gef([s1([stand]), s2({ streams: [stream({ dubBeleg: 'hand@2026-12-01' })] })]).length === 0)
pruefe('Stream mit Urteil (dub true): bleibt', gef([s1([stand]), s2({ streams: [stream({ dub: true })] })]).length === 0)
pruefe('Kaufweg (kind buy) ist kein Streaming-Hinweis: bleibt', gef([s1([stand]), s2({ watchLinks: [link({ kind: 'buy' })] })]).length === 0)
pruefe('Richtung: der Hinweis an Staffel 1 wird nicht von einem Stand späterer Staffel überholt', gef([titel(1, 2017, 170, { watchLinks: [link()] }), titel(2, 2026, 12, { streams: [stand] })]).length === 0)
pruefe('Titel allein in seiner Reihe: bleibt', gef([titel(2, 2026, undefined, { watchLinks: [link()] })]).length === 0)
pruefe('Titel ohne Reihe: bleibt', gef([s1([stand]), { ...s2({ watchLinks: [link()] }), franchiseId: undefined } as Title]).length === 0)
pruefe('Stand ohne Bereiche, aber dub false: überholt', gef([s1([stream({ dub: false, dubBeleg: 'katalog@2026-12-01' })]), s2({ watchLinks: [link()] })]).length === 1)

console.log('\nentferneUeberholteHinweise (Bau):')
const andere = link({ name: 'Pluto TV', url: 'https://pluto.tv/gsa/shows/black-clover/' })
const T2 = s2({ watchLinks: [link(), andere], streams: [stream({}), stream({ dub: true, dubRanges: [{ from: 1, to: 1, dub: true }] })] })
const zeilen: string[] = []
const alt = console.log
console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
const n = entferneUeberholteHinweise([s1([stand]), T2])
console.log = alt
pruefe('zwei Hinweise entfernt (Link und Stream ohne Urteil), Zahl gemeldet', n === 2, n)
pruefe('der Netflix-Link ist weg, Pluto TV bleibt', T2.watchLinks?.map((w) => w.name).join() === 'Pluto TV', T2)
pruefe('vom Stream bleibt nur der mit Urteil an derselben Adresse', T2.streams?.length === 1 && T2.streams[0]?.dub === true, T2)
pruefe('Baulog nennt Titel, Anbieter und Stand (kein stiller Verwurf)', zeilen.some((z) => /Stand schlägt Hinweis: 2 Weg\(e\)/.test(z) && /2 Netflix: Stand hand@2026-08-31 an Titel 1/.test(z)), zeilen)
const leer: string[] = []
console.log = (...a: unknown[]) => void leer.push(a.join(' '))
const keiner = entferneUeberholteHinweise([s1([stand]), s2({ watchLinks: [andere] })])
console.log = alt
pruefe('ohne Fund: 0, die Zeile steht trotzdem (Zähler sichtbar)', keiner === 0 && leer.some((z) => /Stand schlägt Hinweis: 0 Weg\(e\)/.test(z)), leer)

console.log('\nVerdrahtung (13-schreiben.ts):')
const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
const gesperrt = schreiben.indexOf('streicheGesperrteBelegeImBau(allTitles)')
const hinweis = schreiben.indexOf('entferneUeberholteHinweise(allTitles)')
pruefe('der Schritt läuft im Schreiben, nach den gesperrten Belegen (letzter Stand der Titel) und vor der Auslieferung', gesperrt > 0 && hinweis > gesperrt && hinweis < schreiben.indexOf('baueAuslieferung('), { gesperrt, hinweis })

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
