/**
 * Zusicherung (24.12.2026, JoJo Steel Ball Run 4th–6th STAGE): Sagt der Kalender zu einem Termin „Synchro offen“, verspricht weder Kasten noch
 * „Verpasst?“, Meldung, Feed oder Mail eine deutsche Synchro. Gegenfälle: belegte Synchro am Titel und Termine ohne Sprachwort bleiben, wie sie waren.
 * Geprüft wird die echte Oberfläche (Panel-Verdrahtung über `kastenHtmlVon`), der echte News-Bau und die Detektiv-Regel DD-60.
 * Aufruf: npx tsx pipeline/check-sprache-offen.ts
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expandEvents } from '../shared/logic.ts'
import { ankuendigungOffenZeile } from '../shared/ankuendigung.ts'
import type { NewsEintrag, NewsMeldung, Release, Title } from '../shared/types.ts'
import { berlinToUtc } from '../shared/time.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { synchroTrotzOffen } from '../tools/daten-detektiv/regeln-seite-sprache.ts'
import { regelnSeite } from '../tools/daten-detektiv/seiten-liste.ts'
import { kastenHtmlVon } from '../tools/daten-detektiv/seite-kasten.ts'
import type { SeitenBestand } from '../tools/daten-detektiv/seite-hilfen.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { ignoriereCss } from '../tools/mini-dom.ts'
import { baueNews } from './lib/news.ts'
import { terminSprachWort } from './lib/news-omu.ts'
import { felderAenderungen, haltFelderFest } from './lib/news-felder-fest.ts'
import type { DatiertNews } from './lib/news-verlauf.ts'

const HEUTE = '2026-12-24'
festeUhr('2026-12-24T10:00:00Z')
ignoriereCss()
const { VerpasstKarte } = await import('../web/src/components/verpasst/VerpasstKarte.tsx')
const { newsSatz, newsKurz } = await import('../web/src/lib/news-text.ts')
const { newsSatz: mailSatz } = await import('../worker/src/mail-abschnitte.ts')
globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => ({}) })) as unknown as typeof fetch

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.netflix.com/tudum/articles/x-release-date-news'
const SERIE = 'https://www.netflix.com/title/82116553'
const erwartet = { vorstaffel: 'Vorstaffel', vorstaffelId: 900000, beleg: SERIE, belegtAm: '2026-09-25' }
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t${id}`, titleDe: `Name ${id}`, format: 'ONA', episodes: 12, jpYear: 2027, jpStart: '2027-06-25', dubConfidence: 'low', genres: [], keywords: [], streams: [{ platform: 'netflix', url: SERIE }], ankuendigung: { platform: 'netflix', omuAb: '2027-06-25', synchro: 'offen', quellen: [QUELLE], stand: '2026-12-04', erwartet }, ...extra }) as unknown as Title
const termin = (titleId: number, extra: Partial<Release> = {}): Release =>
  ({ slug: `r${titleId}`, titleId, name: `Name ${titleId}`, platform: 'netflix', platformUrl: SERIE, releaseType: 'weekly', schedule: { firstEpisodeDate: '2027-06-25', episodeCount: 12 }, year: 2027, sources: [QUELLE], sprache: 'offen', ...extra }) as Release
const bestand = (titles: Title[], releases: Release[]): SeitenBestand =>
  ({ titles, ohneSynchro: [], cartoons: [], releases, events: releases.flatMap((r) => expandEvents(r)), franchises: {}, news: [], heute: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00') }) as unknown as SeitenBestand

/* Drei Rollen: ohne jeden Beleg, mit belegter Synchro am Titel (Sprecher), ohne Sprachwort am Termin. */
const OFFEN = titel(900001)
const BELEGT = titel(900002, { hasVoices: true, streams: [] } as Partial<Title>)
const OHNE_WORT = titel(900003, { ankuendigung: undefined, hasVoices: true, streams: [] } as Partial<Title>)
const RELEASES = [termin(900001), termin(900002), termin(900003, { sprache: undefined })]
const b = bestand([OFFEN, BELEGT, OHNE_WORT], RELEASES)

console.log('\nKasten:')
const html = kastenHtmlVon(b)
const text = (t: Title): string => html(t).replace(/<[^>]+>/g, ' | ').replace(/( \| )+/g, ' | ')
{
  const antwort = (t: Title, r: Release[]) => berechneAntwort({ title: t, releases: r, today: HEUTE, jetzt: berlinToUtc(HEUTE, '12:00') })!.art
  pruefe('Ohne Beleg: die Antwort ist „ohne“, wie bei „erwartet“', antwort(OFFEN, [termin(900001)]) === 'ohne')
  pruefe('Ohne Beleg, nach dem Start: weiter „ohne“, nie „Alle Folgen auf Deutsch“', antwort(OFFEN, [termin(900001, { schedule: { firstEpisodeDate: '2026-01-02', episodeCount: 12 } })]) === 'ohne')
  pruefe('Mit belegter Synchro am Titel bleibt der Termin die Antwort', antwort(BELEGT, [termin(900002)]) === 'laeuft')
  pruefe('Termin bei einem anderen Anbieter als die offene Ankündigung bleibt', antwort(OFFEN, [termin(900001, { platform: 'primevideo' })]) === 'laeuft')
  const ohneAnk = titel(900004, { ankuendigung: undefined, streams: [] } as Partial<Title>)
  const ohneAnkText = kastenHtmlVon(bestand([ohneAnk], [termin(900004)]))(ohneAnk).replace(/<[^>]+>/g, ' | ')
  pruefe('Ohne Ankündigung behält der Kasten den Start, ohne „mit deutscher Synchro“', ohneAnkText.includes('Die erste Folge erscheint am 25.06.2027') && !ohneAnkText.includes('mit deutscher Synchro'), ohneAnkText)
  const k = text(OFFEN)
  pruefe('Ohne Beleg: keine Synchro versprochen, Anbieter und Start mit „deutsche Fassung noch offen“ (nicht „erwartet“)', !k.includes('mit deutscher Synchro') && k.includes('Netflix ab 25.06.2027 · deutsche Fassung noch offen') && !k.includes('Synchro erwartet'), k)
  pruefe('Ohne Beleg: die Termin-Pille bleibt, mit „Synchro offen“ und Kalenderknopf', k.includes('Synchro offen') && html(OFFEN).includes('In den Kalender übernehmen') && html(OFFEN).includes(SERIE), k)
  const mit = text(BELEGT)
  pruefe('Belegte Synchro, Termin offen: „Die erste Folge erscheint am …“ ohne „mit deutscher Synchro“, „Synchro offen“ genau einmal, an der Pille', mit.includes('Die erste Folge erscheint am 25.06.2027 |') && mit.split('Synchro offen').length === 2 && !mit.includes('mit deutscher Synchro'), mit)
  const ohne = text(OHNE_WORT)
  pruefe('Gegenfall ohne Sprachwort: „mit deutscher Synchro“ bleibt, kein „Synchro offen“', ohne.includes('Die erste Folge mit deutscher Synchro erscheint am 25.06.2027') && !ohne.includes('Synchro offen'), ohne)
}

console.log('\nZeile der Ankündigung:')
{
  const T = (k: string) => k
  const a = OFFEN.ankuendigung!
  pruefe('„erwartet“ und Kalendertermin „offen“ beim selben Anbieter: offen', ankuendigungOffenZeile(a, T, [termin(1)]) === 'antwort.ankuendigungOffen')
  pruefe('Termin „offen“ eines anderen Anbieters ändert nichts', ankuendigungOffenZeile(a, T, [termin(1, { platform: 'primevideo' })]) === 'antwort.ankuendigungErwartet')
  pruefe('Ohne Termine: „erwartet“', ankuendigungOffenZeile(a, T) === 'antwort.ankuendigungErwartet')
  pruefe('Termin „erwartet“ beim selben Anbieter: erwartet', ankuendigungOffenZeile(a, T, [termin(1, { sprache: 'erwartet' })]) === 'antwort.ankuendigungErwartet')
}

console.log('\nVerpasst?:')
{
  const data = { titleById: new Map([[900001, OFFEN]]) } as never
  const karte = (sprachen: (Release['sprache'] | undefined)[]): string => {
    const tage = sprachen.map((sprache, i) => ({ ...expandEvents(termin(900001, { sprache }))[0]!, date: `2026-12-0${i + 1}` }))
    return renderToStaticMarkup(h(VerpasstKarte, { e: { titelId: 900001, bereich: 'einmal', film: false, tage, wo: ['Netflix'], allesGesehen: 1, angefangen: false }, data, jahr: '2026', oeffne: () => undefined, gesehen: () => undefined }))
  }
  pruefe('Alle verpassten Termine offen: die Karte sagt „Synchro offen“', karte(['offen', 'offen']).includes('Synchro offen'))
  pruefe('Erwartet: „Synchro erwartet“', karte(['erwartet']).includes('Synchro erwartet'))
  pruefe('Ein belegter Termin darunter: kein Zusatz', !karte(['offen', undefined]).includes('Synchro offen') && !karte([undefined, 'offen']).includes('Synchro offen') && !karte([undefined]).includes('Synchro'))
  pruefe('Gemischt: das Wort des jüngsten Termins', karte(['offen', 'erwartet']).includes('Synchro erwartet') && karte(['erwartet', 'offen']).includes('Synchro offen'))
  pruefe('Ohne Termin (schon im Katalog): kein Zusatz', !karte([]).includes('Synchro'))
}

console.log('\nMeldung:')
{
  pruefe('Sprachwort: offen, erwartet; nichts ohne Sprachwort und bei belegter Synchro', JSON.stringify([terminSprachWort(termin(1), OFFEN), terminSprachWort(termin(1, { sprache: 'erwartet' }), OFFEN), terminSprachWort(termin(1, { sprache: undefined }), OFFEN), terminSprachWort(termin(1), BELEGT)]) === JSON.stringify([{ omu: 'synchro-offen-reihe' }, { omu: 'synchro-erwartet' }, {}, {}]))
  const meldungen = baueNews([OFFEN, BELEGT, OHNE_WORT], RELEASES, [], [], { zuerst: {} }).flatMap((e) => e.meldungen.filter((m) => m.art === 'angekuendigt' && m.release))
  const je = (slug: string): NewsMeldung => meldungen.find((m) => m.release === slug)!
  const offen = je('r900001')
  const satz = 'Start am 25.06.2027 bei Netflix, deutsche Fassung noch nicht angekündigt'
  pruefe('Bau: die Meldung zum offenen Termin sagt es auf Seite, kurz und in der Mail', offen.omu === 'synchro-offen-reihe' && newsSatz(offen) === satz && mailSatz(offen) === satz && newsKurz(offen).endsWith('deutsche Fassung offen'), [offen, newsSatz(offen), mailSatz(offen)])
  pruefe('Bau: bei belegter Synchro und ohne Sprachwort bleibt „Start am …“', !je('r900002').omu && !je('r900003').omu && newsSatz(je('r900002')) === 'Start am 25.06.2027 bei Netflix', meldungen)
}
{
  const roh = (extra: Partial<DatiertNews>): DatiertNews => ({ art: 'angekuendigt', am: '2026-12-07', datum: '2027-06-25', titel: OFFEN, schluessel: 'angekuendigt:r900001:2027-06-25', fallback: '2026-12-07', ...extra }) as DatiertNews
  const historie = { zuerst: {}, felder: { 'angekuendigt:r900001:2027-06-25': {}, 'omu:1': { omu: 'synchro-angekuendigt' as const } } }
  const [t1, o1] = haltFelderFest(historie, [roh({ release: 'r900001', omu: 'synchro-offen-reihe' }), roh({ schluessel: 'omu:1', omu: 'synchro-erwartet' })], [])
  pruefe('Festgehaltene Felder: das Sprachwort einer Termin-Meldung folgt dem Termin', t1!.omu === 'synchro-offen-reihe', t1)
  pruefe('… eine Ankündigung ohne Termin behält ihr erstes Wort', o1!.omu === 'synchro-angekuendigt', o1)
  const [t2] = haltFelderFest({ zuerst: {}, felder: { 'angekuendigt:r900001:2027-06-25': { omu: 'synchro-offen-reihe' as const } } }, [roh({ release: 'r900001' })], [])
  pruefe('… fällt das Sprachwort am Termin weg, fällt es auch an der Meldung weg', t2!.omu === undefined, t2)
  const fest = (omu: NewsMeldung['omu'], heute: NewsMeldung['omu']): NewsMeldung['omu'] =>
    haltFelderFest({ zuerst: {}, felder: { 'angekuendigt:r900001:2027-06-25': omu ? { omu } : {} } }, [roh({ release: 'r900001', omu: heute })], [])[0]!.omu
  pruefe('„erwartet“ folgt dem Termin, kommend und wegfallend', fest(undefined, 'synchro-erwartet') === 'synchro-erwartet' && fest('synchro-erwartet', undefined) === undefined)
  pruefe('Ein anderes Wort als die beiden Termin-Wörter bleibt festgehalten', fest('synchro-angekuendigt', undefined) === 'synchro-angekuendigt' && fest(undefined, 'synchro-angekuendigt') === undefined)
  const [t3] = haltFelderFest({ zuerst: {}, felder: { 'angekuendigt:r900001:2027-06-25': { jahre: 5 } } }, [roh({ release: 'r900001', omu: 'synchro-offen-reihe' })], [])
  pruefe('… die übrigen festgehaltenen Felder bleiben dabei', t3!.jahre === 5 && t3!.omu === 'synchro-offen-reihe', t3)
  const eintrag = (m: Partial<NewsMeldung>): NewsEintrag[] => [{ am: '2026-12-07', titelId: 1, titel: 'x', meldungen: [{ art: 'angekuendigt', platform: 'netflix', datum: '2027-06-25', ...m }] } as NewsEintrag]
  pruefe('Bestandswächter: neues Sprachwort an einer Termin-Meldung ist kein Verstoß', felderAenderungen(eintrag({ release: 'r' }), eintrag({ release: 'r', omu: 'synchro-offen-reihe' })).length === 0)
  pruefe('Bestandswächter: wegfallendes Sprachwort einer Termin-Meldung ist auch keiner', felderAenderungen(eintrag({ release: 'r', omu: 'synchro-erwartet' }), eintrag({ release: 'r' })).length === 0)
  pruefe('… an einer Meldung ohne Termin weiter einer', felderAenderungen(eintrag({}), eintrag({ omu: 'synchro-offen-reihe' })).length === 1)
}

console.log('\nDetektiv DD-60:')
{
  const r = synchroTrotzOffen(b)
  pruefe('Echte Oberfläche: zwei Titel mit Sprachwort geprüft, kein Fund', r.id === 'DD-60' && r.geprueft === 2 && r.treffer.length === 0, r)
  pruefe('Die Regel nennt Fehler und Folge', r.name === 'Kasten verspricht Synchro, Termin sagt offen' && r.folge === 'Besucher erwartet eine deutsche Synchro, die niemand belegt hat', r)
  pruefe('Regel steht in der Liste des Seiten-Detektivs', regelnSeite(b).some((x) => x.id === 'DD-60'))
  const alt = (satz: string) => () => `<section><p class="text-t2 font-bold"><span>${satz}</span></p><p>Vorstaffel bei Netflix auf Deutsch</p></section>`
  const funde = (satz: string): string[] => synchroTrotzOffen(b, alt(satz)).treffer.map((x) => x.schluessel)
  pruefe('„mit deutscher Synchro erscheint“ ist ein Fund, auch bei belegter Synchro am Titel', funde('Die erste Folge mit deutscher Synchro erscheint am 25.06.2027').join() === '900001|r900001,900002|r900002')
  pruefe('„Alle 12 Folgen auf Deutsch“ nur ohne Beleg am Titel', funde('Alle 12 Folgen auf Deutsch').join() === '900001|r900001')
  pruefe('Neben- und Quellzeilen zählen nicht, „Noch keine deutsche Fassung“ auch nicht', funde('Noch keine deutsche Fassung').length === 0)
  const fund = synchroTrotzOffen(b, alt('Alle 12 Folgen auf Deutsch')).treffer[0]!
  pruefe('Fund nennt Titel, Sprachwort, Satz und Ort', fund.text === 'Name 900001 (2027, 12 Fg.): Der Termin sagt „Synchro offen“, der Kasten „Alle 12 Folgen auf Deutsch“' && fund.ort === '/t/t900001/', fund)
  const kauf = titel(900005, { streams: [], watchLinks: [{ name: 'Shop', url: 'https://x.test', kind: 'buy', dubRanges: [{ from: 1, to: 12, dub: true }] }] } as Partial<Title>)
  const mitKauf = bestand([kauf], [termin(900005)])
  pruefe('Ein Kaufweg mit deutscher Spanne belegt den Titel', synchroTrotzOffen(mitKauf, alt('Alle 12 Folgen auf Deutsch')).treffer.length === 0)
}

console.log(verletzt === 0 ? '\nSynchro offen: alle Zusicherungen halten.' : `\nSynchro offen: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
