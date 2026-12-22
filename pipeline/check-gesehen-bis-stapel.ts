/**
 * „Alle N Folgen“ und „gesehen bis“ zählen dasselbe (Issue 7759, DD-27 und DD-32): vom Release bis zur Zählung der Oberfläche.
 *  - Einzelkachel bei Crunchyroll: die Folgen des Tages stehen im Katalog (`lib/cr-einzelkachel.ts`);
 *  - weltweiter Netflix-Start an einem Tag ist die Erstausgabe (`weltstartAnEinemTag`) und damit ein Katalog-Release;
 *  - Zugang einer älteren Fassung ist „im Angebot seit“ (`bau/alte-fassung-angebot.ts`).
 * Aufruf: npx tsx pipeline/check-gesehen-bis-stapel.ts
 */
import { expandEvents } from '../shared/logic.ts'
import { istNurImAngebot, schreibeKatalogRelease } from '../shared/katalog-release.ts'
import { stapelFolgen } from '../shared/stapel-folgen.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { gezaehlteFolgen } from '../web/src/lib/gesehen.ts'
import { istZugangAlterFassung, markiereZugangAlterFassung } from './bau/alte-fassung-angebot.ts'
import { rolleTermineAusMitKomplettabwurf } from './bau/10-komplettabwurf.ts'
import { terminiereNeueReleases } from './bau/13-7-angebot-termine.ts'
import { istErstausgabe, weltstartAnEinemTag } from './bau/erstausgabe-markieren.ts'
import { berichtigeEinzelkacheln, istEinzelkachelMitMehrFolgen, tagesStapel } from './lib/cr-einzelkachel.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Was „gesehen bis“ an dem einen Termin des Releases zählt, nach der Katalog-Kennzeichnung des Baus. */
function gezaehlt(r: Release): [number, number] | undefined {
  const events = expandEvents(r)
  schreibeKatalogRelease(events, [r], new Map())
  return gezaehlteFolgen(events[0]!)
}

const TAG = '2026-07-15'
type Folge = { nummer: number; verfuegbarAb: string }
/** Deutsche Folgen `von`–`bis`, alle ab diesem Zeitpunkt. */
const folgen = (von: number, bis: number, ab = `${TAG}T16:30:00Z`): Folge[] => Array.from({ length: bis - von + 1 }, (_, i) => ({ nummer: von + i, verfuegbarAb: ab }))
const block = (liste: Folge[], laenge = liste.length) => ({ name: 'Staffel', folgen: laenge, deutsch: liste.length, deutscheFolgen: liste })
const serie = (...staffeln: ReturnType<typeof block>[]): CrSerie => ({ url: 'https://www.crunchyroll.com/de/series/GX/x', seriesId: 'GX', staffeln }) as unknown as CrSerie

const kachel = (extra: Partial<Release> = {}): Release =>
  ({ slug: 'cr-GX', titleId: 1, name: 'X', platform: 'crunchyroll', releaseType: 'batch', schedule: { firstEpisodeDate: TAG, time: '18:30', episodeCount: 1 }, year: 2026, sources: ['https://www.crunchyroll.com/de/simulcastcalendar'], ...extra }) as Release
const titel = (episodes?: number, extra: Partial<Title> = {}): Title => ({ id: 1, format: 'TV', episodes, streams: [], ...extra }) as unknown as Title

console.log('Einzelkachel bei Crunchyroll: der Tag aus dem Katalog')
{
  const nach = (s: CrSerie, r = kachel(), t = titel(12)) => {
    const slugs = berichtigeEinzelkacheln([r], new Map([[1, t]]), new Map([['GX', s]]))
    return { slugs, r }
  }
  const ganz = nach(serie(block(folgen(1, 12))))
  pruefe('Elainas Reise: zwölf Folgen am Tag der Kachel statt „1 Folge“', gleich(ganz.slugs, ['cr-GX']) && ganz.r.schedule.episodeCount === 12 && ganz.r.schedule.firstEpisodeNumber === undefined, ganz.r.schedule)
  pruefe('… Uhrzeit und Tag bleiben', ganz.r.schedule.time === '18:30' && ganz.r.schedule.firstEpisodeDate === TAG)
  pruefe('… „gesehen bis“ zählt 1–12', gleich(gezaehlt(ganz.r), [1, 12]), gezaehlt(ganz.r))
  const teil = nach(serie(block([...folgen(1, 12, '2026-03-04T17:30:00Z'), ...folgen(13, 24)])), kachel(), titel(24))
  pruefe('Aoashi: nur Folge 13–24 kamen an dem Tag', teil.r.schedule.episodeCount === 12 && teil.r.schedule.firstEpisodeNumber === 13, teil.r.schedule)
  pruefe('… „gesehen bis“ zählt 13–24', gleich(gezaehlt(teil.r), [13, 24]), gezaehlt(teil.r))
  const ereignis: ReleaseEvent[] = expandEvents(teil.r)
  pruefe('… kein Katalog-Release: es ist nicht die ganze Staffel', schreibeKatalogRelease(ereignis, [teil.r], new Map()) === 0, ereignis)

  const tag = (s: CrSerie, n: number) => tagesStapel(s, TAG, n)
  pruefe('zwei Staffeln am selben Tag (Fruits Basket): die Länge des Titels wählt den Block', gleich(tag(serie(block(folgen(1, 25)), block(folgen(1, 13))), 13), { von: 1, bis: 13 }))
  pruefe('zwei Blöcke gleicher Länge: mehrdeutig, nichts', tag(serie(block(folgen(1, 13)), block(folgen(1, 13))), 13) === undefined)
  pruefe('ein zweiter Block gleicher Länge ist erst halb deutsch: der ganze zählt', gleich(tag(serie(block(folgen(1, 13)), block(folgen(1, 9), 13)), 13), { von: 1, bis: 13 }))
  pruefe('Block noch nicht ganz deutsch: nichts', tag(serie(block(folgen(1, 9), 13)), 13) === undefined)
  pruefe('Block länger als der Titel (Specials 4, Titel 2): nichts', tag(serie(block(folgen(1, 4))), 2) === undefined)
  pruefe('anderer Tag im Katalog: nichts', tag(serie(block(folgen(1, 12, '2026-07-16T16:30:00Z'))), 12) === undefined)
  pruefe('der Tag gilt in Berlin (14.07. 22:30 UTC = 15.07. 00:30)', gleich(tag(serie(block(folgen(1, 12, '2026-07-14T22:30:00Z'))), 12), { von: 1, bis: 12 }))
  pruefe('nur die letzte Folge am Tag (Wochentakt): nichts', tag(serie(block([...folgen(1, 11, '2026-07-01T16:30:00Z'), ...folgen(12, 12)])), 12) === undefined)
  pruefe('zwei Folgen am Tag, die letzte dabei: 11–12', gleich(tag(serie(block([...folgen(1, 10, '2026-07-01T16:30:00Z'), ...folgen(11, 12)])), 12), { von: 11, bis: 12 }))
  pruefe('Lücke unter den Folgen des Tages: nichts', tag(serie(block([...folgen(1, 1), ...folgen(2, 2, '2026-07-01T16:30:00Z'), ...folgen(3, 12)])), 12) === undefined)
  pruefe('ohne die letzte Folge: nichts', tag(serie(block([...folgen(1, 11), ...folgen(12, 12, '2026-07-22T16:30:00Z')])), 12) === undefined)
  pruefe('durchlaufend gezählter Block (14–26 bei 13 Folgen): nichts', tag(serie(block(folgen(14, 26))), 13) === undefined)
  pruefe('ohne Zeitstempel: nichts', tag(serie(block(folgen(1, 12).map((f) => ({ ...f, verfuegbarAb: '' })))), 12) === undefined)
  pruefe('Folge ohne Nummer im Block: nichts', tag(serie(block(folgen(1, 12).map((f) => (f.nummer === 1 ? { verfuegbarAb: f.verfuegbarAb } : f) as Folge))), 12) === undefined)
  pruefe('Nummern ab 0: nichts', tag(serie(block(folgen(0, 11))), 12) === undefined)

  const s12 = serie(block(folgen(1, 12)))
  const unberuehrt = (name: string, r: Release, t = titel(12)) => pruefe(`bleibt unberührt: ${name}`, nach(s12, r, t).slugs.length === 0, r.schedule)
  unberuehrt('Special mit einer Folge', kachel(), titel(1))
  pruefe('… ein Special ist keine falsch gezählte Kachel', !istEinzelkachelMitMehrFolgen(kachel(), titel(1)) && istEinzelkachelMitMehrFolgen(kachel(), titel(2)))
  unberuehrt('Titel ohne Folgenzahl', kachel(), titel(undefined))
  unberuehrt('kuratierter Termin', kachel({ slug: 'elaina-crunchyroll' }))
  unberuehrt('„im Angebot seit“', kachel({ dateMeaning: 'available-from' }))
  unberuehrt('Wochentakt', kachel({ releaseType: 'weekly' }))
  unberuehrt('belegte Folgennummer', kachel({ schedule: { firstEpisodeDate: TAG, episodeCount: 1, firstEpisodeNumber: 1 } }))
  unberuehrt('mehr als eine Folge am Release', kachel({ schedule: { firstEpisodeDate: TAG, episodeCount: 2 } }))
  pruefe('Serie nicht im Katalogabruf: unberührt', berichtigeEinzelkacheln([kachel()], new Map([[1, titel(12)]]), new Map()).length === 0)
}

console.log('\nStapel mit Folgenbereich in „gesehen bis“')
{
  const bereich = (extra: Partial<Release> = {}) => gezaehlt(kachel({ schedule: { firstEpisodeDate: TAG, firstEpisodeNumber: 1, episodeCount: 2 }, ...extra }))
  pruefe('Quintuplets-Specials: zwei Folgen mit Bereich zählen 1–2', gleich(bereich(), [1, 2]), bereich())
  pruefe('ohne genannten Bereich zählt ein Zweier-Stapel nicht', gezaehlt(kachel({ schedule: { firstEpisodeDate: TAG, episodeCount: 2 } })) === undefined)
  pruefe('geschätzte Folgenzahl: der Bereich zählt nicht', bereich({ schedule: { firstEpisodeDate: TAG, firstEpisodeNumber: 1, episodeCount: 2, episodeCountAssumed: true } }) === undefined)
  const plan = { firstEpisodeDate: TAG, firstEpisodeNumber: 13, episodeCount: 12 }
  pruefe('stapelFolgen: Stapel mit Startnummer nennt den Bereich, ein Wochentakt nicht', gleich(stapelFolgen('batch', plan), { episodeCount: 12, ersteFolge: 13 }) && gleich(stapelFolgen('weekly', plan), { episodeCount: 12 }))
  const felder = (schedule: Partial<Release['schedule']>, extra: Partial<Release> = {}) => {
    const e = expandEvents(kachel({ schedule: { firstEpisodeDate: TAG, ...schedule }, ...extra }))[0]!
    return [e.episode, e.episodeCount, e.ersteFolge]
  }
  pruefe('Termin: eine Folge mit Nummer trägt die Nummer', gleich(felder({ episodeCount: 1, firstEpisodeNumber: 137 }), [137, undefined, undefined]))
  pruefe('Termin: mehrere Folgen mit Nummer tragen den Bereich', gleich(felder({ episodeCount: 12, firstEpisodeNumber: 13 }), [undefined, 12, 13]))
  pruefe('Termin: ohne Nummer nur die Zahl', gleich(felder({ episodeCount: 12 }), [undefined, 12, undefined]))
  pruefe('Termin: Nummer ohne Zahl nennt keinen Bereich', gleich(felder({ firstEpisodeNumber: 13 }), [undefined, undefined, undefined]))
  pruefe('Termin: eine Disc nennt keinen Bereich', gleich(felder({ episodeCount: 12, firstEpisodeNumber: 13 }, { platform: 'disc', releaseType: 'disc' }), [undefined, 12, undefined]))
  pruefe('„im Angebot seit“ mit Bereich zählt nicht', bereich({ dateMeaning: 'available-from' }) === undefined)
  pruefe('durchlaufende Zählung: Bereich 13–24 mit Versatz 12 zählt 1–12', gleich(gezaehlteFolgen({ titleId: 1, date: TAG, platform: 'adn', releaseType: 'batch', episodeCount: 12, ersteFolge: 13, staffelVersatz: 12 }), [1, 12]))
}

console.log('\nWeltweiter Netflix-Start an einem Tag')
const baki = (extra: Partial<Release> = {}): Release =>
  ({ slug: 'anisearch-1-netflix', titleId: 1, name: 'Baki-Dou', platform: 'netflix', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: TAG, episodeCount: 13, lastEpisodeDate: TAG }, year: 2026, sources: ['https://www.anisearch.de/anime/1'], ...extra }) as Release
const bakiTitel = (erst: Partial<NonNullable<Title['deErstausgabe']>> = {}, jpEnd: string | undefined = TAG): Title => titel(13, { jpEnd, deErstausgabe: { von: TAG, publisher: 'Netflix, Inc.', synchro: true, ...erst } } as Partial<Title>)
{
  pruefe('Baki-Dou: ein Tag bei Netflix und im Original', weltstartAnEinemTag(baki(), bakiTitel()))
  pruefe('… damit die deutsche Erstausgabe', istErstausgabe(baki(), bakiTitel(), [baki()], new Set()))
  pruefe('… ein Ende am selben Tag ist kein Zeitraum', weltstartAnEinemTag(baki(), bakiTitel({ bis: TAG })))
  pruefe('Zeitraum bei aniSearch (The Ramparts of Ice): Wochentakt, nein', !weltstartAnEinemTag(baki(), bakiTitel({ bis: '2026-10-02' })))
  pruefe('Original lief länger: nein', !weltstartAnEinemTag(baki(), bakiTitel({}, '2026-10-02')))
  pruefe('Ende des Originals unbekannt: nein', !weltstartAnEinemTag(baki(), { ...bakiTitel(), jpEnd: undefined }))
  pruefe('fremder Verlag: nein', !weltstartAnEinemTag(baki(), bakiTitel({ publisher: 'Crunchyroll' })))
  pruefe('Disney als eigener Verlag: nein (Bleach „The Calamity“ begann nur mit Untertiteln)', !weltstartAnEinemTag(baki({ platform: 'disneyplus' }), bakiTitel({ publisher: 'The Walt Disney Company' })))
  pruefe('ohne Synchro-Kennzeichen keine Erstausgabe', !istErstausgabe(baki(), bakiTitel({ synchro: false }), [baki()], new Set()))

  const erst = baki({ erstausgabe: true })
  pruefe('erkannte Erstausgabe zählt alle Folgen', gleich(gezaehlt(erst), [1, 13]), gezaehlt(erst))
  pruefe('nur „im Angebot seit“ zählt nicht', gezaehlt(baki()) === undefined && istNurImAngebot(baki()))
  const zeitraum = baki({ erstausgabe: true, schedule: { firstEpisodeDate: TAG, episodeCount: 13, lastEpisodeDate: '2026-10-02' } })
  pruefe('Erstausgabe mit späterem Ende: nicht alle Folgen am ersten Tag', gezaehlt(zeitraum) === undefined && istNurImAngebot(zeitraum))
  pruefe('Erstausgabe ohne Ende am Release (Devil May Cry Staffel 2) zählt', gleich(gezaehlt(baki({ erstausgabe: true, schedule: { firstEpisodeDate: TAG, episodeCount: 8 } })), [1, 8]))

  const events: ReleaseEvent[] = []
  const neue = terminiereNeueReleases({ events, neue: [baki()], alle: [baki()], titles: new Map([[1, bakiTitel()]]), handNein: new Set() })
  pruefe('der Bauschritt der späten Termine schreibt die Katalog-Marke (abgeleitet, nicht belegt)', neue.length === 1 && events.length === 1 && events[0]!.katalog === 'abgeleitet' && events[0]!.erstausgabe === true, events)
}

console.log('\nZugang einer älteren deutschen Fassung')
{
  const auto = (extra: Partial<Release> = {}): Release => baki({ slug: 'auto-1-netflix', automatisch: true, dateMeaning: undefined, schedule: { firstEpisodeDate: '2026-08-20' }, ...extra })
  const alt = (erst: Partial<NonNullable<Title['deErstausgabe']>> = {}, episodes: number | undefined = 13): Title => titel(episodes, { deErstausgabe: { von: '2025-02-21', publisher: 'peppermint anime GmbH', synchro: true, ...erst } } as Partial<Title>)
  const r = auto()
  pruefe('The Dangers in My Heart Staffel 2: „im Angebot seit“', gleich(markiereZugangAlterFassung([r], new Map([[1, alt()]])), ['auto-1-netflix']) && r.dateMeaning === 'available-from', r)
  const imBau = auto()
  rolleTermineAusMitKomplettabwurf({ releases: [imBau], titles: new Map([[1, alt()]]) } as unknown as Parameters<typeof rolleTermineAusMitKomplettabwurf>[0], { rolle: (() => undefined) as never, handNein: () => new Set(), pruefungen: () => new Map(), tmdb: {} })
  pruefe('der Bauschritt vor den Terminen setzt es', imBau.dateMeaning === 'available-from', imBau)
  const nein = (name: string, rel: Release, t: Title | undefined) => pruefe(`bleibt Erscheinungsdatum: ${name}`, !istZugangAlterFassung(rel, t))
  nein('deutsche Fassung erst an diesem Tag', auto(), alt({ von: '2026-08-20' }))
  nein('Fassung läuft an diesem Tag noch', auto(), alt({ bis: '2026-08-20' }))
  pruefe('Fassung endete am Tag davor', istZugangAlterFassung(auto(), alt({ bis: '2026-08-19' })))
  nein('frühere Ausgabe nur mit Untertiteln', auto(), alt({ synchro: false }))
  nein('offene Reihe ohne Folgenzahl (One Piece)', auto(), { ...alt(), episodes: undefined })
  nein('Termin nennt seine Folgenzahl', auto({ schedule: { firstEpisodeDate: '2026-08-20', episodeCount: 13 } }), alt())
  nein('Handeintrag', auto({ automatisch: undefined }), alt())
  nein('Wochentakt', auto({ releaseType: 'weekly' }), alt())
  nein('Fernsehen', auto({ platform: 'tv' }), alt())
  nein('nur Untertitel oder offen', auto({ sprache: 'offen' }), alt())
  nein('Einzelwerk mit einer Folge (Angel’s Egg)', auto(), alt({}, 1))
  pruefe('zwei Folgen reichen', istZugangAlterFassung(auto(), alt({}, 2)))
  nein('ohne Titel', auto(), undefined)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
