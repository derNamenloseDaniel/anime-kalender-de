/**
 * Zusicherungen zur Saison-Ansicht (28.12.2026) mit erfundenen Titeln und gestellten Tagen, vom Bau (`baueSaisonDateien`) bis zur Zeile:
 * 1. Eine angekündigte Synchro ohne Tag heißt „Deutsch angekündigt“ und nennt ihren Anbieter, auch hinter dem Schalter; ein Verlag ist kein Anbieter.
 * 2. Sie bleibt am 31.12., 01.01. und 04.01. in einem Reiter; eine offene Serie steht bis zum Ende ihrer Saison in „Aktuelle“, auch wenn nur ihr Monat bekannt ist.
 * 3. Ein erschienener Titel ohne Saison steht in der Saison seines Starts, nicht im Ausblick; ein westlicher bleibt im Ausblick, auch über Neujahr.
 * 4. Fortsetzungen tragen den deutschen Namen der Reihe, und die Staffel wird auf der Karte nicht gekürzt.
 * 5. Ein Start mit offener Sprache (JoJo: Steel Ball Run 4–6) steht als „Start …“ auf der Karte.
 * Den echten Bestand prüft `check-saison-ankuendigung-bestand.ts`. Aufruf: `npx tsx pipeline/check-saison-ankuendigung.ts`
 */
import { isDeepStrictEqual } from 'node:util'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { synchroAngekuendigtBei } from '../shared/ankuendigung.ts'
import { baueSaisonKopf, pruefeSaisonKopf } from '../shared/saison-kopf-bau.ts'
import { saisonDesTitels } from '../shared/saison-titel.ts'
import { gleicheSaison, saisonVon, versetzt } from '../shared/saison.ts'
import { staffelZusatz } from '../shared/staffel-zusatz.ts'
import type { Release, Title } from '../shared/types.ts'
import { ignoriereCss } from '../tools/mini-dom.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import '../web/src/lib/i18n-spaet.ts'
import { ausblickGruppen } from '../web/src/lib/saison-ausblick.ts'
import { terminText } from '../web/src/lib/saison-termin.ts'
import { stufeVon, zeilenDerSaison, type SaisonZeile } from '../web/src/lib/saison.ts'
import { baueSaisonDateien } from './bau/saison-datei.ts'
import { releasesNachTitel } from './bau/saison-deutsch.ts'
import { fortsetzungsName, stammNamen } from './bau/saison-namen.ts'
ignoriereCss()
const { zeilenName } = await import('../web/src/components/SaisonKarte.tsx')
const { NameMitStaffel } = await import('../web/src/components/NameMitStaffel.tsx')

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (isDeepStrictEqual(ist, soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

const titel = (id: number, mehr: Partial<Title>): Title => ({ id, slug: `t${id}`, format: 'TV', titleRomaji: `Titel ${id}`, streams: [], watchLinks: [], ...mehr }) as unknown as Title
const release = (titleId: number, firstEpisodeDate: string, mehr: Partial<Release> = {}): Release => ({ titleId, slug: `r${titleId}`, platform: 'crunchyroll', schedule: { firstEpisodeDate }, ...mehr }) as unknown as Release
const synchroAnkuendigung = (anbieter: string) => ({ anbieter, quelle: 'https://example.invalid/a', stand: '2026-12-15' })
const simulcast = (synchro: 'angekuendigt' | 'offen') => ({ platform: 'adn' as const, omuAb: '2027-01-05', synchro, quellen: ['https://example.invalid/b'], stand: '2026-12-15' })
const dub = [{ platform: 'netflix', url: 'https://example.invalid/n', dub: true }] as Title['streams']

/* Hinter dem Schalter: offen, angekündigt (Anbieter), angekündigt (Verlag), Simulcast mit und ohne Synchro, nur Jahr, Frühling, Herbst davor; offen mit Monat, offen im Herbst und Sommer. */
const OHNE = [
  titel(900301, { jpStart: '2027-01-05' }),
  titel(900302, { jpStart: '2027-01-09', synchroAnkuendigung: synchroAnkuendigung('Crunchyroll') }),
  titel(900303, { jpStart: '2027-02-01', synchroAnkuendigung: synchroAnkuendigung('KSM') }),
  titel(900304, { jpStart: '2027-01-05', ankuendigung: simulcast('angekuendigt') }),
  titel(900305, { jpStart: '2027-01-05', ankuendigung: simulcast('offen') }),
  titel(900306, { jpStart: '2027', titleRomaji: 'Titel 900408 2nd Season', synchroAnkuendigung: synchroAnkuendigung('crunchyroll') }),
  titel(900307, { jpStart: '2027-04-03', synchroAnkuendigung: synchroAnkuendigung('Crunchyroll') }),
  titel(900308, { jpStart: '2026-06-30', synchroAnkuendigung: synchroAnkuendigung('Crunchyroll') }),
  titel(900309, { jpStart: '2027-01-05', format: 'MOVIE', synchroAnkuendigung: synchroAnkuendigung('Crunchyroll') }),
  titel(900312, { jpStart: '2027-01' }),
  titel(900313, { jpStart: '2026-12-31' }),
  titel(900314, { jpStart: '2026-09-30' }),
]
/* Kern: ohne Saison mit Japan-Tag, nur mit deutschem Start (Sommer, Frühling), westlich, noch nicht erschienen, geschätzt, aus dem Vorjahr, westlich aus dem Vorjahr. */
const KERN = [
  titel(900401, { jpYear: 2026, jpStartTag: '2026-07-09', streams: dub }),
  titel(900402, { jpYear: 2026, streams: dub }),
  titel(900403, { jpYear: 2026, streams: dub }),
  titel(900404, { jpYear: 2026, streams: dub, westlich: true }),
  titel(900405, { jpYear: 2026 }),
  titel(900406, { jpYear: 2026 }),
  titel(900407, { jpYear: 2025, streams: dub }),
  titel(900408, { jpYear: 2026, jpSeason: 'FALL', streams: dub, titleDe: 'Der Achte' }),
  titel(900409, { jpYear: 2026, streams: dub }),
  titel(900410, { jpYear: 2026, jpSeason: 'SUMMER', jpStartTag: '2026-07-03', streams: dub }),
  titel(900412, { jpYear: 2025, streams: dub, westlich: true }),
]
/* Hauptbestand außerhalb des Kerns (kein Termin): Winter, westlich ohne Saison. */
const AUSSER = [titel(900411, { jpYear: 2027, jpSeason: 'WINTER', jpStartTag: '2027-01-20', titleRomaji: 'Titel 900408 3rd Season' }), titel(900413, { jpYear: 2026, westlich: true }), titel(900414, { jpYear: 2025, westlich: true })]
const RELEASES = [
  release(900401, '2026-10-29'), release(900402, '2026-09-10'), release(900403, '2026-05-12'), release(900404, '2026-10-09'), release(900405, '2026-12-31'),
  release(900406, '2026-11-01', { schedule: { firstEpisodeDate: '2026-11-01', estimated: true } } as Partial<Release>), release(900407, '2026-11-01'), release(900408, '2026-10-09'), release(900409, '2026-11-03'), release(900410, '2026-07-03'),
]
const nachTitel = releasesNachTitel(RELEASES)
const kernIds = new Set(KERN.map((t) => t.id))
const dateien = (heute: string) => baueSaisonDateien({ titles: [...KERN, ...AUSSER], releases: RELEASES, ohneSynchro: OHNE, kern: kernIds, heute })
const kurz = (z: SaisonZeile[]): string => z.map((x) => `${x.id - 900000}:${x.stufe}`).sort().join(' ')
function reiter(heute: string, gebaut = heute): { jetzt: string; zuletzt: string; ausblick: string } {
  const { saison, ausblick } = dateien(gebaut)
  const s = saisonVon(heute)
  const zeilen = (x: typeof s) => kurz(zeilenDerSaison(KERN, nachTitel, x, saison, heute))
  const gruppen = ausblickGruppen(KERN, nachTitel, saison, ausblick.katalog, heute)
  return { jetzt: zeilen(s), zuletzt: zeilen(versetzt(s, -1)), ausblick: gruppen.map((g) => `${g.schluessel}[${kurz(g.zeilen)}]`).join(' ') }
}

console.log('Reiter über den Jahreswechsel')
const FRUEHLING = '2027-04-01[307:angekuendigt] 2026[404:auf-deutsch 406:ungeklaert 413:offen] 2027[306:angekuendigt]'
pruefe('31.12.: Winter im Ausblick, Erschienene in der Saison ihres Starts', reiter('2026-12-31'), {
  jetzt: '313:offen 405:auf-deutsch 408:auf-deutsch 409:auf-deutsch',
  zuletzt: '401:auf-deutsch 402:auf-deutsch 410:auf-deutsch',
  ausblick: '2027-01-01[301:offen 302:angekuendigt 303:angekuendigt 304:angekuendigt 305:offen 312:offen 411:offen] 2027-04-01[307:angekuendigt] 2026[404:auf-deutsch 406:ungeklaert 413:offen] 2027[306:angekuendigt]',
})
const NEU = { jetzt: '301:offen 302:angekuendigt 303:angekuendigt 304:angekuendigt 305:offen 312:offen 411:offen', zuletzt: '405:auf-deutsch 408:auf-deutsch 409:auf-deutsch', ausblick: FRUEHLING }
pruefe('01.01. mit neuen Dateien: Angekündigte und offene stehen in „Aktuelle“, westliche weiter im Ausblick, die offenen des Herbstes sind weg', reiter('2027-01-01'), NEU)
pruefe('04.01.: unverändert', reiter('2027-01-04'), NEU)
pruefe('01.01. mit den Dateien vom Vortag: genauso', reiter('2027-01-01', '2026-12-31'), NEU)
pruefe('31.03.: der letzte Tag der Saison zählt noch', [reiter('2027-03-31').jetzt, reiter('2027-03-31').ausblick], [NEU.jetzt, FRUEHLING])
const APRIL = { jetzt: '307:angekuendigt', zuletzt: '302:angekuendigt 303:angekuendigt 304:angekuendigt 411:offen', ausblick: '2027[306:angekuendigt]' }
pruefe('01.04.: Der nächste Wechsel geht genauso, das Vorjahr ist vorbei', [reiter('2027-04-01'), reiter('2027-04-01', '2027-03-31')], [APRIL, { ...APRIL, ausblick: '2026[413:offen] 2027[306:angekuendigt]' }])
pruefe('Japan-Tage vor dem Fenster nur, wo AniList keine Saison nennt', dateien('2027-01-01').saison.jp, { 900401: '2026-07-09', 900411: '2027-01-20' })

{
  const katalog = [
    { id: 900321, jpStart: '2026-01-05', jpSeason: 'WINTER', jpYear: 2026 },
    { id: 900322, jpStart: '2026-11-05', deutsch: true, deVon: '2026-12-01' },
    { id: 900408, jpStart: '2026-10-05', angekuendigt: true },
  ]
  const am = (s: ReturnType<typeof saisonVon>) => zeilenDerSaison([KERN[7]!], nachTitel, s, { jp: {}, katalog }, '2027-01-02').map((z) => z.id - 900000)
  pruefe('ein Winter eines anderen Jahres zählt nicht', am({ jahr: 2027, saison: 'WINTER' }), [])
  pruefe('„Letzte“: belegtes Deutsch bleibt, ein Titel des Kerns steht nur einmal da', am({ jahr: 2026, saison: 'FALL' }), [408, 322])
  const westlich = [[900331, '2026-11-03'], [900332, '2026-09-29'], [900333, '2026-10-09']] as const
  const gruppe = ausblickGruppen(westlich.map(([id]) => titel(id, { jpYear: 2026, westlich: true, streams: dub })), releasesNachTitel(westlich.map(([id, tag]) => release(id, tag))), undefined, undefined, '2027-01-02')
  pruefe('westliche Serien nach ihrem deutschen Start', gruppe.map((g) => [g.schluessel, g.zeilen.map((z) => z.id - 900000)]), [['2026', [332, 333, 331]]])
  const fruehling = [titel(900334, { jpYear: 2027, jpSeason: 'SPRING', streams: dub }), titel(900335, { jpYear: 2027, jpSeason: 'SPRING', streams: dub }), titel(900336, { jpYear: 2027 })]
  const gemischt = ausblickGruppen(fruehling, releasesNachTitel([release(900334, '2027-05-01'), release(900335, '2027-06-01')]), { jp: { 900334: '2027-04-10', 900335: '2027-04-03' }, katalog: [{ id: 900337, jpStart: '2027' }] }, undefined, '2027-01-02')
  pruefe('sonst geht der Japan-Start vor, ohne jeden Termin zuletzt', gemischt.map((g) => g.zeilen.map((z) => z.id - 900000)), [[335, 334], [337, 336]])
}

console.log('Eintrag und Zeile')
const eintrag = (id: number) => {
  const { saison, ausblick } = dateien('2026-12-28')
  const e = [...saison.katalog, ...ausblick.katalog].find((k) => k.id === id)
  return [e?.angekuendigt, e?.anbieter]
}
pruefe('Anbieter mit Namen einer Plattform', eintrag(900302), [true, ['crunchyroll']])
pruefe('ein Verlag ist kein Anbieter', eintrag(900303), [true, undefined])
pruefe('Simulcast mit Synchro: seine Plattform', eintrag(900304), [true, ['adn']])
pruefe('Simulcast ohne Synchro: nicht angekündigt', eintrag(900305), [undefined, undefined])
pruefe('Kleinschreibung zählt gleich', eintrag(900306), [true, ['crunchyroll']])
pruefe('Simulcast mit Synchro geht vor der Ankündigung ohne Tag', synchroAngekuendigtBei({ ankuendigung: simulcast('angekuendigt'), synchroAnkuendigung: synchroAnkuendigung('Netflix') }), 'adn')
pruefe('Titel mit eigener Zeile: angekündigt ohne Tag', stufeVon(titel(900310, { synchroAnkuendigung: synchroAnkuendigung('KSM') }), undefined, '2026-12-28'), 'angekuendigt')
pruefe('westliche Titel haben keine Ankündigung', stufeVon(titel(900311, { westlich: true, synchroAnkuendigung: synchroAnkuendigung('KSM') }), undefined, '2026-12-28'), 'offen')

const nameVon = (id: number) => {
  const { saison, ausblick } = dateien('2026-12-28')
  return [...saison.katalog, ...ausblick.katalog].find((k) => k.id === id)?.titleDe
}
pruefe('beide Arten von Einträgen tragen den Namen der Reihe', [nameVon(900306), nameVon(900411)], ['Der Achte: Staffel 2', 'Der Achte: Staffel 3'])

console.log('Die Saison eines Titels')
const wann = (t: Partial<Title>, r: Release[], jp?: string, heute = '2026-12-28') => saisonDesTitels(titel(900500, t), r, jp, heute)
pruefe('AniList gilt vor dem Japan-Tag', wann({ jpYear: 2026, jpSeason: 'FALL' }, [], '2026-09-29'), { jahr: 2026, saison: 'FALL' })
pruefe('sonst der Japan-Tag vor dem deutschen Start', wann({ jpYear: 2026, streams: dub }, [release(900500, '2026-10-29')], '2026-07-09'), { jahr: 2026, saison: 'SUMMER' })
pruefe('der deutsche Start heute zählt', wann({ jpYear: 2026 }, [release(900500, '2026-12-28')]), { jahr: 2026, saison: 'FALL' })
pruefe('morgen noch nicht', wann({ jpYear: 2026 }, [release(900500, '2026-12-29')]), undefined)
pruefe('ein geschätzter nie', wann({ jpYear: 2026 }, [release(900500, '2026-11-01', { schedule: { firstEpisodeDate: '2026-11-01', estimated: true } } as Partial<Release>)]), undefined)
pruefe('ein deutscher Start in einem anderen Jahr macht keine Serie der Saison', wann({ jpYear: 2025 }, [release(900500, '2026-11-01')]), undefined)
pruefe('westlich ohne Saison: keine', wann({ jpYear: 2026, westlich: true }, [release(900500, '2026-11-01')], '2026-11-01'), undefined)
pruefe('gleiche Saison: Jahr und Name, nie bei unbekannter', [gleicheSaison({ jahr: 2026, saison: 'FALL' }, { jahr: 2026, saison: 'FALL' }), gleicheSaison({ jahr: 2025, saison: 'FALL' }, { jahr: 2026, saison: 'FALL' }), gleicheSaison({ jahr: 2026, saison: 'SUMMER' }, { jahr: 2026, saison: 'FALL' }), gleicheSaison(undefined, { jahr: 2026, saison: 'FALL' })], [true, false, false, false])
const kopf = (stand: string, jp?: Record<string, string>) => baueSaisonKopf(KERN, RELEASES, stand, jp).titles.map((t) => t.id - 900000)
pruefe('die Kopfdatei trägt dieselben Titel wie der Reiter', kopf('2026-12-31'), [401, 405, 408, 409])
pruefe('mit dem Japan-Tag aus saison.json gehört der erste zum Sommer', kopf('2026-12-31', dateien('2026-12-31').saison.jp), [405, 408, 409])

{
  const jp = dateien('2026-12-31').saison.jp
  const datei = baueSaisonKopf(KERN, RELEASES, '2026-12-31', jp)
  pruefe('die Prüfung der Kopfdatei rechnet mit demselben Japan-Tag', [pruefeSaisonKopf(datei, KERN, RELEASES, '2026-12-31', jp), pruefeSaisonKopf(datei, KERN, RELEASES, '2026-12-31').length > 0], [[], true])
}
{
  const { saison, ausblick } = dateien('2026-12-31')
  const zeile = ausblickGruppen(KERN, nachTitel, saison, ausblick.katalog, '2026-12-31').flatMap((g) => g.zeilen).filter((z) => z.titel).map((z) => [z.id - 900000, z.titel!.id - 900000, z.deutsch, z.de, z.geschaetzt, z.erschienen, z.genau])
  pruefe('Zeilen des Ausblicks aus dem Kern', zeile, [[404, 404, true, '2026-10-09', false, false, 'jahr'], [406, 406, false, '2026-11-01', true, false, 'jahr']])
  const mitDeutsch = ausblickGruppen([], nachTitel, { jp: {}, katalog: [{ id: 900320, jpStart: '2027-01-20', deutsch: true, deVon: '2026-12-30', anbieter: ['netflix'] }] }, undefined, '2026-12-31')[0]!.zeilen[0]!
  pruefe('ein Eintrag mit belegtem Deutsch heißt auch im Ausblick so', [mitDeutsch.stufe, mitDeutsch.deutsch, mitDeutsch.erschienen, mitDeutsch.de], ['auf-deutsch', true, false, '2026-12-30'])
}

console.log('Namen')
const NAMEN = stammNamen([
  titel(900601, { titleRomaji: 'Sousou no Kaze', titleEn: 'Wind: Beyond', titleDe: 'Wind: Nach der Reise', franchiseId: 900601 }),
  titel(900602, { titleRomaji: 'Sousou no Kaze 2nd Season', titleDe: 'Wind: Nach der Reise - Staffel 2', franchiseId: 900601 }),
  titel(900603, { titleRomaji: 'Doppelt', titleDe: 'Eins' }),
  titel(900604, { titleRomaji: 'Doppelt', titleDe: 'Zwei' }),
  titel(900605, { titleRomaji: 'Erste', titleDe: 'Die Erste – Staffel 1' }),
  titel(900606, { titleRomaji: 'Ohne Deutsch' }),
  titel(900607, { titleRomaji: 'Thron', titleDe: 'Thron der Siegel (Staffel 2)' }),
])
const folge = (titleRomaji: string, mehr: Partial<Title> = {}) => fortsetzungsName(titel(900699, { titleRomaji, ...mehr }), NAMEN)
pruefe('„3rd Season“ hinter dem Originalnamen', folge('Sousou no Kaze 3rd Season'), 'Wind: Nach der Reise - Staffel 3')
pruefe('Staffel und Teil', folge('SOUSOU NO KAZE 3rd Season Part 2'), 'Wind: Nach der Reise - Staffel 3 - Teil 2')
pruefe('über den englischen Namen', folge('Unbekannt', { titleEn: 'Wind: Beyond Season 3 Cour 2' }), 'Wind: Nach der Reise - Staffel 3 - Teil 2')
pruefe('letzte Staffel', folge('Sousou no Kaze Final Season'), 'Wind: Nach der Reise - Finale Staffel')
pruefe('Untertitel nur in derselben Reihe', [folge('Sousou no Kaze: Rache', { franchiseId: 900601 }), folge('Sousou no Kaze: Rache')], ['Wind: Nach der Reise: Rache', undefined])
pruefe('Nummer nur in derselben Reihe', [folge('Sousou no Kaze 2', { franchiseId: 900601 }), folge('Sousou no Kaze 2')], ['Wind: Nach der Reise 2', undefined])
pruefe('ein englischer Name bleibt, wo die Staffel nicht genannt ist', [folge('Sousou no Kaze: Rache', { franchiseId: 900601, titleEn: 'Wind: Revenge' }), folge('Sousou no Kaze 3', { franchiseId: 900601, titleEn: 'Wind III: Revenge' })], [undefined, undefined])
pruefe('zwei deutsche Namen: keiner', folge('Doppelt 2nd Season'), undefined)
pruefe('„Staffel 1“ im Namen der Reihe entfällt', folge('Erste: 2nd Season'), 'Die Erste: Staffel 2')
pruefe('ohne deutschen Namen der Reihe oder ohne genauen Anfang bleibt der eigene', [folge('Ohne Deutsch 2nd Season'), folge('Sousou no Kaze Gaiden 2nd Season')], [undefined, undefined])
pruefe('ein deutscher Name mit Staffel ist kein Reihenname', folge('Thron 3rd Season'), undefined)
pruefe('ein deutscher Name bleibt', folge('Sousou no Kaze 3rd Season', { titleDe: 'Eigener Name' }), 'Eigener Name')

console.log('Karte')
const LANG = 'As a Reincarnated Aristocrat, I’ll Use My Appraisal Skill to Rise in the World: Staffel 3 - Teil 2'
pruefe('Staffelangaben am Ende', ['A Staffel 2', LANG, 'A: Finale Staffel', 'A (Staffel 2)', 'A Teil 3', 'A Staffel 4 - Teil 3 & Teil 4', 'Staffelei', 'A 2'].map((n) => staffelZusatz(n).zusatz), ['Staffel 2', 'Staffel 3 - Teil 2', 'Finale Staffel', '(Staffel 2)', 'Teil 3', 'Staffel 4 - Teil 3 & Teil 4', '', ''])
const html = renderToStaticMarkup(createElement(NameMitStaffel, { name: LANG }))
pruefe('die Staffel steht außerhalb des gekürzten Teils, der volle Name im Hinweis', [/line-clamp-2[^>]*>As a [^<]*World:<\/span><span[^>]*>Staffel 3 - Teil 2<\/span>/.test(html), html.includes(`data-hinweis="${LANG}"`)], [true, true])
pruefe('ohne Staffel nur ein Stück', (renderToStaticMarkup(createElement(NameMitStaffel, { name: 'Kurz' })).match(/<span/g) ?? []).length, 2)
pruefe('„Season 2“ heißt im Ausblick „Staffel 2“', zeilenName({ id: 1, katalog: { id: 1, titleEn: 'Kurz Season 2' } } as SaisonZeile), 'Kurz Staffel 2')

console.log('Start mit offener Sprache')
const jojo = titel(900701, { jpYear: 2027, jpSeason: 'SUMMER', ankuendigung: { ...simulcast('offen'), omuAb: '2027-06-25' } })
const karte = (t: Title, r: Release[] = [], jp: Record<string, string> = {}) => {
  const z = ausblickGruppen([t], releasesNachTitel(r), { jp, katalog: [] }, undefined, '2026-12-28')[0]!.zeilen[0]!
  return [z.stufe, terminText(z, true, '2026', translate)]
}
pruefe('Netflix nennt den Tag, die Sprache ist offen', karte(jojo, [release(900701, '2027-06-25', { sprache: 'offen' })]), ['offen', 'Start 25.06.2027'])
pruefe('nur der Monat', karte({ ...jojo, ankuendigung: { ...simulcast('offen'), omuAb: '2027-06' } } as Title), ['offen', 'Start Juni 2027'])
pruefe('mit Japan-Tag steht nur der', karte(jojo, [], { 900701: '2027-07-02' }), ['offen', 'Japan 02.07.'])
pruefe('angekündigt: kein zweiter Start', karte({ ...jojo, synchroAnkuendigung: synchroAnkuendigung('Netflix') }), ['angekuendigt', undefined])

if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Die Saison-Ansicht nennt Ankündigungen, Starts und Namen wie die Titelansicht')
