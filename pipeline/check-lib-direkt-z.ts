/**
 * Direkte Tests für zehn Einzelfunktionen der Synchro-Belege, der Prüfung und der Wege (Ratsche `tools/shared-ungetestet.mjs`, Teil Z):
 * `vorschlagSchluessel` (synchro-ankuendigungen), `plattformGebunden` (synchro-beleg-auswahl), `synchroBeleg` (synchro-widerspruch),
 * `deutschlandBezug` (sprachbefund), `urteilAmWeg` (weg-aus-beleg), `gnKennung` (telekom-annahme), `ablageDeckt` (prime-seite-ohne-weg),
 * `alleTermineGekennzeichnet` (pruefung) und aus `shared/` `ankuendigungOffenZeile` (ankuendigung) und `neueFaelle` (ausbleiben-protokoll).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder,
 * Grenzen von beiden Seiten. Kein Netz, kein `public/data`: nichts wird gelesen, die Wegwerf-Wurzel (`AK_ROOT`) liegt nur unter `os.tmpdir()`.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
type Ankuendigung = NonNullable<Title['ankuendigung']>
import type { ZielStand } from '../shared/ausbleiben-messen.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { SynchroBelege } from './lib/synchro-widerspruch.ts'
import type { TitelMitWegen, ZugeordneteMeldung } from './lib/prime-seite-ohne-weg.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-z-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { vorschlagSchluessel } = await import('./lib/synchro-ankuendigungen.ts')
const { plattformGebunden } = await import('./lib/synchro-beleg-auswahl.ts')
const { synchroBeleg } = await import('./lib/synchro-widerspruch.ts')
const { deutschlandBezug } = await import('./lib/sprachbefund.ts')
const { urteilAmWeg } = await import('./lib/weg-aus-beleg.ts')
const { gnKennung } = await import('./lib/telekom-annahme.ts')
const { ablageDeckt } = await import('./lib/prime-seite-ohne-weg.ts')
const { alleTermineGekennzeichnet } = await import('./lib/pruefung.ts')
const { ankuendigungOffenZeile } = await import('../shared/ankuendigung.ts')
const { neueFaelle } = await import('../shared/ausbleiben-protokoll.ts')

// ---------- synchro-ankuendigungen: vorschlagSchluessel ----------
function pruefeVorschlagSchluessel(): void {
  gleich('vorschlagSchluessel: Quelle, senkrechter Strich, Titel', vorschlagSchluessel({ quelle: 'https://www.anime2you.de/a', titel: 'Petals of Reincarnation' }), 'https://www.anime2you.de/a|Petals of Reincarnation')
  gleich('vorschlagSchluessel: anderer Artikel, anderer Titel', vorschlagSchluessel({ quelle: 'https://www.anime2you.de/b', titel: 'Beerus' }), 'https://www.anime2you.de/b|Beerus')
  pruefe('vorschlagSchluessel: Quelle und Titel vertauscht gibt einen anderen Schlüssel', vorschlagSchluessel({ quelle: 'x', titel: 'y' }) !== vorschlagSchluessel({ quelle: 'y', titel: 'x' }))
  gleich('vorschlagSchluessel: derselbe Artikel mit zwei Titeln gibt zwei Schlüssel', [
    vorschlagSchluessel({ quelle: 'q', titel: 'A' }),
    vorschlagSchluessel({ quelle: 'q', titel: 'B' }),
  ], ['q|A', 'q|B'])
}

// ---------- synchro-beleg-auswahl: plattformGebunden ----------
type Gebunden = Parameters<typeof plattformGebunden>[0]
const vorschlag = (plattform: string, zitat: string, artikel: string): Gebunden => ({ plattform, zitat, artikel }) as unknown as Gebunden

function pruefePlattformGebunden(): void {
  gleich('plattformGebunden: Zitat nennt genau die Plattform des Vorschlags → ja', plattformGebunden(vorschlag('crunchyroll', 'Die Serie läuft bei Crunchyroll auf Deutsch.', 'Neue Serie')), true)
  gleich('plattformGebunden: Zitat nennt genau eine andere Plattform → nein', plattformGebunden(vorschlag('netflix', 'Die Serie läuft bei Crunchyroll auf Deutsch.', 'Neue Serie')), false)
  gleich('plattformGebunden: Zitat nennt eine Plattform, der Artikeltitel eine andere → das Zitat entscheidet, auch gegen den Titel', [
    plattformGebunden(vorschlag('crunchyroll', 'Läuft bei Netflix.', 'Jetzt bei Crunchyroll')),
    plattformGebunden(vorschlag('netflix', 'Läuft bei Netflix.', 'Jetzt bei Crunchyroll')),
  ], [false, true])
  gleich('plattformGebunden: Zitat nennt zwei Plattformen, der Artikeltitel genau eine → Titel entscheidet', [
    plattformGebunden(vorschlag('crunchyroll', 'Stream: Prime Video, Crunchyroll', 'Synchro bei Crunchyroll gestartet')),
    plattformGebunden(vorschlag('primevideo', 'Stream: Prime Video, Crunchyroll', 'Synchro bei Crunchyroll gestartet')),
  ], [true, false])
  gleich('plattformGebunden: Zitat nennt zwei Plattformen, der Artikeltitel nur die später gelistete (Prime Video) → Titel entscheidet, nicht die erste im Zitat', [
    plattformGebunden(vorschlag('primevideo', 'Stream: Prime Video, Crunchyroll', 'Synchro bei Prime Video gestartet')),
    plattformGebunden(vorschlag('crunchyroll', 'Stream: Prime Video, Crunchyroll', 'Synchro bei Prime Video gestartet')),
  ], [true, false])
  gleich('plattformGebunden: Zitat nennt keine Plattform, der Artikeltitel genau eine → Titel entscheidet', [
    plattformGebunden(vorschlag('adn', 'Die deutsche Fassung erscheint im Januar.', 'ADN zeigt die Serie')),
    plattformGebunden(vorschlag('joyn', 'Die deutsche Fassung erscheint im Januar.', 'ADN zeigt die Serie')),
  ], [true, false])
  gleich('plattformGebunden: weder Zitat noch Artikeltitel nennen eine Plattform → nein', plattformGebunden(vorschlag('crunchyroll', 'Die deutsche Fassung erscheint im Januar.', 'Neue Serie')), false)
  gleich('plattformGebunden: Zitat ohne Plattform, Artikeltitel mit zwei → mehrdeutig, nein', [
    plattformGebunden(vorschlag('crunchyroll', 'Die deutsche Fassung erscheint.', 'Crunchyroll und Netflix zeigen die Serie')),
    plattformGebunden(vorschlag('netflix', 'Die deutsche Fassung erscheint.', 'Crunchyroll und Netflix zeigen die Serie')),
  ], [false, false])
  gleich('plattformGebunden: Zitat mit zwei Plattformen und Artikeltitel ohne → nein', plattformGebunden(vorschlag('netflix', 'Netflix und Crunchyroll', 'Neue Serie')), false)
  gleich('plattformGebunden: Namensvariante „Amazon Prime“ im Zitat gilt für primevideo, „Sky“ für wow', [
    plattformGebunden(vorschlag('primevideo', 'Ab Dezember bei Amazon Prime.', 'Neue Serie')),
    plattformGebunden(vorschlag('wow', 'Ab Dezember bei Sky.', 'Neue Serie')),
  ], [true, true])
}

// ---------- synchro-widerspruch: synchroBeleg ----------
const belege = (nachAnisearch: Record<string, string>, nachTitel: Record<string, string>, handJa: number[]): SynchroBelege => ({ nachAnisearch, nachTitel, handJa: new Set(handJa) })

function pruefeSynchroBeleg(): void {
  gleich('synchroBeleg: Marke „d“ nach Titel-Kennung → Grund mit der Marke', synchroBeleg({ id: 10, anisearchId: undefined }, belege({}, { '10': 'd' }, [])), 'aniSearch-Marke „d“')
  gleich('synchroBeleg: Marke „c“ (abgebrochen, teilweise vertont) zählt ebenso', synchroBeleg({ id: 11, anisearchId: undefined }, belege({}, { '11': 'c' }, [])), 'aniSearch-Marke „c“')
  gleich('synchroBeleg: Marke „p“ (geplant) belegt noch nichts', synchroBeleg({ id: 12, anisearchId: undefined }, belege({}, { '12': 'p' }, [])), undefined)
  gleich('synchroBeleg: Marke „n“ belegt nichts', synchroBeleg({ id: 13, anisearchId: undefined }, belege({}, { '13': 'n' }, [])), undefined)
  gleich('synchroBeleg: ohne Titel-Marke gilt die Marke zur aniSearch-Kennung', synchroBeleg({ id: 14, anisearchId: 5000 }, belege({ '5000': 'd' }, {}, [])), 'aniSearch-Marke „d“')
  gleich('synchroBeleg: die aniSearch-Kennung wird nur bei gesetzter Kennung gelesen (Schlüssel „undefined“ trifft nie)', synchroBeleg({ id: 15, anisearchId: undefined }, belege({ undefined: 'd' }, {}, [])), undefined)
  gleich('synchroBeleg: eine Titel-Marke geht der aniSearch-Marke vor, auch wenn sie nichts belegt', synchroBeleg({ id: 16, anisearchId: 5001 }, belege({ '5001': 'd' }, { '16': 'p' }, [])), undefined)
  gleich('synchroBeleg: eine fremde Titel-Kennung in nachTitel trifft nicht', synchroBeleg({ id: 17, anisearchId: undefined }, belege({}, { '170': 'd' }, [])), undefined)
  gleich('synchroBeleg: Handbeleg dub true ohne Marke → Grund Handbeleg', synchroBeleg({ id: 18, anisearchId: undefined }, belege({}, {}, [18])), 'Handbeleg dub: true')
  gleich('synchroBeleg: Handbeleg bei anderer Kennung trifft nicht', synchroBeleg({ id: 19, anisearchId: undefined }, belege({}, {}, [18, 20])), undefined)
  gleich('synchroBeleg: Marke vor Handbeleg, wenn beide da sind', synchroBeleg({ id: 21, anisearchId: undefined }, belege({}, { '21': 'd' }, [21])), 'aniSearch-Marke „d“')
  gleich('synchroBeleg: Marke „p“ und Handbeleg → der Handbeleg gilt', synchroBeleg({ id: 22, anisearchId: undefined }, belege({}, { '22': 'p' }, [22])), 'Handbeleg dub: true')
  gleich('synchroBeleg: gar kein Beleg', synchroBeleg({ id: 23, anisearchId: 5002 }, belege({}, {}, [])), undefined)
}

// ---------- sprachbefund: deutschlandBezug ----------
const NEUTRAL = 'Neuer Trailer zum Film aus Japan'

function pruefeDeutschlandBezug(): void {
  gleich('deutschlandBezug: ein Befund über „unklar“ genügt, auch bei neutralem Text', (['ja', 'nein', 'offen'] as const).map((b) => deutschlandBezug(NEUTRAL, b)), [true, true, true])
  gleich('deutschlandBezug: „unklar“ und neutraler Text → kein Bezug', deutschlandBezug(NEUTRAL, 'unklar'), false)
  gleich('deutschlandBezug: leerer Text und „unklar“ → kein Bezug', deutschlandBezug('', 'unklar'), false)
  const treffer: [string, string][] = [
    ['prosieben', 'Läuft jetzt bei ProSieben'],
    ['rtl zwei', 'Zu sehen bei RTL Zwei'],
    ['toggo', 'Zu sehen bei Toggo'],
    ['sky', 'Zu sehen bei Sky'],
    ['free-tv', 'Die Free-TV-Premiere steht fest'],
    ['pay-tv', 'Die Pay-TV-Premiere steht fest'],
    ['fernseh', 'Im Fernsehen zu sehen'],
    ['tv-guide', 'Im TV-Guide vermerkt'],
    ['paramount+', 'Neu bei Paramount+'],
    ['deutschland', 'Start in Deutschland'],
    ['deutsche kinos', 'Der Film startet in deutschen Kinos'],
    ['deutsche kino', 'Im deutschen Kino'],
    ['deutsche synchro', 'Mit deutscher Synchro'],
    ['deutsche sprach', 'In deutscher Sprachfassung'],
    ['deutsche fassung', 'Die deutsche Fassung folgt'],
    ['auf deutsch', 'Alles auf Deutsch'],
    ['polyband', 'Lizenz bei Polyband'],
    ['peppermint', 'Lizenz bei Peppermint'],
    ['animoon', 'Lizenz bei Animoon'],
    ['kazé', 'Lizenz bei Kazé'],
    ['akiba', 'Lizenz bei Akiba'],
  ]
  for (const [muster, text] of treffer) gleich(`deutschlandBezug: „unklar“, aber der Text trägt „${muster}“ → Bezug`, deutschlandBezug(text, 'unklar'), true)
  gleich('deutschlandBezug: „sky“ nur als Wort („Skyline“ zählt nicht)', [deutschlandBezug('Die Skyline von Tokio', 'unklar'), deutschlandBezug('Läuft bei Sky', 'unklar')], [false, true])
  gleich('deutschlandBezug: „RTL“ allein und „deutsche“ ohne Zusatz zählen nicht', [deutschlandBezug('Gezeigt von RTL', 'unklar'), deutschlandBezug('Ein deutsche Idee', 'unklar')], [false, false])
  gleich('deutschlandBezug: Groß- und Kleinschreibung gilt nicht', deutschlandBezug('PROSIEBEN zeigt es', 'unklar'), true)
}

// ---------- weg-aus-beleg: urteilAmWeg ----------
const check = (extra: Partial<DubCheck>): DubCheck => ({ anilistId: 1, platform: 'primevideo', ...extra }) as DubCheck

function pruefeUrteilAmWeg(): void {
  const ohne = urteilAmWeg(check({ dub: true }))
  gleich('urteilAmWeg: nur Urteil ja, keine Bereiche → ohne Schlüssel dubRanges', [ohne, 'dubRanges' in ohne], [{ dub: true }, false])
  const nein = urteilAmWeg(check({ dub: false }))
  gleich('urteilAmWeg: Urteil nein', [nein, 'dubRanges' in nein], [{ dub: false }, false])
  const leer = urteilAmWeg(check({ dub: true, dubRanges: [] }))
  gleich('urteilAmWeg: eine leere Bereichsliste gilt als keine (Weg gilt für alle Folgen)', [leer, 'dubRanges' in leer], [{ dub: true }, false])
  gleich('urteilAmWeg: ein Bereich', urteilAmWeg(check({ dub: true, dubRanges: [{ from: 1, to: 19, dub: true }] })), { dub: true, dubRanges: [{ from: 1, to: 19, dub: true }] })
  gleich('urteilAmWeg: zwei Bereiche in Reihenfolge, auch mit Nein-Bereich', urteilAmWeg(check({ dub: true, dubRanges: [{ from: 1, to: 19, dub: true }, { from: 20, to: 24, dub: false }] })), {
    dub: true,
    dubRanges: [{ from: 1, to: 19, dub: true }, { from: 20, to: 24, dub: false }],
  })
  gleich('urteilAmWeg: nur von, bis und dub wandern an den Weg, die Prüf-Liste „checked“ nicht', urteilAmWeg(check({ dub: true, dubRanges: [{ from: 1, to: 3, dub: true, checked: [1, 2, 3] }] })), { dub: true, dubRanges: [{ from: 1, to: 3, dub: true }] })
  const kopie = [{ from: 1, to: 3, dub: true }]
  const aus = urteilAmWeg(check({ dub: true, dubRanges: kopie }))
  pruefe('urteilAmWeg: die Bereiche sind Kopien, nicht dieselben Objekte', aus.dubRanges?.[0] !== kopie[0] && aus.dubRanges !== kopie)
  gleich('urteilAmWeg: ohne Urteil (dub fehlt) aber mit Bereichen → Bereiche bleiben, dub undefined', [urteilAmWeg(check({ dubRanges: [{ from: 2, to: 4, dub: false }] })).dubRanges, urteilAmWeg(check({})).dub], [[{ from: 2, to: 4, dub: false }], undefined])
}

// ---------- telekom-annahme: gnKennung ----------
function pruefeGnKennung(): void {
  gleich('gnKennung: MagentaTV-Adresse mit Kennung', gnKennung('https://web.magenta.tv/filme/GN_ABC_123'), 'GN_ABC_123')
  gleich('gnKennung: Videoload-Adresse mit Kennung', gnKennung('https://www.videoload.de/film/GN_X9'), 'GN_X9')
  gleich('gnKennung: Kleinschreibung in der Adresse → groß zurück', gnKennung('https://web.magenta.tv/filme/gn_ab_12'), 'GN_AB_12')
  gleich('gnKennung: der Lauf endet am ersten Zeichen außer Großbuchstabe, Ziffer, Unterstrich', gnKennung('https://web.magenta.tv/filme/GN_AB-C?x=1'), 'GN_AB')
  gleich('gnKennung: Kennung mitten im Pfad', gnKennung('https://web.magenta.tv/filme/GN_77/details'), 'GN_77')
  gleich('gnKennung: gleiche Kennung bei Magenta und Videoload ist gleich', gnKennung('https://web.magenta.tv/filme/GN_55') === gnKennung('https://www.videoload.de/film/GN_55'), true)
  gleich('gnKennung: fremder Anbieter trägt keine Telekom-Kennung', gnKennung('https://www.amazon.de/dp/GN_ABC/GN_ABC'), undefined)
  gleich('gnKennung: Telekom-Adresse ohne Kennung', gnKennung('https://web.magenta.tv/filme/der-film'), undefined)
  gleich('gnKennung: Telekom-Adresse mit „GN_“ ohne vorangehenden Schrägstrich', gnKennung('https://web.magenta.tv/filme?id=GN_QQ'), undefined)
  gleich('gnKennung: leere Adresse', gnKennung(''), undefined)
}

// ---------- prime-seite-ohne-weg: ablageDeckt ----------
const ASIN = 'B0AAAAAAA1'
const prime = (extra: Record<string, unknown>) => ({ platform: 'primevideo', url: `https://www.amazon.de/dp/${ASIN}`, ...extra })
const titelMit = (...streams: Record<string, unknown>[]): TitelMitWegen => ({ id: 1, streams }) as unknown as TitelMitWegen
const meldung = (folgen: ZugeordneteMeldung['folgen']): ZugeordneteMeldung => ({ titleId: 1, plattform: 'primevideo', folgen })
const deutsch = (unsere: number | null) => ({ unsere, sprachen: ['Deutsch', 'Japanisch'] })

function pruefeAblageDeckt(): void {
  gleich('ablageDeckt: Haken-Weg (dub true ohne Bereiche), deutsche Folge mit Nummer → gedeckt', ablageDeckt(meldung([deutsch(3)]), ASIN, titelMit(prime({ dub: true }))), true)
  gleich('ablageDeckt: Weg mit dub false und ohne Bereiche → nicht gedeckt', ablageDeckt(meldung([deutsch(3)]), ASIN, titelMit(prime({ dub: false }))), false)
  gleich('ablageDeckt: Weg ohne Urteil → nicht gedeckt', ablageDeckt(meldung([deutsch(3)]), ASIN, titelMit(prime({}))), false)
  gleich('ablageDeckt: ohne Ablage-Adresse → nicht gedeckt', ablageDeckt(meldung([deutsch(3)]), undefined, titelMit(prime({ dub: true }))), false)
  gleich('ablageDeckt: Ablage-Adresse, die kein Weg des Titels trägt → nicht gedeckt', ablageDeckt(meldung([deutsch(3)]), 'B0ZZZZZZZZ', titelMit(prime({ dub: true }))), false)
  gleich('ablageDeckt: Titel ohne Wege → nicht gedeckt', ablageDeckt(meldung([deutsch(3)]), ASIN, { id: 1 } as unknown as TitelMitWegen), false)
  gleich('ablageDeckt: gleiche Adresse bei einer anderen Plattform zählt nicht', ablageDeckt(meldung([deutsch(3)]), ASIN, titelMit(prime({ platform: 'netflix', dub: true }))), false)
  gleich('ablageDeckt: der Weg wird auch über sein Feld „seite“ gefunden', ablageDeckt(meldung([deutsch(3)]), ASIN, titelMit({ platform: 'primevideo', url: 'https://www.amazon.de/s?k=x', seite: ASIN, dub: true })), true)
  gleich('ablageDeckt: ohne deutsche Folge in der Meldung nichts belegbar gedeckt', [
    ablageDeckt(meldung([{ unsere: 3, sprachen: ['Japanisch'] }]), ASIN, titelMit(prime({ dub: true }))),
    ablageDeckt(meldung([]), ASIN, titelMit(prime({ dub: true }))),
    ablageDeckt(meldung(undefined), ASIN, titelMit(prime({ dub: true }))),
  ], [false, false, false])
  gleich('ablageDeckt: eine deutsche Folge ohne unsere Nummer → nicht gedeckt, auch mit Haken-Weg', ablageDeckt(meldung([deutsch(null)]), ASIN, titelMit(prime({ dub: true }))), false)
  gleich('ablageDeckt: eine Nummer da, eine deutsche ohne → nicht gedeckt', ablageDeckt(meldung([deutsch(2), deutsch(null)]), ASIN, titelMit(prime({ dub: true }))), false)
  gleich('ablageDeckt: nicht deutsche Folge ohne unsere Nummer stört nicht', ablageDeckt(meldung([{ unsere: null, sprachen: ['Japanisch'] }, deutsch(2)]), ASIN, titelMit(prime({ dub: true }))), true)
  const ranges = (...r: { from: number; to: number; dub?: boolean }[]) => prime({ dub: true, dubRanges: r })
  gleich('ablageDeckt: Bereich 1–12 mit Ja, Folge 1 und 12 (Grenzen) → gedeckt', ablageDeckt(meldung([deutsch(1), deutsch(12)]), ASIN, titelMit(ranges({ from: 1, to: 12, dub: true }))), true)
  gleich('ablageDeckt: Folge 13, eine über dem Bereich → nicht gedeckt', ablageDeckt(meldung([deutsch(13)]), ASIN, titelMit(ranges({ from: 1, to: 12, dub: true }))), false)
  gleich('ablageDeckt: Folge 0, eine unter dem Bereich → nicht gedeckt', ablageDeckt(meldung([deutsch(0)]), ASIN, titelMit(ranges({ from: 1, to: 12, dub: true }))), false)
  gleich('ablageDeckt: Bereich mit Nein deckt nichts', ablageDeckt(meldung([deutsch(5)]), ASIN, titelMit(ranges({ from: 1, to: 12, dub: false }))), false)
  gleich('ablageDeckt: Bereich ohne Urteil deckt nichts', ablageDeckt(meldung([deutsch(5)]), ASIN, titelMit(ranges({ from: 1, to: 12 }))), false)
  gleich('ablageDeckt: zwei Bereiche, jede Folge in einem → gedeckt', ablageDeckt(meldung([deutsch(2), deutsch(5)]), ASIN, titelMit(ranges({ from: 1, to: 3, dub: true }, { from: 4, to: 6, dub: true }))), true)
  gleich('ablageDeckt: zwei Bereiche, eine Folge in keinem → nicht gedeckt', ablageDeckt(meldung([deutsch(2), deutsch(7)]), ASIN, titelMit(ranges({ from: 1, to: 3, dub: true }, { from: 4, to: 6, dub: true }))), false)
  gleich('ablageDeckt: eine leere Bereichsliste ist ein Bereichs-Weg, kein Haken-Weg → nicht gedeckt', ablageDeckt(meldung([deutsch(2)]), ASIN, titelMit(prime({ dub: true, dubRanges: [] }))), false)
  gleich('ablageDeckt: Bereiche ohne dub am Weg zählen (Bereich entscheidet, nicht der Haken)', ablageDeckt(meldung([deutsch(2)]), ASIN, titelMit(prime({ dubRanges: [{ from: 1, to: 3, dub: true }] }))), true)
}

// ---------- pruefung: alleTermineGekennzeichnet ----------
const termin = (titleId: number, platform: string, sprache?: 'omu' | 'offen' | 'erwartet'): Release => ({ titleId, platform, sprache }) as unknown as Release
const liste = (r: Release[]): string[] => [...alleTermineGekennzeichnet(r)].sort()

function pruefeAlleTermineGekennzeichnet(): void {
  gleich('alleTermineGekennzeichnet: keine Termine → leere Menge', liste([]), [])
  gleich('alleTermineGekennzeichnet: ein Termin mit Kennzeichnung → Schlüssel Kennung|Plattform', liste([termin(1, 'netflix', 'omu')]), ['1|netflix'])
  gleich('alleTermineGekennzeichnet: ein Termin ohne Kennzeichnung → nicht darin', liste([termin(1, 'netflix')]), [])
  gleich('alleTermineGekennzeichnet: alle Termine desselben Anbieters gekennzeichnet (omu, offen, erwartet) → darin', liste([termin(2, 'adn', 'omu'), termin(2, 'adn', 'offen'), termin(2, 'adn', 'erwartet')]), ['2|adn'])
  gleich('alleTermineGekennzeichnet: ein einziger Termin ohne Kennzeichnung nimmt den Schlüssel heraus (egal an welcher Stelle)', [
    liste([termin(3, 'adn', 'omu'), termin(3, 'adn')]),
    liste([termin(3, 'adn'), termin(3, 'adn', 'omu')]),
    liste([termin(3, 'adn', 'omu'), termin(3, 'adn'), termin(3, 'adn', 'omu')]),
  ], [[], [], []])
  gleich('alleTermineGekennzeichnet: Plattformen und Titel werden getrennt gewertet', liste([
    termin(4, 'adn', 'omu'),
    termin(4, 'netflix'),
    termin(5, 'adn'),
    termin(5, 'netflix', 'offen'),
  ]), ['4|adn', '5|netflix'])
  gleich('alleTermineGekennzeichnet: der Ergebnistyp ist eine Menge ohne Doppelte', [alleTermineGekennzeichnet([termin(6, 'adn', 'omu'), termin(6, 'adn', 'omu')]).size, alleTermineGekennzeichnet([termin(6, 'adn', 'omu')]) instanceof Set], [1, true])
}

// ---------- shared/ankuendigung: ankuendigungOffenZeile ----------
const uebersetze = (k: string, v?: Record<string, string | number>): string => `${k}|${v?.anbieter}|${v?.datum}`
const ankuendigung = (extra: Partial<Ankuendigung>): Ankuendigung => ({ platform: 'netflix', omuAb: '2027-06-25', synchro: 'offen', quellen: [], stand: '2026-12-06', ...extra }) as Ankuendigung

function pruefeAnkuendigungOffenZeile(): void {
  gleich('ankuendigungOffenZeile: ohne „erwartet“ → Schlüssel „offen“, Anbietername und Tag als TT.MM.JJJJ', ankuendigungOffenZeile(ankuendigung({}), uebersetze), 'antwort.ankuendigungOffen|Netflix|25.06.2027')
  gleich('ankuendigungOffenZeile: andere Plattform, anderer Tag', ankuendigungOffenZeile(ankuendigung({ platform: 'crunchyroll', omuAb: '2026-10-07' }), uebersetze), 'antwort.ankuendigungOffen|Crunchyroll|07.10.2026')
  gleich('ankuendigungOffenZeile: nur der Monat genannt → Monatsname und Jahr', ankuendigungOffenZeile(ankuendigung({ omuAb: '2027-01' }), uebersetze), 'antwort.ankuendigungOffen|Netflix|Januar 2027')
  gleich('ankuendigungOffenZeile: Prime Video trägt seinen Anzeigenamen mit Leerzeichen', ankuendigungOffenZeile(ankuendigung({ platform: 'primevideo', omuAb: '2027-12' }), uebersetze), 'antwort.ankuendigungOffen|Prime Video|Dezember 2027')
  const erwartet = { vorstaffel: 'Serie S1', vorstaffelId: 7, beleg: 'https://example.org/beleg' }
  gleich('ankuendigungOffenZeile: mit „erwartet“ → Schlüssel „erwartet“, sonst gleiche Angaben', [
    ankuendigungOffenZeile(ankuendigung({ erwartet }), uebersetze),
    ankuendigungOffenZeile(ankuendigung({ platform: 'adn', omuAb: '2027-03', erwartet }), uebersetze),
  ], ['antwort.ankuendigungErwartet|Netflix|25.06.2027', 'antwort.ankuendigungErwartet|ADN|März 2027'])
  gleich('ankuendigungOffenZeile: unbekannte Plattform → die Kennung selbst als Anbieter', ankuendigungOffenZeile(ankuendigung({ platform: 'fremd' as Ankuendigung['platform'] }), uebersetze), 'antwort.ankuendigungOffen|fremd|25.06.2027')
}

// ---------- shared/ausbleiben-protokoll: neueFaelle ----------
const SLOT = 1796493600000 // 2026-12-05T18:00:00.000Z
const JETZT = 1796601600000 // 2026-12-07T00:00:00.000Z, 30 Stunden nach dem Slot
const TAG = 86400000
const stand = (extra: Partial<ZielStand>, slotMs = SLOT): ZielStand => ({ slotMs, ...extra })

function pruefeNeueFaelle(): void {
  gleich('neueFaelle: leerer Stand → keine Fälle', neueFaelle({}, JETZT), [])
  const alle: Record<string, ZielStand> = {
    // erschienen: erste Sichtung 90 s nach dem Slot, erste Lesung nach 30 s
    'GT1:3:2026-12-05': stand({ gesehenAm: SLOT + 90000, ersteLesung: SLOT + 30000, lesungen: 4 }),
    // über das Lesefenster hinaus, letzte Auskunft ohne Deutsch ab 26 Minuten → ausgeblieben
    'GT2:4:2026-12-05': stand({ ohneDeutschAm: SLOT + 26 * 60000, ersteLesung: SLOT + 60000, lesungen: 7 }),
    // ohne Deutsch nur bis 25 Minuten → offen
    'GT3:5:2026-12-05': stand({ ohneDeutschAm: SLOT + 25 * 60000, ersteLesung: SLOT, lesungen: 2 }),
    // nie eine Auskunft → unbekannt
    'GT4:6:2026-12-05': stand({ ersteLesung: SLOT + 5000, lesungen: 1 }),
    // schon im Protokoll
    'GT5:7:2026-12-05': stand({ gesehenAm: SLOT + 1000, ersteLesung: SLOT, lesungen: 2, protokolliert: true }),
    // nie gelesen (keine Lesung, Zahl 0, keine erste Lesung)
    'GT6:8:2026-12-05': stand({ ersteLesung: SLOT }),
    'GT6:9:2026-12-05': stand({ ersteLesung: SLOT, lesungen: 0 }),
    'GT6:10:2026-12-05': stand({ lesungen: 3 }),
    // Slot 23 Stunden her, noch nicht gesehen → läuft noch
    'GT7:9:2026-12-06': stand({ ersteLesung: JETZT - 23 * 3600000, lesungen: 3 }, JETZT - 23 * 3600000),
    // Slot 23 Stunden her, aber gesehen → abgeschlossen
    'GT8:10:2026-12-06': stand({ gesehenAm: JETZT - 23 * 3600000 + 120000, ersteLesung: JETZT - 23 * 3600000 + 60000, lesungen: 1 }, JETZT - 23 * 3600000),
    // genau 24 Stunden her → noch im Fenster; eine Millisekunde mehr → darüber hinaus
    'GT9:11:2026-12-06': stand({ ersteLesung: JETZT - TAG, lesungen: 1 }, JETZT - TAG),
    'GT10:12:2026-12-05': stand({ ersteLesung: JETZT - TAG - 1, lesungen: 1 }, JETZT - TAG - 1),
  }
  gleich('neueFaelle: genau die abgeschlossenen, noch nicht protokollierten Fälle in Reihenfolge des Standes, je mit Schlüssel, Slug, Folge, Zustand und Zeiten', neueFaelle(alle, JETZT), [
    { k: 'GT1:3:2026-12-05', slug: 'cr-GT1', folge: 3, slot: '2026-12-05T18:00:00.000Z', zustand: 'erschienen', verzugS: 90, ersteLesungS: 30, lesungen: 4, am: '2026-12-07T00:00:00.000Z' },
    { k: 'GT2:4:2026-12-05', slug: 'cr-GT2', folge: 4, slot: '2026-12-05T18:00:00.000Z', zustand: 'ausgeblieben', verzugS: null, ersteLesungS: 60, lesungen: 7, am: '2026-12-07T00:00:00.000Z' },
    { k: 'GT3:5:2026-12-05', slug: 'cr-GT3', folge: 5, slot: '2026-12-05T18:00:00.000Z', zustand: 'offen', verzugS: null, ersteLesungS: 0, lesungen: 2, am: '2026-12-07T00:00:00.000Z' },
    { k: 'GT4:6:2026-12-05', slug: 'cr-GT4', folge: 6, slot: '2026-12-05T18:00:00.000Z', zustand: 'unbekannt', verzugS: null, ersteLesungS: 5, lesungen: 1, am: '2026-12-07T00:00:00.000Z' },
    { k: 'GT8:10:2026-12-06', slug: 'cr-GT8', folge: 10, slot: '2026-12-06T01:00:00.000Z', zustand: 'erschienen', verzugS: 120, ersteLesungS: 60, lesungen: 1, am: '2026-12-07T00:00:00.000Z' },
    { k: 'GT10:12:2026-12-05', slug: 'cr-GT10', folge: 12, slot: '2026-12-05T23:59:59.999Z', zustand: 'unbekannt', verzugS: null, ersteLesungS: 0, lesungen: 1, am: '2026-12-07T00:00:00.000Z' },
  ])
  gleich('neueFaelle: ein Stand, dessen Einträge alle noch laufen oder fehlen → leere Liste, kein null darin', neueFaelle({ 'GT7:9:2026-12-06': alle['GT7:9:2026-12-06']!, 'GT5:7:2026-12-05': alle['GT5:7:2026-12-05']! }, JETZT), [])
  gleich('neueFaelle: derselbe Stand zu einem späteren Zeitpunkt schließt den laufenden Fall ab', neueFaelle({ 'GT7:9:2026-12-06': alle['GT7:9:2026-12-06']! }, JETZT + 2 * 3600000).map((f) => [f.k, f.zustand, f.am]), [['GT7:9:2026-12-06', 'unbekannt', '2026-12-07T02:00:00.000Z']])
  gleich('neueFaelle: der Stand selbst bleibt unverändert (reine Rechnung)', JSON.stringify(alle['GT5:7:2026-12-05']), JSON.stringify({ slotMs: SLOT, gesehenAm: SLOT + 1000, ersteLesung: SLOT, lesungen: 2, protokolliert: true }))
}

try {
  pruefeVorschlagSchluessel()
  pruefePlattformGebunden()
  pruefeSynchroBeleg()
  pruefeDeutschlandBezug()
  pruefeUrteilAmWeg()
  pruefeGnKennung()
  pruefeAblageDeckt()
  pruefeAlleTermineGekennzeichnet()
  pruefeAnkuendigungOffenZeile()
  pruefeNeueFaelle()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-z: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-z: alle Prüfungen bestanden')
