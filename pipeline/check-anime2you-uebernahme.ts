/**
 * Zusicherungen zur Übernahme belastbarer Claude-Vorschläge als automatischer Termin (05.12.2026, `lib/anime2you-uebernahme.ts`).
 * Fälle sind echte Vorschläge aus `data/proposals/anime2you-extraktion.json` (Artikel 1077600 ProSieben MAXX, 1061001 Disc-Verschiebungen,
 * 1077491 RTL+-Klassiker); die Titel des Bestands sind nachgebaut, damit die Prüfung nicht von `public/data` abhängt.
 */
import type { Release, Title } from '../shared/types.ts'
import { alsMeldung, HOECHSTENS_JE_LAUF, riegelWarnung, unbelastbar, uebernahmeAus, uebernahmeZeile, type UebernahmeEingabe } from './lib/anime2you-uebernahme.ts'
import { istClaudeLesung } from './lib/claude-lesung.ts'
import { meintTeil, teilbereich, teilZahlen } from './lib/anime2you-teil.ts'
import { unbelastbarGrund } from './lib/anime2you-entwurf.ts'
import { autoKennung } from './lib/meldungen.ts'
import { ladeBelegsignale } from './lib/belegstaerke.ts'
import { autoReleaseWidersprueche } from './lib/auto-release-pruefung.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/1077600/prosieben-maxx-weihnachten-2026-filme/'
const basis: GespeicherterVorschlag = {
  titel: 'Prinzessin Mononoke',
  zitat: '24. Dezember um 19:55 Uhr: »Prinzessin Mononoke« Laufzeit: 134 Minuten Sprache: Deutsch',
  art: 'start',
  sprache: 'deutsch',
  plattform: 'tv',
  datum: '2026-12-24',
  uhrzeit: '19:55',
  anbieter: null,
  sender: 'ProSieben MAXX',
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: 'Donnerstag',
  warnungen: ['sender „ProSieben MAXX“ steht nur im Artikeltext, nicht im Zitat – gegenlesen'],
  artikelId: '1077600',
  artikel: 'ProSieben MAXX zeigt 13 Anime-Filme zu Weihnachten 2026',
  quelle: QUELLE,
  veroeffentlicht: '2026-11-27',
  gelesenAm: '2026-11-27',
}
const kaiju: GespeicherterVorschlag = {
  ...basis,
  titel: 'Kaiju No. 8 – Staffel 2',
  zitat: 'Kaiju No. 8 – Staffel 2 (Komplettbox) 05.03. 07.05.',
  art: 'disc',
  sprache: 'unklar',
  plattform: 'disc',
  datum: '2026-05-07',
  uhrzeit: null,
  anbieter: 'Crunchyroll',
  sender: null,
  unsicher: 'Jahr nicht im Artikel genannt; mechanisch aus dem Veröffentlichungsjahr 2026 ergänzt.',
  warnungen: [],
  artikelId: '1061001',
  artikel: 'Neun Blu-ray-Termine von AniMoon, Crunchyroll und Hardball Films verschoben',
  quelle: 'https://www.anime2you.de/news/1061001/neun-animoon-crunchyroll-hardball-disc-verschiebungen/',
  veroeffentlicht: '2026-10-16',
}
const heidi: GespeicherterVorschlag = {
  ...basis,
  titel: 'Heidi',
  zitat: '»Heidi« Verfügbar ab: 15. Dezember 2026 Episoden: 52 (komplett) Sprache: Deutsch',
  plattform: 'rtlplus',
  sender: null,
  datum: '2026-12-15',
  uhrzeit: null,
  folgen: '52 (komplett)',
  warnungen: [],
  artikelId: '1077491',
  artikel: 'Anime-Klassiker bei RTL+ und Prime Video',
  quelle: 'https://www.anime2you.de/news/1077491/klassiker/',
}

const titel = (id: number, name: string, extra: Partial<Title> = {}): Title => ({ id, titleDe: name, format: 'MOVIE', jpYear: 1997, ...extra }) as Title
const mononoke = titel(164, 'Prinzessin Mononoke')
const heute = '2026-12-05'
const lauf = (vorschlaege: GespeicherterVorschlag[], rest: Partial<UebernahmeEingabe> = {}) => uebernahmeAus({ vorschlaege, titel: [mononoke], vorhanden: [], heute, ...rest })
const handTermin = (extra: Partial<Release> & { tag?: string } = {}): Release =>
  ({ slug: 'prinzessin-mononoke-prosieben-maxx', titleId: 164, name: 'Prinzessin Mononoke', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', schedule: { firstEpisodeDate: extra.tag ?? basis.datum! }, year: 2026, sources: ['x'], ...extra }) as Release
/** Eine Disc-Zeile (Zitat nennt den Titel und den Tag, der Artikel liegt im Oktober, der Tag im Dezember). */
const discVon = (name: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag =>
  ({ ...kaiju, unsicher: null, titel: name, zitat: `${name} (Komplettbox) 11.12. Blu-ray`, datum: '2026-12-11', ...extra })
const summe = (z: Record<string, number>): number => Object.entries(z).filter(([k]) => k !== 'gelesen' && k !== 'uebernommen').reduce((a, [, n]) => a + n, 0) + (z.uebernommen ?? 0)

console.log('\nÜbernahme: Mononoke (1077600, TV-Film mit Tag und Uhrzeit) wird Termin')
const eins = lauf([basis])
const r = eins.releases[0]
pruefe('ein Termin', eins.releases.length === 1, eins.gezaehlt)
pruefe('tv, Sender, Film, Tag und Uhrzeit aus dem Zitat', r?.platform === 'tv' && r.sender === 'ProSieben MAXX' && r.releaseType === 'movie' && r.schedule.firstEpisodeDate === '2026-12-24' && r.schedule.time === '19:55', r)
pruefe('gekennzeichnet: automatisch, herkunft, sources = Artikeladresse', r?.automatisch === true && !!r.herkunft?.includes('Claude-Lesung') && r.sources[0] === QUELLE && r.quellen?.[0]?.url === QUELLE)
pruefe('Slug trägt Kennung, Weg und Sender, nicht den tv.de-Sichtungsslug „auto-<Zahl>-tv-“', r?.slug === 'auto-a2y-164-tv-prosieben-maxx' && !/^auto-\d+-tv-/.test(r.slug), r?.slug)
pruefe('keine Folgenzahl erfunden', r?.schedule.episodeCount === undefined)

console.log('\nÜbernahme: Kaiju No. 8 (1061001, Jahr falsch) wird verworfen')
const jahr = unbelastbar(kaiju)
pruefe('Vorschlag trägt Vorbehalt oder Jahresprobe greift', !!jahr, jahr)
const ohneVorbehalt = { ...kaiju, unsicher: null }
pruefe('Jahresprobe allein verwirft den Tag 162 Tage vor dem Artikel ohne Jahr im Zitat', unbelastbar(ohneVorbehalt)?.startsWith('Jahresprobe') === true, unbelastbar(ohneVorbehalt))
pruefe('Jahresprobe: Jahr im Zitat lässt den Tag zu', unbelastbar({ ...ohneVorbehalt, zitat: `${kaiju.zitat.replace('07.05.', '07.05.2026')}` }) === undefined)
pruefe('Jahresprobe: genau 60 Tage vor dem Artikel gilt noch (2026-08-17)', unbelastbar({ ...ohneVorbehalt, datum: '2026-08-17' }) === undefined)
pruefe('Jahresprobe: 61 Tage davor wird verworfen (2026-08-16)', unbelastbar({ ...ohneVorbehalt, datum: '2026-08-16' })?.startsWith('Jahresprobe') === true)
const kaijuLauf = lauf([kaiju], { titel: [titel(1, 'Kaiju No. 8 – Staffel 2', { format: 'TV' })] })
pruefe('Kaiju bleibt ohne Termin und wird gezählt', kaijuLauf.releases.length === 0 && Object.keys(kaijuLauf.gezaehlt).some((k) => k.startsWith('unbelastbar: Vorschlag trägt')), kaijuLauf.gezaehlt)

console.log('\nÜbernahme: Belastbarkeit')
pruefe('Warnung zu Tag oder Uhrzeit: kein Termin', unbelastbar({ ...basis, warnungen: ['Uhrzeit widerspricht 07:30 (Artikel 1079536) – gegenlesen'] }) === 'Warnung zu Tag oder Uhrzeit')
pruefe('Warnung „steht nur im Artikeltext“ ist keine Warnung zu Tag oder Uhrzeit', unbelastbar(basis) === undefined)
pruefe('Ankündigung ist kein Termin', unbelastbar({ ...basis, art: 'ankuendigung' }) !== undefined)
pruefe('ohne Tag im Zitat: kein Termin', unbelastbar({ ...basis, datum: null }) === 'kein Tag im Zitat')
pruefe('Sprache unklar bei Streaming: kein Termin', unbelastbar({ ...basis, plattform: 'netflix', sprache: 'unklar' }) === 'deutsche Fassung nicht belegt')
pruefe('Disc mit unklarer Sprache: die Ausgabe ist der Beleg', unbelastbar({ ...kaiju, unsicher: null, datum: '2026-12-11' }) === undefined)
pruefe('Disc nur Originalton: kein Termin', unbelastbar({ ...kaiju, unsicher: null, datum: '2026-12-11', sprache: 'omu' }) === 'Disc nur Originalton')
pruefe('ohne Plattform: kein Termin', unbelastbar({ ...basis, plattform: null }) !== undefined)

console.log('\nÜbernahme: Zuordnung nur eindeutig')
const doppelt = lauf([basis], { titel: [mononoke, titel(165, 'Prinzessin Mononoke')] })
pruefe('mehrdeutiger Name: kein Termin, Verlust „mehrdeutig“ mit Titel und Tag', doppelt.releases.length === 0 && doppelt.verluste[0]?.grund === 'mehrdeutig' && doppelt.verluste[0].v.titel === 'Prinzessin Mononoke', doppelt.verluste)
const unbekannt = lauf([{ ...basis, titel: 'Ein ganz neuer Film', zitat: '24. Dezember um 19:55 Uhr: »Ein ganz neuer Film« Sprache: Deutsch' }])
pruefe('kein Titel im Bestand: kein Termin, Verlust „ohneTitel“', unbekannt.releases.length === 0 && unbekannt.verluste[0]?.grund === 'ohneTitel', unbekannt.verluste)
const teilname = lauf([{ ...basis, titel: 'Prinzessin' }])
pruefe('nur ein Namensanfang trifft nicht (kein Raten)', teilname.releases.length === 0 && teilname.verluste[0]?.grund === 'ohneTitel')
const mitCartoon = lauf([basis], { titel: [mononoke], cartoons: [titel(-9, 'Prinzessin Mononoke', { jpYear: 2026, format: 'TV' })] })
pruefe('Anime vor Cartoon gleichen Namens', mitCartoon.releases[0]?.titleId === 164)
const cartoonPasst = lauf([basis], { titel: [], cartoons: [titel(-9, 'Prinzessin Mononoke', { jpYear: 2026, format: 'MOVIE' })] })
pruefe('Cartoon mit Start im Jahr des Termins ist ein Treffer', cartoonPasst.releases[0]?.titleId === -9, cartoonPasst.gezaehlt)
const cartoonAlt = lauf([basis], { titel: [], cartoons: [titel(-9, 'Prinzessin Mononoke', { jpYear: 1990, format: 'MOVIE' })] })
pruefe('Cartoon von 1990 ist nicht der Titel einer Meldung von 2026', cartoonAlt.releases.length === 0 && cartoonAlt.verluste[0]?.grund === 'ohneTitel', cartoonAlt.verluste)
console.log('\nÜbernahme: Belegstärke (PR-Datenbau 6049: Digimon 97734 wurde „high“)')
const tvSignal = ladeBelegsignale([...eins.releases, { ...handTermin(), titleId: 999 }], '2026-12-28').tv
pruefe('ein TV-Termin aus einer Claude-Lesung ist keine TV-Programmdaten', !tvSignal.has(164))
pruefe('ein gepflegter TV-Termin zählt weiter', tvSignal.has(999))
const ohneSlug = { platform: 'tv', titleId: 777, schedule: { firstEpisodeDate: '2026-12-24' } } as unknown as Release
pruefe('ein Termin ohne slug (Testdaten, ältere Einträge) wirft nicht und zählt als TV-Programmdaten', ladeBelegsignale([ohneSlug], '2026-12-28').tv.has(777))
pruefe('istClaudeLesung: Slug „auto-a2y-…“ ja, „auto-<Zahl>-tv-…“ nein, ohne slug nein', istClaudeLesung({ slug: 'auto-a2y-164-tv-x' }) && !istClaudeLesung({ slug: 'auto-164-tv-x' }) && !istClaudeLesung({}) && !istClaudeLesung(ohneSlug))
pruefe('die gebauten Termine tragen den Slug, den istClaudeLesung erkennt', eins.releases.every(istClaudeLesung))

console.log('\nÜbernahme: Hilfsfunktionen')
pruefe('autoKennung: Anime-Kennung, Cartoon als c<Zahl>, übernommene aniSearch-Kennung', autoKennung(164) === '164' && autoKennung(-1433) === 'c1433' && autoKennung(206814) === '10021566', [autoKennung(164), autoKennung(-1433), autoKennung(206814)])
pruefe('unbelastbarGrund: erste zutreffende Bedingung, sonst undefined', unbelastbarGrund(basis) === undefined && unbelastbarGrund({ ...basis, datum: null }) === 'kein Tag im Zitat')
const zeile = uebernahmeZeile({ gelesen: 10, uebernommen: 3, schonBelegt: 5, riegel: 2 })
pruefe('uebernahmeZeile nennt übernommen, nicht übernommen (7 von 10) und jeden Weg mit Zahl', zeile.startsWith('3 Termine aus Claude-Vorschlägen übernommen, 7 nicht (von 10 gelesen)') && zeile.includes('schonBelegt 5') && zeile.includes('riegel 2') && !zeile.includes('gelesen 10'), zeile)

console.log('\nÜbernahme: Staffel, Film und Titel im Zitat (Stichprobe 05.12.2026)')
const spy = (zitat: string, names: string[]) => lauf([discVon('Spy x Family', { zitat })], { titel: names.map((n, i) => titel(300 + i, n, { format: 'TV' })) })
const s2 = 'Spy x Family – Staffel 2 (Gesamtausgabe) 11.12. DVD & Blu-ray'
pruefe('„Staffel 2“ im Zitat, Titel ohne Zahl: kein Termin, Verlust „ohneTeil“', spy(s2, ['Spy x Family']).releases.length === 0 && spy(s2, ['Spy x Family']).verluste[0]?.grund === 'ohneTeil', spy(s2, ['Spy x Family']).gezaehlt)
pruefe('Titel trägt „Staffel 2“ im Namen: Termin', lauf([discVon('Spy x Family – Staffel 2', { zitat: s2 })], { titel: [titel(6, 'Spy x Family – Staffel 2', { format: 'TV' })] }).releases.length === 1)
pruefe('Titel „Season 2“ im Namen passt zu „Staffel 2“', lauf([discVon('Spy x Family Season 2', { zitat: 'Spy x Family Season 2 (Gesamtausgabe) 11.12. Blu-ray' })], { titel: [titel(5, 'Spy x Family Season 2', { format: 'TV' })] }).releases.length === 1)
pruefe('Ordinalwort („zweiten Staffel“) zählt wie „Staffel 2“', spy('»Spy x Family« zweiten Staffel erscheint am 11.12. auf Blu-ray', ['Spy x Family']).verluste[0]?.grund === 'ohneTeil')
pruefe('„Staffel 1“ darf an den Titel ohne Zahl', spy('Spy x Family – Staffel 1 (Komplettbox) 11.12. Blu-ray', ['Spy x Family']).releases.length === 1)
pruefe('Vol. und Box sind Ausgaben, kein Teil: Termin', spy('Spy x Family – Vol. 2 11.12. Blu-ray', ['Spy x Family']).releases.length === 1)
const conan = lauf([discVon('Detektiv Conan', { zitat: 'Detektiv Conan: Der 28. Film erscheint am 11.12. auf Blu-ray.' })], { titel: [titel(235, 'Detektiv Conan', { format: 'TV' })] })
pruefe('„Der 28. Film“ gehört nicht an die Serie: kein Termin, „ohneTeil“', conan.releases.length === 0 && conan.verluste[0]?.grund === 'ohneTeil', conan.gezaehlt)
const conanFilm = lauf([discVon('Detektiv Conan', { zitat: 'Detektiv Conan: Der 28. Film erscheint am 11.12. auf Blu-ray.' })], { titel: [titel(235, 'Detektiv Conan', { format: 'MOVIE' })] })
pruefe('derselbe Satz an einem Film-Titel: Termin', conanFilm.releases.length === 1)
/* Dragon Ball Z, Artikel 1073232: das zweite Filmkollektion-Volume (15.01.2027) nennt die Kinofilme 5 bis 8; „Filmkollektion“ allein deckt die Prüfung weiter unten, hier nur das Wort „Kinofilme“. */
const dbzFilm = (zitat: string) => discVon('Dragon Ball Z', { zitat, datum: '2027-01-15' })
const dbzTitel = (format: string) => [titel(813, 'Dragon Ball Z', { format: format as Title['format'] })]
const dbzKino = 'Noch vor der Fortsetzung von »Dragon Ball Z« bringt Crunchyroll voraussichtlich am 15. Januar 2027 das zweite Volume, das die Kinofilme 5 bis 8 umfasst, erneut als DVD und Blu-ray in den Handel.'
pruefe('„Kinofilme 5 bis 8“ im Zitat: ebenfalls kein Termin an der Serie', lauf([dbzFilm(dbzKino)], { titel: dbzTitel('TV') }).releases.length === 0)
pruefe('Titel nicht im Zitat („Ab dem 27. November erscheint diese …“): kein Termin', unbelastbar(discVon('Sakamoto Days', { zitat: 'Ab dem 27. November 2026 erscheint diese durch AniMoon Publishing auf Blu-ray.' })) === 'Titel steht nicht im Zitat')
pruefe('Titel im Zitat mit anderer Schreibung der Zeichen (Doppelpunkt, Bindestrich) gilt', unbelastbar(discVon('Digimon Adventure tri. Chapter 4: Lost', { zitat: '»Digimon Adventure tri. Chapter 4 – Lost« 11.12.' })) === undefined)
const serie = lauf([basis], { titel: [titel(164, 'Prinzessin Mononoke', { format: 'TV' })] })
pruefe('Fernsehserie: kein Termin ohne belegten Takt, Verlust „tvSerie“', serie.releases.length === 0 && serie.verluste[0]?.grund === 'tvSerie', serie.verluste)

console.log('\nÜbernahme: Handeintrag gewinnt')
const gleich = lauf([basis], { vorhanden: [handTermin()] })
pruefe('Handeintrag am selben Tag: kein zweiter Termin, gezählt als schonBelegt', gleich.releases.length === 0 && gleich.gezaehlt.schonBelegt === 1, gleich.gezaehlt)
const anders = lauf([basis], { vorhanden: [handTermin({ tag: '2026-12-26' })] })
pruefe('Handeintrag an anderem Tag: kein Termin, Verlust „handGewinnt“ nennt beide Tage', anders.releases.length === 0 && anders.verluste[0]?.grund === 'handGewinnt' && anders.verluste[0].text.includes('2026-12-26') && anders.verluste[0].text.includes('2026-12-24'), anders.verluste)
const artikelHand = lauf([basis], { vorhanden: [handTermin({ tag: '2026-12-30', sources: [QUELLE.replace(/\/$/, '')] })] })
pruefe('Handeintrag mit derselben Artikeladresse für den Titel: eingearbeitet', artikelHand.releases.length === 0 && artikelHand.gezaehlt.schonBelegt === 1, artikelHand.gezaehlt)
const joynHand = lauf([basis], { vorhanden: [handTermin({ platform: 'joyn', sender: undefined, sources: [QUELLE] })] })
pruefe('Handeintrag mit derselben Artikeladresse bei einem Streaming-Anbieter: die Sendung bleibt (1088431)', joynHand.releases.length === 1 && joynHand.releases[0]!.platform === 'tv', joynHand.gezaehlt)
const feed = lauf([basis], { vorhanden: [handTermin({ automatisch: true, tag: '2026-12-30' })] })
pruefe('schon ein automatischer Termin (Feed): keiner doppelt', feed.releases.length === 0 && feed.gezaehlt.schonBelegt === 1)
const andererSender = lauf([basis], { vorhanden: [handTermin({ sender: 'ZDFneo' })] })
pruefe('Termin desselben Titels bei anderem Sender zählt nicht', andererSender.releases.length === 1)
const discTermin = (tag: string): Release => handTermin({ slug: 'auto-164-disc', platform: 'disc', sender: undefined, releaseType: 'disc', automatisch: true, tag })
const discDa = lauf([discVon('Prinzessin Mononoke')], { vorhanden: [discTermin('2026-12-11')] })
pruefe('Disc-Termin desselben Tags schon im Kalender: nicht doppelt', discDa.releases.length === 0 && discDa.gezaehlt.schonBelegt === 1, discDa.gezaehlt)
const discAnders = lauf([discVon('Prinzessin Mononoke')], { vorhanden: [discTermin('2026-12-04')] })
pruefe('Disc-Termin desselben Titels an anderem Tag: die Lesung bleibt Termin', discAnders.releases.length === 1 && discAnders.gezaehlt.schonBelegt === undefined, discAnders.gezaehlt)

console.log('\nÜbernahme: Doppelte, Riegel, Zählung')
const wiederholung = lauf([basis, { ...basis, datum: '2026-12-25', uhrzeit: '03:05', zitat: `${basis.zitat} Wiederholung: 25. Dezember 2026 um 03:05 Uhr` }])
pruefe('zweite Ausstrahlung desselben Titels und Senders: nur der frühere Termin', wiederholung.releases.length === 1 && wiederholung.releases[0]!.schedule.firstEpisodeDate === '2026-12-24' && wiederholung.gezaehlt.doppelt === 1, wiederholung.gezaehlt)
const drei = [1, 2, 3].map((n) => ({ ...basis, titel: `Film ${n}`, zitat: `24. Dezember um 19:55 Uhr: »Film ${n}« Sprache: Deutsch` }))
const riegel = lauf(drei, { titel: drei.map((v, i) => titel(200 + i, v.titel)), hoechstens: 2 })
pruefe('Riegel: höchstens N Termine je Lauf, der Rest benannt', riegel.releases.length === 2 && riegel.gezaehlt.riegel === 1 && riegel.verluste.filter((x) => x.grund === 'riegel').length === 1, riegel.gezaehlt)
pruefe('Riegel-Vorgabe ist 120', HOECHSTENS_JE_LAUF === 120)
pruefe('Riegel-Warnung nennt die Zahl; ohne Verlust am Riegel keine', riegelWarnung({ gelesen: 9, riegel: 3 })?.startsWith('3 Termine') === true && riegelWarnung({ gelesen: 9 }) === undefined && riegelWarnung({ riegel: 0 }) === undefined)
const gemischt = lauf([basis, kaiju, heidi, { ...basis, titel: 'Unbekannt', zitat: '»Unbekannt« um 19:55 Uhr' }, { ...basis, art: 'pause' }, { ...basis, datum: '2026-12-25' }], { titel: [mononoke, titel(2225, 'Heidi', { format: 'TV', jpYear: 1974 })] })
pruefe('jeder Vorschlag landet in genau einem Weg: Summe = gelesen', summe(gemischt.gezaehlt) === gemischt.gezaehlt.gelesen && gemischt.gezaehlt.gelesen === 6, gemischt.gezaehlt)

console.log('\nÜbernahme: nichts erfunden')
const katalog = lauf([heidi], { titel: [titel(2225, 'Heidi', { format: 'TV', jpYear: 1974 })] }).releases[0]
pruefe('Folgenzahl aus dem Zitat („52 (komplett)“), „im Angebot ab“, ohne Uhrzeit', katalog?.schedule.episodeCount === 52 && katalog.dateMeaning === 'available-from' && katalog.schedule.time === undefined, katalog)
const prime = { ...katalog!, platform: 'primevideo' as const }
pruefe('Zusage der Lesung („deutsch“) reicht der Quellenprüfung für einen Streaming-Termin', autoReleaseWidersprueche([prime], [alsMeldung({ ...heidi, zitat: '»Heidi« Verfügbar ab: 15. Dezember 2026' })]).length === 0)
pruefe('Ohne Zusage („omu“) findet die Quellenprüfung den fehlenden Sprachbeleg', autoReleaseWidersprueche([prime], [alsMeldung({ ...heidi, zitat: '»Heidi« Verfügbar ab: 15. Dezember 2026', sprache: 'omu' })]).length === 1)
const bereich = lauf([{ ...heidi, folgen: '780–877' }], { titel: [titel(2225, 'Heidi', { format: 'TV', jpYear: 1974 })] }).releases[0]
pruefe('Bereich als Folgen: keine Zahl übernommen, aber nie „alle Folgen an diesem Tag“', bereich?.schedule.episodeCount === undefined && bereich?.dateMeaning === 'available-from', bereich)
const disc = lauf([discVon('Prinzessin Mononoke', { uhrzeit: '12:00' })]).releases[0]
pruefe('Disc: Typ disc, ohne Uhrzeit, Tag im Slug', disc?.releaseType === 'disc' && disc.schedule.time === undefined && disc.slug.endsWith('-2026-12-11'), disc)
pruefe('Prüfung der Quelle (autoReleaseWidersprueche) findet an übernommenen Terminen nichts', autoReleaseWidersprueche([...eins.releases, katalog!], [basis, heidi].map(alsMeldung)).length === 0)

console.log('\nÜbernahme: gleichnamige Titel, deren Folgensumme das „(komplett)“ des Zitats ist (Die Biene Maja, 1077491)')
const MAJA_QUELLE = 'https://www.anime2you.de/news/1077491/rtl-plus-drei-anime-klassiker/'
const maja: GespeicherterVorschlag = {
  ...heidi,
  titel: 'Die Biene Maja',
  zitat: '»Die Biene Maja« Verfügbar ab: 15. Dezember 2026 Episoden: 104 (komplett) Sprache: Deutsch',
  folgen: '104 (komplett)',
  quelle: MAJA_QUELLE,
}
const tv = (id: number, name: string, jahr: number, folgen?: number): Title => titel(id, name, { format: 'TV', jpYear: jahr, ...(folgen ? { episodes: folgen } : {}) })
const majaTitel = [tv(2571, 'Die Biene Maja', 1975, 52), tv(8373, 'Die Biene Maja', 1982, 52)]
const mitMaja = (v: GespeicherterVorschlag[], t: Title[] = majaTitel, rest: Partial<UebernahmeEingabe> = {}) => lauf(v, { titel: t, ...rest })
const ids = (e: ReturnType<typeof lauf>): number[] => e.releases.map((x) => x.titleId).sort((a, b) => a - b)
const beide = mitMaja([maja])
pruefe('Maja: 52 + 52 Folgen = „104 (komplett)“ → ein Termin je Titel', ids(beide).join() === '2571,8373' && beide.verluste.length === 0, beide.gezaehlt)
pruefe('Maja: jeder Termin trägt die Folgenzahl seines Titels (52), nicht die der Meldung (104)', beide.releases.length === 2 && beide.releases.every((x) => x.schedule.episodeCount === 52), beide.releases.map((x) => x.schedule))
pruefe('Maja: Tag, Anbieter und Quelle bleiben, eigener Slug je Titel', beide.releases.length === 2 && beide.releases.every((x) => x.platform === 'rtlplus' && x.schedule.firstEpisodeDate === '2026-12-15' && x.sources[0] === MAJA_QUELLE) && new Set(beide.releases.map((x) => x.slug)).size === 2, beide.releases.map((x) => x.slug))
pruefe('Maja: die Zählung geht auf (gelesen = je gemeintem Titel einer, übernommen 2)', beide.gezaehlt.gelesen === 2 && beide.gezaehlt.uebernommen === 2 && summe(beide.gezaehlt) === beide.gezaehlt.gelesen, beide.gezaehlt)
const zwei = mitMaja([maja, { ...maja, plattform: 'primevideo' }])
pruefe('Maja: RTL+ und Prime je Titel (4 Termine)', zwei.releases.length === 4 && zwei.releases.filter((x) => x.platform === 'primevideo').length === 2, zwei.gezaehlt)
const heidiZwei = mitMaja([{ ...maja, titel: 'Heidi', zitat: '»Heidi« Verfügbar ab: 15. Dezember 2026 Episoden: 78 (komplett) Sprache: Deutsch', folgen: '78 (komplett)' }], [tv(10, 'Heidi', 1974, 52), tv(11, 'Heidi', 1978, 26)])
pruefe('zweites Paar (52 + 26 = 78): Termine mit 52 und 26 Folgen', ids(heidiZwei).join() === '10,11' && heidiZwei.releases.map((x) => x.schedule.episodeCount).sort().join() === '26,52', heidiZwei.releases.map((x) => x.schedule))
const mehrdeutig = (e: ReturnType<typeof lauf>): boolean => e.releases.length === 0 && e.verluste[0]?.grund === 'mehrdeutig'
pruefe('Summe passt nicht („52 (komplett)“ bei 52 + 52): mehrdeutig', mehrdeutig(mitMaja([{ ...maja, folgen: '52 (komplett)' }])))
pruefe('ohne „(komplett)“ („104“ kann eine Teilmenge sein): mehrdeutig', mehrdeutig(mitMaja([{ ...maja, folgen: '104' }])))
pruefe('ohne Folgenzahl: mehrdeutig', mehrdeutig(mitMaja([{ ...maja, folgen: null }])))
pruefe('ein Titel ohne bekannte Folgenzahl: mehrdeutig', mehrdeutig(mitMaja([maja], [tv(2571, 'Die Biene Maja', 1975, 52), tv(8373, 'Die Biene Maja', 1982)])))
pruefe('ein dritter gleichnamiger Titel (Summe 130 ≠ 104): mehrdeutig', mehrdeutig(mitMaja([maja], [...majaTitel, tv(9, 'Die Biene Maja', 2013, 26)])))
pruefe('Zitat nennt mehr als die Summe („130 (komplett)“ bei 52 + 52): mehrdeutig', mehrdeutig(mitMaja([{ ...maja, folgen: '130 (komplett)' }])))
pruefe('ein Titel mit 0 Folgen zählt nicht als bekannt (52 + 52 + 0): mehrdeutig', mehrdeutig(mitMaja([maja], [...majaTitel, tv(9, 'Die Biene Maja', 2013)].map((t) => (t.id === 9 ? { ...t, episodes: 0 } : t)))))
const mitCartoon2 = mitMaja([maja], majaTitel, { cartoons: [titel(-5, 'Die Biene Maja', { jpYear: 2026, format: 'TV', episodes: 26 })] })
pruefe('ein gleichnamiger Cartoon ändert die Summe nicht (nur Anime zählen)', ids(mitCartoon2).join() === '2571,8373', mitCartoon2.gezaehlt)
const handMaja = { ...handTermin({ titleId: 2571, platform: 'rtlplus', sender: undefined, releaseType: 'batch', name: 'Die Biene Maja' }), schedule: { firstEpisodeDate: '2026-12-15' } } as Release
const mitHand = mitMaja([maja], majaTitel, { vorhanden: [handMaja] })
pruefe('Handeintrag zu einem der beiden Titel: nur der andere kommt dazu', ids(mitHand).join() === '8373' && mitHand.gezaehlt.schonBelegt === 1, mitHand.gezaehlt)

console.log('\nÜbernahme: ein Band (Vol.) hat einen Eintrag, nicht je Artikel einen (Bocchi the Rock!, Artikel 1072337 und 1076668, N-169)')
const bocchi = tv(130003, 'Bocchi the Rock!', 2022, 12)
const bandZeile = (vol: number, alt: string, neu: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag =>
  discVon(`Bocchi the Rock! – Vol. ${vol} (Limited Edition mit Sammelschuber)`, { zitat: `Bocchi the Rock! – Vol. ${vol} (Limited Edition mit Sammelschuber) ${alt} ${neu}`, ...extra })
const bandAlt = bandZeile(1, '20.11.', '04.12.', { datum: '2026-12-04', artikelId: '1072337', veroeffentlicht: '2026-11-20', quelle: 'https://www.anime2you.de/news/1072337/animoon-polyband-20-disc-verschiebungen/' })
const bandNeu = bandZeile(1, '04.12.', '18.12.', { datum: '2026-12-18', artikelId: '1076668', veroeffentlicht: '2026-11-27', quelle: 'https://www.anime2you.de/news/1076668/ksm-animoon-vier-disc-verschiebungen/' })
const bandHand = (vol: number, tag: string): Release => ({ ...handTermin({ tag }), slug: `bocchi-the-rock-vol${vol}`, titleId: 130003, name: `Bocchi the Rock! – Vol. ${vol}`, platform: 'disc', sender: undefined, releaseType: 'disc' }) as Release
const bandLauf = (v: GespeicherterVorschlag[], vorhanden: Release[] = []) => lauf(v, { titel: [bocchi], vorhanden })
const ohneHand = bandLauf([bandAlt, bandNeu])
pruefe('zwei Artikel zu Vol. 1 (04.12. älter, 18.12. neuer), kein Handeintrag: ein Termin, der des neuen Artikels', ohneHand.releases.length === 1 && ohneHand.releases[0]!.schedule.firstEpisodeDate === '2026-12-18' && ohneHand.gezaehlt.doppelt === 1, ohneHand.gezaehlt)
pruefe('die Reihenfolge der Eingabe ändert das nicht (neuer Artikel zuerst gelesen)', bandLauf([bandNeu, bandAlt]).releases.map((x) => x.schedule.firstEpisodeDate).join() === '2026-12-18')
const mitHandAnderer = bandLauf([bandAlt, bandNeu], [bandHand(1, '2026-09-04')])
pruefe('ein Handeintrag „Vol. 1“ mit anderem Tag (noch vor der Verschiebung) blockiert nicht: der Tag des neuen Artikels bleibt sichtbar', mitHandAnderer.releases.length === 1 && mitHandAnderer.releases[0]!.schedule.firstEpisodeDate === '2026-12-18', mitHandAnderer.gezaehlt)
const mitHandGleich = bandLauf([bandAlt, bandNeu], [bandHand(1, '2026-12-18')])
pruefe('ein Handeintrag „Vol. 1“ am Tag des neuen Artikels: kein Termin, und der ältere Tag (04.12.) rückt nicht an seine Stelle', mitHandGleich.releases.length === 0 && mitHandGleich.gezaehlt.schonBelegt === 1 && mitHandGleich.gezaehlt.doppelt === 1, mitHandGleich.gezaehlt)
const andererBand = bandLauf([bandZeile(2, '04.12.', '15.01.', { datum: '2027-01-15', artikelId: '1072337', veroeffentlicht: '2026-11-20' }), bandNeu], [bandHand(1, '2026-12-18'), bandHand(3, '2027-02-05')])
pruefe('Vol. 1 am Hand-Tag, Vol. 2 ohne Handeintrag: Vol. 2 bekommt seinen Termin (15.01.), Vol. 1 nicht', andererBand.releases.length === 1 && andererBand.releases[0]!.schedule.firstEpisodeDate === '2027-01-15', andererBand.gezaehlt)
const ohneVol = (extra: Partial<GespeicherterVorschlag>) => discVon('Bocchi the Rock!', { artikelId: '1060934', veroeffentlicht: '2026-10-20', datum: '2026-11-06', ...extra })
const ersterBand = bandLauf([bandNeu, ohneVol({ zitat: 'Das erste Volume von »Bocchi the Rock!«, das die ersten vier Episoden enthält, erscheint am 6. November 2026.' })])
pruefe('ältere Meldung ohne Band im Titel, der Satz sagt „Das erste Volume“: derselbe Band wie Vol. 1, der neue Artikel gilt', ersterBand.releases.length === 1 && ersterBand.releases[0]!.schedule.firstEpisodeDate === '2026-12-18' && ersterBand.gezaehlt.doppelt === 1, ersterBand.gezaehlt)
const volImSatz = bandLauf([bandNeu, ohneVol({ zitat: 'Bocchi the Rock! Vol. 1 erscheint am 6. November 2026.' })])
pruefe('ältere Meldung, der Satz nennt „Vol. 1“ ohne Zusatz: derselbe Band, nur ein Termin', volImSatz.releases.length === 1 && volImSatz.gezaehlt.doppelt === 1, volImSatz.gezaehlt)
const zweiBaende = bandLauf([bandNeu, ohneVol({ zitat: 'Das erste Volume von »Bocchi the Rock!« erscheint am 6. November 2026, das zweite Volume folgt.' })])
pruefe('der Satz nennt zwei Bände: kein Band geraten, beide Tage bleiben', zweiBaende.releases.length === 2, zweiBaende.gezaehlt)
const anderesWerk = lauf([bandNeu, { ...bandAlt, titel: 'Hell Mode – Vol. 1', zitat: 'Hell Mode – Vol. 1 (Limited Edition) 20.11. 04.12.' }], { titel: [bocchi, tv(8, 'Hell Mode', 2022, 12)] })
pruefe('derselbe Band bei zwei Titeln: je Titel ein Termin', anderesWerk.releases.length === 2, anderesWerk.gezaehlt)
const titelGeht = bandLauf([bandNeu, bandZeile(1, '20.11.', '04.12.', { datum: '2026-12-04', artikelId: '1072337', veroeffentlicht: '2026-11-20', zitat: 'Bocchi the Rock! – Vol. 1 (Limited Edition mit Sammelschuber) 20.11. 04.12. Vol. 2 04.12.' })])
pruefe('der Band im Titel gilt vor dem Satz (der Satz nennt Vol. 1 und Vol. 2, der Titel Vol. 1)', titelGeht.releases.length === 1 && titelGeht.gezaehlt.doppelt === 1, titelGeht.gezaehlt)
const dreiWege = lauf(
  [basis, { ...basis, sender: 'ZDF neo', zitat: basis.zitat }, discVon('Prinzessin Mononoke', { datum: '2026-12-24', zitat: 'Prinzessin Mononoke (Komplettbox) 24.12. Blu-ray' })],
  { vorhanden: [] },
)
pruefe('derselbe Film als Disc und auf zwei Sendern am selben Tag: drei Wege, drei Termine', dreiWege.releases.length === 3 && new Set(dreiWege.releases.map((x) => x.slug)).size === 3, dreiWege.gezaehlt)
const dbz = tv(813, 'Dragon Ball Z', 1989, 291)
const filmkollektion = discVon('Dragon Ball Z', { artikelId: '1073232', veroeffentlicht: '2026-11-19', datum: '2027-01-15', zitat: 'Darauf folgt am 15. Januar 2027 das zweite Volume der neuen Version der »Dragon Ball Z«-Filmkollektion.' })
const filmLauf = lauf([filmkollektion], { titel: [dbz] })
pruefe('„Filmkollektion“ im Zitat ist nicht die Serie: kein Termin an der Serie (ohneTeil)', filmLauf.releases.length === 0 && filmLauf.verluste[0]?.grund === 'ohneTeil', filmLauf.gezaehlt)
/* Artikel 1073232: dieselbe Meldung nennt auch zwei Serien-Boxen; die bleiben Termine (ein zu breiter Fix risse sie mit raus). */
const dbzBoxen = [
  discVon('Dragon Ball Z', { zitat: 'Das fünfte Volume von »Dragon Ball Z« erscheint voraussichtlich am 19. Februar 2027.', datum: '2027-02-19' }),
  discVon('Dragon Ball Z', { zitat: 'Zuvor bringt Crunchyroll am 12. Februar 2027 die vierte »Dragon Ball Z«-Box mit den Episoden 108 bis 138 als DVD und Blu-ray in den Handel.', datum: '2027-02-12' }),
]
const dbzGemischt = lauf([filmkollektion, ...dbzBoxen], { titel: [dbz] })
pruefe('Filmkollektion neben zwei Serien-Boxen: nur die Boxen werden Termine', dbzGemischt.releases.map((x) => x.schedule.firstEpisodeDate).sort().join() === '2027-02-12,2027-02-19' && dbzGemischt.verluste.filter((x) => x.grund === 'ohneTeil').length === 1, dbzGemischt.gezaehlt)
pruefe('Filmkollektion an einem Film-Titel: Termin', lauf([filmkollektion], { titel: [titel(813, 'Dragon Ball Z', { format: 'MOVIE' })] }).releases.length === 1)
/* N-215: Die Ausgabe nennt das Zitat des einzelnen Termins, nicht die Artikeladresse (derselbe Artikel trägt hier Box 4 und Volume 5). */
const hinweisJeTag = (l: ReturnType<typeof lauf>): string => l.releases.map((x) => `${x.schedule.firstEpisodeDate}=${x.quellen?.[0]?.ausgabeHinweis ?? '-'}`).sort().join()
pruefe('zwei Termine eines Artikels: je Zitat die eigene Ausgabe (Ordnungszahl vor „-Box“, „fünfte Volume“)', hinweisJeTag(dbzGemischt) === '2027-02-12=Box 4,2027-02-19=Vol 5', hinweisJeTag(dbzGemischt))
pruefe('Zitat ohne Nummer: kein Hinweis (nichts erfunden)', hinweisJeTag(conanFilm) === '2026-12-11=-', hinweisJeTag(conanFilm))
const quelleBox4 = dbzGemischt.releases.find((x) => x.schedule.firstEpisodeDate === '2027-02-12')?.quellen?.[0]
pruefe('die Quelle trägt Adresse, Anzeigename, Fundtag, Termintag, Stand und Hinweis', JSON.stringify(quelleBox4) === JSON.stringify({ url: 'https://www.anime2you.de/news/1061001/neun-animoon-crunchyroll-hardball-disc-verschiebungen/', name: 'anime2you.de', gesehenAm: '2026-12-05', sagt: '2027-02-12', stand: 'aktuell', ausgabeHinweis: 'Box 4' }), quelleBox4)
const boxZwei = lauf([discVon('Dragon Ball Z', { zitat: 'Dragon Ball Z Box 4 und Box 5 erscheinen am 12.02.2027.', datum: '2027-02-12' })], { titel: [dbz] })
pruefe('Zitat mit zwei verschiedenen Nummern: kein Hinweis', hinweisJeTag(boxZwei) === '2027-02-12=-', hinweisJeTag(boxZwei))
const tvMitBox = lauf([{ ...basis, zitat: '24. Dezember um 19:55 Uhr: »Prinzessin Mononoke« Box 3' }], { titel: [titel(164, 'Prinzessin Mononoke', { format: 'MOVIE' })] })
pruefe('kein Disc-Termin: kein Hinweis, auch wenn das Zitat „Box 3“ nennt', tvMitBox.releases.length === 1 && hinweisJeTag(tvMitBox) === '2026-12-24=-', hinweisJeTag(tvMitBox))

console.log('\nÜbernahme: Staffel mit Folgenbereich an einem Titel, der durchzählt (Artikel 1089249, 25.12.2026)')
const naruto: GespeicherterVorschlag = { ...basis, titel: 'Naruto Shippuden', zitat: '6. Januar: »Naruto Shippuden« – Staffel 6 Episoden: 65 (Folge 284 bis 348) Sprache: Deutsch, Japanisch (UT)', sprache: 'deutsch+omu', plattform: 'disneyplus', datum: '2027-01-06', uhrzeit: null, sender: null, folgen: '284–348', warnungen: [], artikelId: '1089249', quelle: 'https://www.anime2you.de/news/1089249/disney-plus-vier-januar-2027-neuzugaenge/', veroeffentlicht: '2026-12-25' }
const gachi: GespeicherterVorschlag = { ...naruto, titel: 'Gachiakuta', zitat: '18. Januar: »Gachiakuta« – Part 2 Episoden: 13 bis 24 (komplett) Sprache: Deutsch, Japanisch (UT)', datum: '2027-01-18', folgen: '13–24' }
const shippuden = titel(1735, 'Naruto Shippuden', { format: 'TV', episodes: 500, jpYear: 2007 })
const gachiakuta = titel(178025, 'Gachiakuta', { format: 'TV', episodes: 24, jpYear: 2025 })
const beiDisney = (id: number, name: string, schedule: Release['schedule'], extra: Partial<Release> = {}): Release => ({ slug: `hand-${name}`, titleId: id, name, platform: 'disneyplus', releaseType: 'batch', schedule, sources: ['https://x.de/a/'], ...extra }) as Release
const s4und5 = [beiDisney(1735, 'Naruto Shippuden – Staffel 4', { firstEpisodeDate: '2026-11-04', episodeCount: 52 }), beiDisney(1735, 'Naruto Shippuden – Staffel 5', { firstEpisodeDate: '2026-12-01' })]
const teilLauf = (v: GespeicherterVorschlag, t: Title[], vorhanden: Release[] = []) => lauf([v], { titel: t, vorhanden, heute: '2026-12-25' })
const grundVon = (l: ReturnType<typeof lauf>): string | undefined => (l.releases.length ? 'Termin' : (l.verluste[0]?.grund ?? Object.keys(l.gezaehlt).find((k) => k !== 'gelesen' && k !== 'uebernommen')))
const n6 = teilLauf(naruto, [shippuden], s4und5).releases[0]
pruefe('Naruto Shippuden Staffel 6 neben Staffel 4 und 5: Termin mit Bereich, Name und eigenem Slug', JSON.stringify([n6?.name, n6?.schedule, n6?.dateMeaning, n6?.slug]) === JSON.stringify(['Naruto Shippuden – Staffel 6', { firstEpisodeDate: '2027-01-06', episodeCount: 65, firstEpisodeNumber: 284 }, 'available-from', 'auto-a2y-1735-disneyplus-folge-284-348']), [n6?.name, n6?.schedule, n6?.dateMeaning, n6?.slug])
const g2 = teilLauf(gachi, [gachiakuta], [beiDisney(178025, 'Gachiakuta', { firstEpisodeDate: '2026-10-05', episodeCount: 12 })]).releases[0]
pruefe('Gachiakuta Part 2 neben Teil 1 (Folgen 1–12): Termin „– Teil 2“ ab Folge 13', g2?.name === 'Gachiakuta – Teil 2' && g2.schedule.firstEpisodeNumber === 13 && g2.schedule.episodeCount === 12, g2)
pruefe('beide Vorschläge zusammen: zwei Termine', lauf([naruto, gachi], { titel: [shippuden, gachiakuta], vorhanden: s4und5 }).releases.length === 2)
const s6und7 = lauf([naruto, { ...naruto, zitat: '3. Februar: »Naruto Shippuden« – Staffel 7 (Folge 349 bis 361) Sprache: Deutsch', datum: '2027-02-03', folgen: '349–361' }], { titel: [shippuden] })
pruefe('zwei Staffeln desselben Titels sind zwei Termine, nicht „doppelt“', s6und7.releases.length === 2, s6und7.gezaehlt)
const faelle: [string, string | undefined, string][] = [
  ['Handtermin „Staffel 6“ an einem anderen Tag gewinnt', grundVon(teilLauf(naruto, [shippuden], [beiDisney(1735, 'Naruto Shippuden – Staffel 6', { firstEpisodeDate: '2027-01-07' })])), 'handGewinnt'],
  ['Handtermin mit denselben Folgen ohne Nummer im Namen gewinnt', grundVon(teilLauf(naruto, [shippuden], [beiDisney(1735, 'Naruto Shippuden', { firstEpisodeDate: '2027-01-07', firstEpisodeNumber: 348, episodeCount: 10 })])), 'handGewinnt'],
  ['Handtermin am selben Tag: schon belegt', grundVon(teilLauf(naruto, [shippuden], [beiDisney(1735, 'Naruto Shippuden', { firstEpisodeDate: '2027-01-06' })])), 'schonBelegt'],
  ['Bereich über der Folgenzahl des Titels', grundVon(teilLauf(naruto, [{ ...shippuden, episodes: 347 }])), 'ohneTeil'],
  ['Bereich genau bis zur letzten Folge', grundVon(teilLauf(naruto, [{ ...shippuden, episodes: 348 }])), 'Termin'],
  ['Staffel ohne Folgenbereich', grundVon(teilLauf({ ...naruto, folgen: '65' }, [shippuden])), 'ohneTeil'],
  ['Bereich ab Folge 1 (die Staffel zählt selbst)', grundVon(teilLauf({ ...gachi, folgen: '1–12', zitat: '»Gachiakuta« – Staffel 2 Episoden: 1 bis 12 Sprache: Deutsch' }, [gachiakuta])), 'ohneTeil'],
  ['Staffel 2 ist ein eigener Titel („Gachiakuta 2“), der Bereich gehört nicht zur ersten', grundVon(teilLauf({ ...gachi, folgen: '13–24' }, [gachiakuta, titel(9, 'Gachiakuta 2', { format: 'TV', episodes: 12 })])), 'ohneTeil'],
  ['eigener Titel „Staffel 2“ mit Wort', grundVon(teilLauf(gachi, [gachiakuta, titel(9, 'Gachiakuta Staffel 2: Finale', { format: 'TV', episodes: 12 })])), 'ohneTeil'],
  ['ein Film „Gachiakuta 2“ ist keine Staffel', grundVon(teilLauf(gachi, [gachiakuta, titel(9, 'Gachiakuta 2')])), 'Termin'],
  ['eigener Titel einer anderen Staffel stört nicht', grundVon(teilLauf(gachi, [gachiakuta, titel(9, 'Gachiakuta 3', { format: 'TV' })])), 'Termin'],
  ['fremder Titel mit „2“ stört nicht', grundVon(teilLauf(gachi, [gachiakuta, titel(9, 'Dorohedoro 2', { format: 'TV' })])), 'Termin'],
  ['erste Folge steht nicht im Zitat', grundVon(teilLauf({ ...gachi, folgen: '12–24' }, [gachiakuta])), 'ohneTeil'],
  ['letzte Folge steht nicht im Zitat', grundVon(teilLauf({ ...gachi, folgen: '13–23' }, [gachiakuta])), 'ohneTeil'],
  ['zwei Nummern im Zitat', grundVon(teilLauf({ ...gachi, zitat: `${gachi.zitat} Staffel 3` }, [gachiakuta])), 'ohneTeil'],
  ['Disc', grundVon(teilLauf({ ...gachi, plattform: 'disc' }, [gachiakuta])), 'ohneTeil'],
  ['Fernsehen', grundVon(teilLauf({ ...gachi, plattform: 'tv', sender: 'ProSieben MAXX' }, [gachiakuta])), 'ohneTeil'],
]
for (const [name, ist, soll] of faelle) pruefe(`${name}: ${soll}`, ist === soll, ist)
const s6 = teilbereich(naruto, shippuden, [shippuden])!
pruefe('teilbereich: Staffel 6 mit Folge 284 bis 348; Part 2 heißt „Teil“', JSON.stringify([s6, teilbereich(gachi, gachiakuta, [gachiakuta])]) === JSON.stringify([{ von: 284, bis: 348, teil: 6, wort: 'Staffel' }, { von: 13, bis: 24, teil: 2, wort: 'Teil' }]), s6)
const meint = (schedule: Release['schedule'], name = 'Naruto Shippuden'): boolean => meintTeil(beiDisney(1735, name, schedule), s6, '2027-01-06')
pruefe('meintTeil: letzte und erste gemeinsame Folge zählen, die Folge daneben nicht', meint({ firstEpisodeDate: '2026-01-01', firstEpisodeNumber: 348, episodeCount: 1 }) && meint({ firstEpisodeDate: '2026-01-01', firstEpisodeNumber: 280, episodeCount: 5 }) && !meint({ firstEpisodeDate: '2026-01-01', firstEpisodeNumber: 349, episodeCount: 5 }) && !meint({ firstEpisodeDate: '2026-01-01', firstEpisodeNumber: 280, episodeCount: 4 }))
pruefe('meintTeil: ohne Folgenzahl entscheiden Tag oder Nummer im Namen', meint({ firstEpisodeDate: '2027-01-06' }) && meint({ firstEpisodeDate: '2026-01-01' }, 'Naruto Shippuden – Staffel 6') && !meint({ firstEpisodeDate: '2026-01-01' }, 'Naruto Shippuden – Staffel 5'))
pruefe('teilZahlen liest Ziffer, Ordnungszahl und Zahlwort, nicht Vol. und Box', teilZahlen('Staffel 2, 3. Staffel, 4th Season, fünfte Staffel, Part 6, Vol. 7, Box 8').join() === '2,3,4,5,6')

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAnime2You-Übernahme: alle Zusicherungen erfüllt')
