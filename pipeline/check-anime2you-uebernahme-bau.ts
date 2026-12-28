/**
 * Zusicherungen zur Verdrahtung der Claude-Übernahme im Bau (Prüfer-Auflagen A3 und A5 zu PR 6049, 05.12.2026): `termineAusClaude` (bau/claude-termine.ts),
 * der Aufruf in `bau/08-news-tv.ts`, `autoReleaseFehler` in `bau/13-5-kerndateien.ts`, und das Verhalten über mehrere Bauläufe („Tag 2“).
 * Die Dateien kommen über eine ersetzte `lies`-Funktion, nicht von der Platte; `08` wird als Quelltext auf Reihenfolge und Weitergabe geprüft,
 * weil sein Lauf Dateien schreibt (`nicht-zugeordnet.json`, `nur-originalton`).
 */
import { readFileSync } from 'node:fs'
import type { readJson } from './lib/util.ts'
import type { Release, Title } from '../shared/types.ts'
import { claudeDiscDoppelteEntfernen, termineAusClaude } from './bau/claude-termine.ts'
import { autoReleaseFehler } from './bau/13-5-kerndateien.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/1077600/prosieben-maxx-weihnachten-2026-filme/'
const vorschlag = (titel: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel,
  zitat: `24. Dezember um 19:55 Uhr: »${titel}« Laufzeit: 134 Minuten Sprache: Deutsch`,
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
  warnungen: [],
  artikelId: '1077600',
  artikel: 'ProSieben MAXX zeigt Anime-Filme zu Weihnachten 2026',
  quelle: QUELLE,
  veroeffentlicht: '2026-11-27',
  gelesenAm: '2026-11-27',
  ...extra,
})
const film = (id: number, name: string): Title => ({ id, titleDe: name, format: 'MOVIE', jpYear: 1997 }) as Title
const mononoke = film(164, 'Prinzessin Mononoke')
const titles = new Map([[164, mononoke]])
/** Eine readJson-Ersatzfunktion: Schlüssel ist ein Teil des Pfads, sonst der Vorgabewert. */
const lies = (daten: Record<string, unknown>): typeof readJson => ((pfad: string, leer: unknown) => Object.entries(daten).find(([k]) => pfad.includes(k))?.[1] ?? leer) as typeof readJson
const bestand = (v: GespeicherterVorschlag[]) => ({ gelesen: {}, vorschlaege: v })
const EXTRAKTION = 'data/proposals/anime2you-extraktion.json'
/** Schlüssel der Ersatz-Leser (kein Dateizugriff): ein Namensteil des Pfads genügt, so nennt der Test keine Datenpfade (Wächter für Leser der Rohdateien). */
const DISC = 'disc-ausgaben'
const CARTOONS = 'cartoons'

console.log('\nBau: termineAusClaude liest Bestand, Disc-Index, Cartoons und gibt Termine samt Verlusten zurück')
const eins = termineAusClaude(titles, [], lies({ [EXTRAKTION]: bestand([vorschlag('Prinzessin Mononoke'), vorschlag('Unbekannter Film')]) }))
pruefe('der Titel des Bestands wird Termin', eins.releases.length === 1 && eins.releases[0]!.titleId === 164 && eins.releases[0]!.automatisch === true, eins.releases)
pruefe('der Titel ohne Bestand ist ein Verlust in nicht-zugeordnet (Quelle „Claude-Lesung“, Grund mit Verlustart, Tag, Artikeladresse)', eins.nichtZugeordnet.length === 1 && eins.nichtZugeordnet[0]!.quelle === 'Claude-Lesung' && eins.nichtZugeordnet[0]!.grund!.startsWith('ohneTitel:') && eins.nichtZugeordnet[0]!.tag === '2026-12-24' && eins.nichtZugeordnet[0]!.artikel === QUELLE, eins.nichtZugeordnet)
const handDa = { slug: 'hand-mononoke', titleId: 164, name: 'Prinzessin Mononoke', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', schedule: { firstEpisodeDate: '2026-12-24' }, year: 2026, sources: ['https://x/'] } as Release
pruefe('ein vorhandener Handeintrag desselben Wegs und Tags wird berücksichtigt: kein zweiter Termin', termineAusClaude(titles, [handDa], lies({ [EXTRAKTION]: bestand([vorschlag('Prinzessin Mononoke')]) })).releases.length === 0)
const ohneDatei = termineAusClaude(titles, [], lies({}))
pruefe('fehlt der Bestand ganz, kommt nichts und es wird nicht geworfen', ohneDatei.releases.length === 0 && ohneDatei.nichtZugeordnet.length === 0)
const disc = vorschlag('Prinzessin Mononoke', { plattform: 'disc', sender: null, sprache: 'unklar', zitat: 'Prinzessin Mononoke (Komplettbox) 24.12. Blu-ray', uhrzeit: null })
const arte = { id: 110547, titleDe: 'Arte', format: 'TV', jpYear: 2020 } as Title
const stratos = { id: 9041, titleDe: 'Infinite Stratos', format: 'TV', jpYear: 2011 } as Title
const discTitel = new Map([[164, mononoke], [110547, arte], [9041, stratos]])
const discLesung = (titel: string, id: string): GespeicherterVorschlag => vorschlag(titel, { plattform: 'disc', sender: null, sprache: 'unklar', zitat: `${titel} (Komplettbox) 29.01. Blu-ray`, uhrzeit: null, datum: '2027-01-29', anbieter: 'polyband', artikelId: id, quelle: `https://www.anime2you.de/news/${id}/disc-neuheiten/` })
const arteLesung = discLesung('Arte', '1076257')
const stratosLesung = discLesung('Infinite Stratos', '1076258')
const discIndex = { '110547': [{ datum: '2027-01-29' }], '9041': [{ datum: '2027-01-29' }] }
/* Fall 06.12.2026: der aniSearch-Index führte den Tag ab einem späteren Bau, danach fielen beide Termine aus releases.json (Arte, Infinite Stratos). Der Index ist kein Termin des Kalenders. */
const mitIndex = termineAusClaude(discTitel, [], lies({ [EXTRAKTION]: bestand([arteLesung, stratosLesung]), [DISC]: discIndex }))
const ohneIndex = termineAusClaude(discTitel, [], lies({ [EXTRAKTION]: bestand([arteLesung, stratosLesung]) }))
pruefe('ein belegter Disc-Termin bleibt, auch wenn der Disc-Index (aniSearch) denselben Tag später führt: Arte und Infinite Stratos', mitIndex.releases.map((r) => `${r.titleId}|${r.schedule.firstEpisodeDate}`).sort().join() === '110547|2027-01-29,9041|2027-01-29', mitIndex.releases)
pruefe('mit und ohne Disc-Index entstehen dieselben Termine, jeder mit Artikeladresse als Quelle', JSON.stringify(mitIndex.releases) === JSON.stringify(ohneIndex.releases) && mitIndex.releases.every((r) => r.sources?.some((s) => s.includes('anime2you.de/news/'))))
const discDa = (id: number, name: string, tag = '2027-01-29') => ({ slug: `auto-${id}-disc`, titleId: id, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2027, automatisch: true, sources: ['https://x/'] }) as Release
const schonDa = termineAusClaude(discTitel, [discDa(110547, 'Arte'), discDa(9041, 'Infinite Stratos')], lies({ [EXTRAKTION]: bestand([arteLesung, stratosLesung]), [DISC]: discIndex }))
pruefe('steht der Disc-Termin desselben Tags schon als Termin im Kalender, wird er nicht doppelt: Arte und Infinite Stratos', schonDa.releases.length === 0 && schonDa.nichtZugeordnet.length === 0, schonDa)
const andererTag = termineAusClaude(discTitel, [discDa(110547, 'Arte', '2027-01-22'), discDa(9041, 'Infinite Stratos', '2027-01-22')], lies({ [EXTRAKTION]: bestand([arteLesung, stratosLesung]) }))
pruefe('ein Disc-Termin an anderem Tag desselben Titels (Verschiebung, Nachauflage) hindert die Lesung nicht: Arte und Infinite Stratos', andererTag.releases.length === 2, andererTag.releases)
pruefe('ohne diesen Eintrag im Index wird sie Termin', termineAusClaude(titles, [], lies({ [EXTRAKTION]: bestand([disc]) })).releases.length === 1)
const cartoon = { '-9': { id: -9, tmdbId: 9, titleDe: 'Cartoon Film', titleEn: 'Cartoon Film', jahr: 2026, start: '2026-01-01', episodes: 1, genres: [], anbieterDe: [] } }
pruefe('Cartoons der Cartoon-Datei werden übergeben: der Namenstreffer ist gefunden (Verlust tvSerie, nicht ohneTitel)', termineAusClaude(new Map(), [], lies({ [EXTRAKTION]: bestand([vorschlag('Cartoon Film')]), [CARTOONS]: cartoon })).nichtZugeordnet[0]?.grund?.startsWith('tvSerie') === true)

console.log('\nBau: autoReleaseFehler liest die Claude-Lesungen als Quelle (13-5)')
const heidi = vorschlag('Heidi', { plattform: 'primevideo', sender: null, uhrzeit: null, zitat: '»Heidi« Verfügbar ab: 15. Dezember 2026', datum: '2026-12-15', quelle: 'https://www.anime2you.de/news/1077491/klassiker/' })
const heidiTermin = { slug: 'auto-a2y-2225-primevideo', titleId: 2225, name: 'Heidi', platform: 'primevideo', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-12-15' }, year: 2026, automatisch: true, sources: [heidi.quelle] } as Release
pruefe('Lesung mit deutscher Fassung: kein Fehler', autoReleaseFehler([heidiTermin], lies({ [EXTRAKTION]: bestand([heidi]) })).length === 0)
pruefe('Lesung nur mit Originalton und Termin ohne Kennzeichnung: Fehler, der Bau bräche ab', autoReleaseFehler([heidiTermin], lies({ [EXTRAKTION]: bestand([{ ...heidi, sprache: 'omu' }]) })).length === 1)
pruefe('ohne den Bestand der Claude-Lesungen kennt die Prüfung die Quelle nicht (kein Fehler, kein Wurf)', autoReleaseFehler([heidiTermin], lies({})).length === 0)

console.log('\nBau: Aufruf in 08-news-tv.ts (Quelltext)')
const quelle08 = readFileSync(new URL('./bau/08-news-tv.ts', import.meta.url), 'utf8')
const stelle = (s: string): number => quelle08.indexOf(s)
pruefe('der Aufruf steht hinter den Feed-Meldungen und vor den Eigenen Titeln', stelle('releases.push(...ausMeldungen)') >= 0 && stelle('termineAusClaude(titles, releases)') > stelle('releases.push(...ausMeldungen)') && stelle('termineAusClaude(titles, releases)') < stelle('termineAusEigenen(ladeEigeneTitel(), releases)'))
pruefe('die Termine werden in `releases` aufgenommen', quelle08.includes('releases.push(...ausClaude.releases)'))
pruefe('die Verluste gehen an schreibeUnzugeordnet', quelle08.includes('schreibeUnzugeordnet(sammelV, ausMeldungen, abgedeckt, verluste, [...ausClaude.nichtZugeordnet, ...discsAbschliessen(releases, titles, undefined, undefined, claudeDoppelt), ...listenOffen, ...staffelUnklarMelden(rohVorschlaege.proposals ?? [])])'))
pruefe('die Disc-Termine ohne Produktseite werden erst nach dem Entfernen der Doppelten zurückgehalten', stelle('discsAbschliessen(releases, titles, undefined, undefined, claudeDoppelt)') > stelle('claudeDiscDoppelteEntfernen(releases)'))
pruefe('der Nachlauf steht hinter den Disc-Schritten (Verschiebungen, aniSearch-Datum): erst dann tragen die Handeinträge ihren Tag', stelle('claudeDiscDoppelteEntfernen(releases)') > stelle('aniSearchDatumAnwenden(releases') && stelle('aniSearchDatumAnwenden(releases') > stelle('verschiebungenAnwenden(releases') && stelle('verschiebungenAnwenden(releases') > stelle('termineAusClaude(titles, releases)'))

console.log('\nBau: claudeDiscDoppelteEntfernen (Nachlauf nach den Disc-Schritten, N-169)')
const discTermin = (slug: string, titleId: number, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug, titleId, name: `Titel ${titleId}`, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2026, sources: ['https://x/'], ...extra }) as Release
const nachlauf = (rs: Release[]) => ({ entfernt: claudeDiscDoppelteEntfernen(rs).map((r) => r.slug), bleibt: rs.map((r) => r.slug) })
const gleich = nachlauf([discTermin('bocchi-vol1', 7, '2026-12-18'), discTermin('auto-a2y-7-disc-2026-12-18', 7, '2026-12-18'), discTermin('bocchi-vol2', 7, '2027-01-15')])
pruefe('Handeintrag und Lesung am selben Tag: die Lesung entfällt, der Handeintrag und der andere Band bleiben', gleich.entfernt.join() === 'auto-a2y-7-disc-2026-12-18' && gleich.bleibt.join() === 'bocchi-vol1,bocchi-vol2', gleich)
const mehrere = nachlauf([discTermin('auto-a2y-7-disc-2026-12-18', 7, '2026-12-18'), discTermin('bocchi-vol1', 7, '2026-12-18'), discTermin('bocchi-vol2', 7, '2027-01-15'), discTermin('hand-9', 9, '2026-11-20'), discTermin('auto-a2y-9-disc-2026-11-20', 9, '2026-11-20')])
pruefe('Lesung an erster und an letzter Stelle der Liste: beide entfallen, genau diese zwei', mehrere.entfernt.join() === 'auto-a2y-9-disc-2026-11-20,auto-a2y-7-disc-2026-12-18' && mehrere.bleibt.join() === 'bocchi-vol1,bocchi-vol2,hand-9', mehrere)
const anderer = nachlauf([discTermin('sakamoto-vol1', 8, '2026-12-18'), discTermin('auto-a2y-8-disc-2026-12-11', 8, '2026-12-11')])
pruefe('anderer Tag: beide bleiben (zwei Quellen, zwei Tage, nichts ohne Beleg gestrichen)', anderer.entfernt.length === 0 && anderer.bleibt.length === 2, anderer)
const fremderTitel = nachlauf([discTermin('hand-9', 9, '2026-12-18'), discTermin('auto-a2y-10-disc-2026-12-18', 10, '2026-12-18')])
pruefe('gleicher Tag bei anderem Titel: beide bleiben', fremderTitel.entfernt.length === 0, fremderTitel)
const andereArt = nachlauf([discTermin('hand-tv', 7, '2026-12-18', { platform: 'tv', releaseType: 'movie' }), discTermin('auto-a2y-7-disc-2026-12-18', 7, '2026-12-18')])
pruefe('gleicher Tag, aber der andere Eintrag ist keine Disc: die Lesung bleibt', andereArt.entfernt.length === 0, andereArt)
const zweiLesungen = nachlauf([discTermin('auto-a2y-7-disc-2026-12-18', 7, '2026-12-18'), discTermin('auto-a2y-7-disc-2026-12-18-2', 7, '2026-12-18')])
pruefe('zwei Lesungen am selben Tag ohne Handeintrag: keine entfällt (beide Claude, nichts belegt den Handeintrag)', zweiLesungen.entfernt.length === 0, zweiLesungen)
const zweiHand = nachlauf([discTermin('hand-vol1', 7, '2026-12-18'), discTermin('hand-vol2', 7, '2026-12-18')])
pruefe('zwei Handeinträge desselben Titels am selben Tag (zwei Bände): keiner entfällt, nur Lesungen werden entfernt', zweiHand.entfernt.length === 0, zweiHand)
const feedTermin = nachlauf([discTermin('auto-7-disc', 7, '2026-12-18'), discTermin('auto-a2y-7-disc-2026-12-18', 7, '2026-12-18')])
pruefe('ein Feed-Termin (auto-<Zahl>-disc) am selben Tag zählt wie ein Handeintrag', feedTermin.entfernt.join() === 'auto-a2y-7-disc-2026-12-18', feedTermin)

console.log('\nFolgeläufe („Tag 2“): der Bau rechnet bei jedem Lauf neu')
const lauf = (v: GespeicherterVorschlag[], vorhanden: Release[] = [], hoechstens?: number) => uebernahmeAus({ vorschlaege: v, titel: [mononoke], vorhanden, heute: '2026-12-05', hoechstens })
const a = lauf([vorschlag('Prinzessin Mononoke')])
const b = lauf([vorschlag('Prinzessin Mononoke')])
pruefe('gleiche Eingabe, gleiches Ergebnis (gleicher Slug, gleicher Tag): die Adresse /r/<slug>/ bleibt', JSON.stringify(a.releases) === JSON.stringify(b.releases) && a.releases[0]!.slug === 'auto-a2y-164-tv-prosieben-maxx')
const spaeter = lauf([vorschlag('Prinzessin Mononoke')], [{ ...a.releases[0]!, slug: 'prinzessin-mononoke-prosieben-maxx', automatisch: undefined, sources: ['https://x/'] } as Release])
pruefe('zieht ein Handeintrag den Termin später nach, entsteht der automatische nicht mehr (Handeintrag gewinnt)', spaeter.releases.length === 0 && spaeter.gezaehlt.schonBelegt === 1, spaeter.gezaehlt)
const spaeterAnders = lauf([vorschlag('Prinzessin Mononoke')], [{ ...a.releases[0]!, slug: 'hand', automatisch: undefined, sources: ['https://x/'], schedule: { firstEpisodeDate: '2026-12-26' } } as Release])
pruefe('zieht der Handeintrag mit anderem Tag nach, steht der Konflikt als Verlust „handGewinnt“ in der Liste', spaeterAnders.releases.length === 0 && spaeterAnders.verluste[0]?.grund === 'handGewinnt')
const feedZuerst = lauf([vorschlag('Prinzessin Mononoke')], [{ ...a.releases[0]!, slug: 'auto-164-tv-feed' } as Release])
pruefe('zieht der Feed den Termin nach (automatisch, anderer Slug), wird er nicht doppelt', feedZuerst.releases.length === 0)
const viele = ['Film A', 'Film B', 'Film C'].map((t, i) => vorschlag(t, { veroeffentlicht: `2026-11-2${i + 1}`, artikelId: `100${i}`, quelle: `https://www.anime2you.de/news/100${i}/x/` }))
const gedeckelt = uebernahmeAus({ vorschlaege: viele, titel: viele.map((v, i) => film(300 + i, v.titel)), vorhanden: [], heute: '2026-12-05', hoechstens: 2 })
pruefe('Riegel: es bleiben die Termine der neuesten Artikel, der älteste Artikel fällt heraus und steht als Verlust „riegel“', gedeckelt.releases.map((r) => r.name).join() === 'Film C,Film B' && gedeckelt.verluste.length === 1 && gedeckelt.verluste[0]!.grund === 'riegel' && gedeckelt.verluste[0]!.v.titel === 'Film A', gedeckelt.releases.map((r) => r.name))
const mehr = uebernahmeAus({ vorschlaege: [...viele, vorschlag('Film D', { veroeffentlicht: '2026-11-30', artikelId: '1009', quelle: 'https://www.anime2you.de/news/1009/x/' })], titel: ['A', 'B', 'C', 'D'].map((t, i) => film(300 + i, `Film ${t}`)), vorhanden: [], heute: '2026-12-05', hoechstens: 2 })
pruefe('Folgelauf mit neuerem Artikel: ein früher übernommener Termin kann vom Riegel verdrängt werden und steht dann als Verlust (bekanntes Verhalten, im Log sichtbar)', mehr.releases.map((r) => r.name).join() === 'Film D,Film C' && mehr.verluste.some((x) => x.v.titel === 'Film B' && x.grund === 'riegel'), mehr.releases.map((r) => r.name))

console.log('\nRiegel im Bau (N147, 27.12.2026): 65 Lesungen des Bestands sind kein Ausreißer')
const riegelBau = (n: number): { termine: number; warnungen: string[] } => {
  const namen = Array.from({ length: n }, (_, i) => `Film Nummer ${i + 1000}`)
  const warnungen: string[] = []
  const bisher = console.warn
  console.warn = (...teile: unknown[]) => void warnungen.push(teile.join(' '))
  try {
    const erg = termineAusClaude(new Map(namen.map((t, i) => [900000 + i, film(900000 + i, t)])), [], lies({ [EXTRAKTION]: bestand(namen.map((t) => vorschlag(t))) }))
    return { termine: erg.releases.length, warnungen: warnungen.filter((w) => w.includes('am Riegel gestrichen')) }
  } finally {
    console.warn = bisher
  }
}
const ueblich = riegelBau(65)
pruefe('65 Termine kommen alle durch, ohne Warnung (die alte Grenze 60 strich fünf)', ueblich.termine === 65 && ueblich.warnungen.length === 0, ueblich)
const flut = riegelBau(122)
pruefe('122 Termine: 120 bleiben, die Warnung nennt die zwei gestrichenen', flut.termine === 120 && flut.warnungen.length === 1 && flut.warnungen[0]!.includes('2 Termine') && flut.warnungen[0]!.includes('höchstens 120'), flut)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAnime2You-Übernahme im Bau: alle Zusicherungen erfüllt')
