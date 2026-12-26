/**
 * Zusicherung für die tägliche Prüfung „Starttag gemeldet, aber nicht im Kalender“ (`lib/termin-bekannt.ts`) und die Regel „ausdrücklich nur Untertitel“
 * (`lib/nur-untertitel-gemeldet.ts`). Meldungen im Wortlaut von Anime2You; GROTESQQQUE (178972) fehlte vom 10. bis 25.12.2026.
 */
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import type { KalenderTermin } from './lib/meldungen-ohne-release.ts'
import { nurUntertitelGilt, nurUntertitelMeldungen } from './lib/nur-untertitel-gemeldet.ts'
import { anbieterDerMeldung, type Vorschlag } from './lib/meldungen.ts'
import { gemeldeteStarts, terminLage, terminLageZeilen } from './lib/termin-bekannt.ts'
import { offenBeiAnbieter, spracheOffenGenug } from './lib/termin-sprache-offen.ts'

const HEUTE = '2026-12-12'
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const einzel = (titel: string, iso: string, mehr: object = {}): Vorschlag =>
  ({
    articleTitle: `Netflix lizenziert »${titel}«`,
    articleUrl: `https://www.anime2you.de/news/${titel.length}${iso}/`,
    publishedAt: '2026-12-10',
    category: 'streaming',
    platforms: ['netflix'],
    dates: [{ iso, context: `»${titel}« startet` }],
    dub: 'unklar',
    alreadyCurated: false,
    ...mehr,
  }) as unknown as Vorschlag
const liste = (sammel: object[]): Vorschlag => einzel('', '2026-12-10', { articleTitle: 'Netflix: Alle Anime-Neuzugänge', dates: [], sammel })
const lesung = (titel: string, datum: string | null, sprache: string, mehr: object = {}): GespeicherterVorschlag =>
  ({ titel, datum, sprache, art: datum ? 'start' : 'ankuendigung', plattform: 'netflix', quelle: `https://www.anime2you.de/l/${titel}`, veroeffentlicht: '2026-12-01', ...mehr }) as unknown as GespeicherterVorschlag
const lage = (meldungen: Vorschlag[], lesungen: GespeicherterVorschlag[] = [], kalender: KalenderTermin[] = []) => {
  const l = terminLage(meldungen, lesungen, kalender, HEUTE)
  return { ...l, namen: l.fehlt.map((t) => t.titel).join(), ut: l.nurUntertitel.map((t) => t.titel).join() }
}

const grotesqqque = einzel('GROTESQQQUE', '2026-12-24')
const imKalender: KalenderTermin = { namen: ['Grotesqqque'], platform: 'netflix', kanal: undefined, tag: '2026-12-24', sources: [] }
console.log('Gemeldet, aber nicht im Kalender:')
const fehlt = lage([grotesqqque])
pruefe('GROTESQQQUE fehlt am 12.12.', fehlt.namen === 'GROTESQQQUE', fehlt)
pruefe('Warnzeile für den Posteingang nennt Titel, Anbieter, Tag und Artikel', terminLageZeilen(fehlt, HEUTE)[1]?.startsWith('⚠ WARNUNG [vorher rot] Starttag gemeldet, aber nicht im Kalender: 1: GROTESQQQUE (netflix, 2026-12-24, Sprache unklar, https://') === true, terminLageZeilen(fehlt, HEUTE))
const da = lage([grotesqqque], [], [imKalender])
pruefe('mit dem Termin fehlt nichts, die Zählzeile bleibt', da.namen === '' && da.imKalender.length === 1 && terminLageZeilen(da, HEUTE).length === 1, da)
pruefe('derselbe Termin aus Artikel, Liste und Lesung zählt einmal', lage([grotesqqque, liste([{ titel: 'Grotesqqque', datum: '2026-12-24', deutsch: false, spracheOffen: true, stream: ['Netflix'] }])], [lesung('GROTESQQQUE', '2026-12-24', 'unklar')]).fehlt.length === 1)
pruefe('Fenster: heute und in 30 Tagen ja, gestern und in 31 Tagen nein', lage([einzel('A1', '2026-12-12'), einzel('B1', '2027-01-11'), einzel('C1', '2026-12-11'), einzel('D1', '2027-01-12')]).namen === 'A1,B1')
pruefe('nur Claudes Lesung nennt den Tag', lage([], [lesung('Neu', '2026-12-24', 'deutsch')]).namen === 'Neu')

console.log('Kein Fehler, aber gezählt:')
const kein = lage([
  einzel('Simulcast', '2026-12-24', { platforms: ['crunchyroll'] }), einzel('Geht', '2026-12-24', { articleTitle: 'Netflix entfernt »Geht« aus seinem Programm' }),
  liste([{ titel: 'Nur UT', datum: '2026-12-20', deutsch: false, nurUntertitel: true, stream: ['Netflix'] }]), einzel('', '2027-01-06', { articleTitle: 'Netflix kündigt vier Anime-Neuzugänge an' }),
])
pruefe('nur Untertitel und stummer Simulcast', kein.namen === '' && kein.ut === 'Simulcast,Nur UT', kein)
pruefe('Überschrift ohne Titel steht in der Zählzeile', kein.ohneTitelname.length === 1 && terminLageZeilen(kein, HEUTE)[0]!.includes('Netflix kündigt vier Anime-Neuzugänge an'), kein.ohneTitelname)

console.log('Ausdrücklich nur Untertitel schlägt eine Meldung ohne Sprachangabe:')
const hirayasumi = einzel('Hirayasumi', '2027-01-09')
pruefe('Hirayasumi: „im Originalton mit Untertiteln“ (Lesung)', lage([hirayasumi], [lesung('Hirayasumi', null, 'omu')]).ut === 'Hirayasumi')
pruefe('… ebenso aus dem Feed und aus einer Sammelzeile ohne Tag', lage([hirayasumi, einzel('Hirayasumi', '', { dates: [], dub: 'nein', category: 'allgemein' })]).ut === 'Hirayasumi' && lage([hirayasumi, liste([{ titel: 'Hirayasumi', deutsch: false, nurUntertitel: true, stream: ['Netflix'] }])]).ut === 'Hirayasumi')
pruefe('nicht für einen anderen Anbieter oder eine andere Staffel', lage([hirayasumi], [lesung('Hirayasumi', null, 'omu', { plattform: 'crunchyroll' }), lesung('Hirayasumi – Staffel 2', null, 'omu')]).namen === 'Hirayasumi')
pruefe('nicht aus einer Überschrift mit zwei Titeln', lage([hirayasumi, einzel('X', '', { articleTitle: '»Hirayasumi« und »X« im Simulcast', dates: [], dub: 'nein' })]).namen === 'Hirayasumi')
const offen = einzel('Hirayasumi', '2027-01-09', { dub: 'offen' })
pruefe('ausdrücklich offen: das Neuere gilt', lage([offen], [lesung('Hirayasumi', null, 'omu')]).namen === 'Hirayasumi' && lage([offen], [lesung('Hirayasumi', null, 'omu', { veroeffentlicht: '2026-12-11' })]).ut === 'Hirayasumi')
pruefe('eine Synchro-Zusage bleibt', lage([einzel('Hirayasumi', '2027-01-09', { dub: 'ja' })], [lesung('Hirayasumi', null, 'omu')]).namen === 'Hirayasumi')

console.log('Bausteine einzeln:')
const cr = (dub: string) => einzel('X', '2026-12-24', { platforms: ['crunchyroll'], dub })
pruefe('`offenBeiAnbieter`: offen überall, ohne Angabe nur außerhalb der Simulcast-Anbieter', offenBeiAnbieter('offen', 'adn') && offenBeiAnbieter('unklar', 'netflix') && ['crunchyroll', 'adn', 'aniverse'].every((a) => !offenBeiAnbieter('unklar', a)) && !offenBeiAnbieter('nein', 'netflix') && !offenBeiAnbieter('ja', 'netflix'))
pruefe('`spracheOffenGenug`: nur Streaming mit bekanntem Anbieter', spracheOffenGenug(grotesqqque) && spracheOffenGenug(cr('offen')) && !spracheOffenGenug(cr('unklar')) && !spracheOffenGenug(einzel('X', '2026-12-24', { category: 'disc', platforms: ['disc'] })) && !spracheOffenGenug(einzel('X', '2026-12-24', { platforms: [] })))
pruefe('`anbieterDerMeldung`: Disc und Kino sind kein Streaming-Anbieter, der Gesamt-Feed nennt keinen', anbieterDerMeldung(einzel('X', '', { platforms: ['disc', 'netflix'] })) === 'netflix' && anbieterDerMeldung(einzel('X', '', { category: 'allgemein' })) === undefined && anbieterDerMeldung(einzel('X', '', { category: 'kino' })) === 'kino')
const stand = nurUntertitelMeldungen([], [lesung('Hirayasumi', null, 'omu')])
const frage = { text: '»Hirayasumi«', anbieter: 'netflix', am: '2026-12-07' }
pruefe('`nurUntertitelGilt`: gegen „unklar“ ja, gegen eine Zusage nie', nurUntertitelGilt(stand, { ...frage, sprache: 'unklar' }) && !nurUntertitelGilt(stand, { ...frage, sprache: 'ja' }))
pruefe('`gemeldeteStarts`: nur Starts mit Tag und Anbieter, eine Disc-Meldung nicht', gemeldeteStarts([grotesqqque, einzel('Y', '2026-12-24', { category: 'disc', platforms: ['disc'] })], [lesung('Z', null, 'omu'), lesung('W', '2026-12-24', 'omu')]).termine.map((t) => `${t.titel} ${t.sprache}`).join() === 'GROTESQQQUE unklar,W nein')

console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
