/**
 * Zusicherungen zu „Deutsch (Termin offen)“ (`lib/deutsch-termin-offen.ts`): Elf Crunchyroll-Titel standen im Januar 2027 am OmU-Tag als „alle Folgen“
 * auf Deutsch, obwohl Anime2You 1086054 den deutschen Termin offen nennt. Die Blöcke tragen den Wortlaut der Artikel 1086054 und 1086051
 * (`data/proposals/aussagen.json`), Kennungen erfunden. Kein Netz, kein Bestand.
 */
import type { Release, Title } from '../shared/types.ts'
import { luecken } from '../tools/anime2you-luecken.ts'
import { autoReleaseFehler } from './bau/13-5-kerndateien.ts'
import { unbelastbarGrund } from './lib/anime2you-entwurf.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { leserBelegAussagen } from './lib/anime2you-leser.ts'
import type { Ergebnis } from './lib/aussagen-abgleich.ts'
import { aussagenAusAnime2You } from './lib/aussagen-anime2you.ts'
import type { Aussage } from './lib/aussagen.ts'
import { deutschTerminOffen, meldungenFuerBau, termineTrotzOffen, type OffeneLesung } from './lib/deutsch-termin-offen.ts'
import { releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { leseSammelartikel, sammelVerwurf, vorschlaegeAusAllenSammelartikeln, zaehleSammelVerwurf } from './lib/sammelartikel.ts'
import type { readJson } from './lib/util.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const TAG = '2026-12-15'
const HEUTE = '2026-12-22'
const URL = 'https://www.anime2you.de/news/1086054/crunchyroll-winter-2027-simulcasts/'
const ANDERE = 'https://www.anime2you.de/news/1099999/crunchyroll-synchro-starttage/'

// --- Die Formulierungen -----------------------------------------------------------------------------------------------------
const formulierung = (text: string, soll: boolean): void => pruefe(`„${text}“ → ${soll ? 'offen' : 'nicht offen'}`, deutschTerminOffen(text) === soll)
formulierung('Japanisch (UT), Deutsch (Termin offen)', true)
formulierung('Chinesisch (UT), Deutsch (Termin noch offen)', true)
formulierung('Japanisch (UT), Deutsch (Termin unbekannt)', true)
formulierung('Japanisch (UT), Deutsch (ohne Termin)', true)
formulierung('Japanisch (UT), Deutsch (noch offen)', true)
formulierung('Japanisch (UT), Deutsch folgt', true)
formulierung('Japanisch (UT), Deutsch (später)', true)
formulierung('Japanisch (UT), Deutsch (TBA)', true)
formulierung('Termin der deutschen Synchronfassung noch offen', true)
formulierung('Termin für die deutsche Synchronisation steht noch aus', true)
formulierung('Synchro später', true)
formulierung('+ Dub folgt', true)
formulierung('Eine deutsche Synchronisation folgt zu einem späteren Zeitpunkt.', true)
formulierung('Eine deutsche Synchronisation startet zu einem späterem Zeitpunkt.', true)
formulierung('Die deutsche Vertonung erscheint erst später', true)
formulierung('japanisch (UT), DEUTSCH (TERMIN OFFEN)', true)
formulierung('termin der DEUTSCHEN synchronfassung noch offen', true)
formulierung('termin für die DEUTSCHE synchronisation steht noch aus', true)
formulierung('SYNCHRO FOLGT', true)
formulierung('Synchro-Termin: noch offen', true)
formulierung('SYNCHRO-TERMIN: UNBEKANNT', true)
formulierung('Eine deutsche Synchronfassung wurde ebenfalls angekündigt, hat allerdings noch keinen Termin.', true)
formulierung('Eine deutsche Synchronfassung ist angekündigt, hat aber noch keinen Starttermin.', true)
formulierung('Für die deutsche Synchro gibt es noch kein Termin', true)
formulierung('Hinweis: Deutsche Synchronisation angekündigt', true)
formulierung('Eine deutsche Synchronfassung wurde bereits angekündigt.', true)
formulierung('Synchro-Termin: 25. Februar 2027', false)
formulierung('Für Frühjahr 2027 hat ProSieben MAXX die Premiere mit deutscher Synchronisation angekündigt.', false)
formulierung('Eine deutsche Synchronisation angekündigt für den 5. März 2027', false)
formulierung('Für Frühjahr 2027 ist eine deutsche Synchronisation angekündigt.', false)
formulierung('Die Serie läuft mit deutscher Synchronisation. Die Disc hat noch keinen Termin.', false)
formulierung('Synchronsprecherin Muster hat noch keinen Termin', false)
formulierung('Deutsch, Japanisch (UT)', false)
formulierung('Deutsch, Japanisch (UT, Termin offen)', false)
formulierung('Deutsch\nTermin offen', false)
formulierung('Termin der deutschen Blu-ray noch offen', false)
formulierung('Die Episoden waren zuvor nur mit deutscher Synchronisation verfügbar.', false)
formulierung('Deutsche Synchronisation noch nicht bestätigt', false)
formulierung('Neue Folgen mit deutscher Synchro folgen wöchentlich', false)
formulierung('Eine deutsche Synchronisation wird angeboten, die Disc folgt', false)

// --- Der Leser: drei Einträge, der offene in der Mitte ----------------------------------------------------------------------
const block = (kopf: string, start: string, sprache: string, ...rest: string[]): string[] => [kopf, `Start: ${start}`, `Sprache: ${sprache}`, ...rest, 'Stream: Crunchyroll']
const ZEILEN = [
  '»Dengeki Daisy« (+ Dub)',
  ...block('»Titel A«', '7. Januar 2027', 'Deutsch, Japanisch (UT)'),
  ...block('»Dengeki Daisy«', '9. Januar 2027', 'Japanisch (UT), Deutsch (Termin offen)'),
  ...block('»Titel B« – Staffel 2', '10. Januar 2027', 'Deutsch, Japanisch (UT)', 'Hinweis: Termin der deutschen Synchronfassung noch offen'),
  ...block('»Titel C«', '11. Januar 2027', 'Japanisch (UT)', 'Hinweis: Synchro später'),
]
const [a, daisy, b, c] = leseSammelartikel(ZEILEN.join('\n'), TAG)
pruefe('Eintrag mit deutschem Tag bleibt ein Termin', a?.titel === 'Titel A' && a.terminOffen === undefined && sammelVerwurf(a, 'crunchyroll') === undefined, a)
pruefe('Sprache-Zeile: zugesagt, aber Termin offen', daisy?.titel === 'Dengeki Daisy' && daisy.deutsch && daisy.terminOffen === true && sammelVerwurf(daisy, 'crunchyroll') === 'deutscher Termin offen', daisy)
pruefe('Hinweis-Zeile: zugesagt, aber Termin offen', b?.titel === 'Titel B' && b.deutsch && b.terminOffen === true, b)
const HELL_MODE = ['»Hell Mode« – Staffel 1 (Synchro)', 'Synchro-Termin: noch offen', 'Sprache: Deutsch, Japanisch (UT)', 'Hinweis: Der Originalton ist bereits verfügbar', 'Stream: aniverse']
const hell = leseSammelartikel(HELL_MODE.join('\n'), TAG)[0]
pruefe('Feld „Synchro-Termin: noch offen“ (Hell Mode): zugesagt, aber Termin offen', hell?.titel === 'Hell Mode' && hell.deutsch && hell.terminOffen === true, hell)
const hellMitTag = leseSammelartikel(HELL_MODE.join('\n').replace('noch offen', '25. Februar 2027'), TAG)[0]
pruefe('Feld „Synchro-Termin“ mit Tag ist nicht offen', hellMitTag?.deutsch === true && hellMitTag.terminOffen === undefined, hellMitTag)
pruefe('Ohne deutschen Ton bleibt es „kein deutscher Ton“', c?.terminOffen === undefined && sammelVerwurf(c!, 'crunchyroll') === 'kein deutscher Ton', c)
pruefe('Verwurf wird gezählt', zaehleSammelVerwurf([a!, daisy!, b!, c!], 'crunchyroll')['deutscher Termin offen'] === 2)
pruefe('Klammer der Kurzliste „(Dub folgt)“', leseSammelartikel('Ab 09.01.: »Titel D« (Sub, Dub folgt)', TAG)[0]?.terminOffen === true)
pruefe('Klammer der Kurzliste „(Dub + Sub)“ bleibt ein Termin', leseSammelartikel('Ab 09.01.: »Titel D« (Dub + Sub)', TAG)[0]?.terminOffen === undefined)

// --- Der Aussagen-Leser: dieselbe Zusage, der Tag ist der OmU-Start -----------------------------------------------------------
const aussagen = aussagenAusAnime2You(ZEILEN, { url: URL, veroeffentlicht: TAG, ueberschrift: 'Crunchyroll kündigt 44 neue Anime-Simulcasts an' })
const aussage = (titel: string): Aussage => aussagen.find((x) => x.titel === titel)!
pruefe('Aussage „Termin offen“: angekündigt am OmU-Start, trotz Kurzliste „(+ Dub)“', aussage('Dengeki Daisy').deutsch === 'angekuendigt' && aussage('Dengeki Daisy').art === 'omu-start' && aussage('Dengeki Daisy').datumBedeutung === 'omu-start' && aussage('Dengeki Daisy').datum === '2027-01-09', aussage('Dengeki Daisy'))
pruefe('Aussage mit Hinweis: angekündigt, mit Grund', aussage('Titel B').deutsch === 'angekuendigt' && aussage('Titel B').gruende[0] === 'Hinweis: Termin der deutschen Synchronfassung noch offen', aussage('Titel B'))
const allein = aussagenAusAnime2You(block('»Titel E«', '9. Januar 2027', 'Japanisch (UT), Deutsch (Termin offen)'), { url: URL, veroeffentlicht: TAG, ueberschrift: 'X' })[0]
pruefe('Aussage aus der Sprache-Zeile nennt sie als Grund', allein?.gruende[0] === 'Sprache: Japanisch (UT), Deutsch (Termin offen)', allein)
const hellAussage = (zeilen: string[]): Aussage | undefined => aussagenAusAnime2You(zeilen, { url: URL, veroeffentlicht: TAG, ueberschrift: 'X' })[0]
pruefe('Aussage „Synchro-Termin: noch offen“: angekündigt, mit Grund', hellAussage(HELL_MODE)?.deutsch === 'angekuendigt' && hellAussage(HELL_MODE)?.gruende[0] === 'Synchro-Termin: noch offen', hellAussage(HELL_MODE))
pruefe('Aussage „Synchro-Termin“ mit Tag bleibt deutsch', hellAussage(HELL_MODE.map((z) => z.replace('noch offen', '25. Februar 2027')))?.deutsch === 'ja')
pruefe('Aussage mit deutschem Tag bleibt ein Start', aussage('Titel A').deutsch === 'ja' && aussage('Titel A').art === 'start' && aussage('Titel A').datumBedeutung === 'genannt', aussage('Titel A'))
const widerspruch = aussagenAusAnime2You(['»Titel E« (+ Dub)', '»Titel E«', 'Start: 9. Januar 2027', 'Sprache: Japanisch (UT)'], { url: URL, veroeffentlicht: TAG, ueberschrift: 'X' })
pruefe('Echter Widerspruch „(+ Dub)“ gegen nur Untertitel bleibt unklar', widerspruch[0]?.deutsch === 'unklar', widerspruch)
const umgekehrt = aussagenAusAnime2You(['»Titel E« (Sub)', ...block('»Titel E«', '9. Januar 2027', 'Japanisch (UT), Deutsch (Termin offen)')], { url: URL, veroeffentlicht: TAG, ueberschrift: 'X' })
pruefe('Kurzliste „(Sub)“ gegen Zusage bleibt unklar', umgekehrt[0]?.deutsch === 'unklar', umgekehrt)

// --- Der Bau: gespeicherte Lesung ohne den Zusatz, dazu das Zitat aus aussagen.json -------------------------------------------
const titel = [
  { id: 900001, titleDe: 'Titel A' },
  { id: 900002, titleDe: 'Dengeki Daisy' },
  { id: 900003, titleDe: 'Titel F' },
].map((t) => ({ titleRomaji: t.titleDe, franchiseId: t.id, format: 'TV', jpYear: 2027, streams: [], ...t })) as unknown as Title[]
const alteZeile = (name: string, datum: string) => ({ titel: name, deutsch: true, woechentlich: false, stream: [], datum })
const artikel = (articleUrl: string, sammel: unknown[]) => ({ articleTitle: 'Simulcasts', articleUrl, publishedAt: TAG, category: 'streaming', platforms: ['crunchyroll'], dates: [], dub: 'unklar', sammel }) as unknown as Vorschlag
const lesung = (name: string, zitat: string, url = URL, anilistId?: number): OffeneLesung => ({
  ergebnis: { titel: name, zitat, quelle: { url, veroeffentlicht: TAG, leser: 'anime2you-sammel' }, ...(anilistId ? { zuordnung: { anilistId } } : {}) },
})
const ZITAT = '»Dengeki Daisy« (+ Dub)\n»Dengeki Daisy«\nStart: 9. Januar 2027\nSprache: Japanisch (UT), Deutsch (Termin offen)\nStream: Noch nicht verfügbar'
const DEUTSCH = 'Start: 7. Januar 2027\nSprache: Deutsch, Japanisch (UT)'
const LESUNGEN = [lesung('Titel A', DEUTSCH, URL, 900001), lesung('Dengeki Daisy', ZITAT, URL, 900002), lesung('Titel X', ZITAT, URL, 900010), lesung('Titel F', DEUTSCH, URL, 900003)]
const PROPOSALS = [artikel(URL, [alteZeile('Titel A', '2027-01-07'), alteZeile('Dengeki Daisy', '2027-01-09'), alteZeile('Titel F', '2027-01-10')])]
const lies = (proposals: Vorschlag[], gelesen: OffeneLesung[]) =>
  ((pfad: string, sonst: unknown) => (pfad.endsWith('/anime2you.json') ? { proposals } : pfad.endsWith('/aussagen.json') ? { aussagen: gelesen } : sonst)) as unknown as typeof readJson
const termine = (proposals: Vorschlag[], gelesen: OffeneLesung[]): Release[] => releasesAus(vorschlaegeAusAllenSammelartikeln(meldungenFuerBau(lies(proposals, gelesen))), titel, [], HEUTE)
const slugs = (r: Release[]): string => r.map((x) => x.slug).join()

pruefe('Bau: der offene Termin verschwindet, die Nachbarn bleiben', slugs(termine(PROPOSALS, LESUNGEN)) === 'auto-900001-crunchyroll,auto-900003-crunchyroll', slugs(termine(PROPOSALS, LESUNGEN)))
pruefe('Bau: frisch gelesene Zeile braucht aussagen.json nicht', termine([artikel(URL, [daisy])], []).length === 0)
const zweite = artikel(ANDERE, [alteZeile('Dengeki Daisy', '2027-02-01')])
const mitZweiter = termine([...PROPOSALS, zweite], LESUNGEN).find((r) => r.titleId === 900002)
pruefe('Bau: nennt ein anderer Artikel einen deutschen Tag, steht der Termin mit dieser Quelle', mitZweiter?.schedule.firstEpisodeDate === '2027-02-01' && mitZweiter.sources.join() === ANDERE, mitZweiter)
/* Ohne `sammel` (Einzelmeldung desselben Artikels) darf nichts brechen. */
pruefe('Bau: Einzelmeldung ohne Sammelliste läuft durch', meldungenFuerBau(lies([{ ...artikel(URL, []), sammel: undefined }], LESUNGEN)).length === 1)
pruefe('Bau: Zeile ohne deutschen Ton und Meldung ohne Sammelliste bleiben unverändert', JSON.stringify(meldungenFuerBau(lies([artikel(URL, []), artikel(URL, [{ ...alteZeile('Dengeki Daisy', '2027-01-09'), deutsch: false }])], LESUNGEN))) === JSON.stringify([artikel(URL, []), artikel(URL, [{ ...alteZeile('Dengeki Daisy', '2027-01-09'), deutsch: false }])]))
pruefe('Bau: fehlende Dateien geben eine leere Liste', meldungenFuerBau(((_pfad: string, sonst: unknown) => sonst) as unknown as typeof readJson).length === 0)

// --- Die Gegenprobe über alle Termine ----------------------------------------------------------------------------------------
const [falsch] = releasesAus(vorschlaegeAusAllenSammelartikeln([artikel(URL, [alteZeile('Dengeki Daisy', '2027-01-09')])]), titel, [], HEUTE)
const richtig = termine(PROPOSALS, LESUNGEN)
const trotz = (r: Release[], gelesen = LESUNGEN): number => termineTrotzOffen(r, lies([], gelesen)).length
pruefe('Gegenprobe: der alte Termin schlägt an, nur er', trotz([richtig[0]!, falsch!, richtig[1]!]) === 1 && termineTrotzOffen([falsch!], lies([], LESUNGEN))[0] === `"auto-900002-crunchyroll": deutscher Termin 2027-01-09, die einzige Quelle nennt den deutschen Termin offen (${URL})`)
pruefe('Gegenprobe läuft im Bau mit', autoReleaseFehler([falsch!], lies([artikel(URL, [alteZeile('Dengeki Daisy', '2027-01-09')])], LESUNGEN)).length === 1)
pruefe('Gegenprobe: ein Termin von Hand zählt ebenso (Kennung, keine Herkunft)', trotz([{ ...falsch!, automatisch: undefined, herkunft: undefined }]) === 1)
pruefe('Gegenprobe: ohne Kennung greift der Name aus der Herkunft', trotz([falsch!], [lesung('Dengeki Daisy', ZITAT)]) === 1)
const staffel2 = { ...falsch!, titleId: 900009, herkunft: 'Automatisch übernommen aus „»Titel B« – Staffel 2".' }
const titelB = (zusatz: string): OffeneLesung[] => [{ ergebnis: { ...lesung('Titel B', ZITAT).ergebnis!, zusatz } }]
pruefe('Gegenprobe: Staffel zählt zum Namen, geschütztes Leerzeichen nicht', trotz([staffel2], titelB('Staffel\u00a02')) === 1 && trotz([staffel2], titelB('Staffel 3')) === 0)
pruefe('Gegenprobe: ein anderer Titel desselben Artikels nicht', trotz([falsch!], [lesung('Dengeki', ZITAT)]) === 0)
pruefe('Gegenprobe: zweite Quelle ohne offenen Termin lässt ihn stehen', trotz([{ ...falsch!, sources: [URL, ANDERE] }]) === 0)
pruefe('Gegenprobe: die Artikelnummer zählt, nicht die Schreibweise der Adresse', trotz([{ ...falsch!, sources: ['https://www.anime2you.de/news/1086054/'] }]) === 1 && trotz([{ ...falsch!, sources: ['https://www.anime2you.de/news/108605/'] }]) === 0)
pruefe('Gegenprobe: Satzzeichen im Namen zählen nicht', trotz([falsch!], [lesung('Dengeki-Daisy!', ZITAT)]) === 1)
const zweiQuellen = termineTrotzOffen([{ ...falsch!, sources: [URL, ANDERE] }], lies([], [...LESUNGEN, lesung('Dengeki Daisy', ZITAT, ANDERE, 900002)]))
pruefe('Gegenprobe: die Meldung nennt beide Quellen', zweiQuellen[0]?.endsWith(`(${URL}, ${ANDERE})`) === true, zweiQuellen)
pruefe('Gegenprobe: zwei Quellen, beide offen', trotz([{ ...falsch!, sources: [URL, ANDERE] }], [...LESUNGEN, lesung('Dengeki Daisy', ZITAT, ANDERE, 900002)]) === 1)
pruefe('Gegenprobe: ein OmU-Termin behauptet kein Deutsch', trotz([{ ...falsch!, sprache: 'omu' }]) === 0)
pruefe('Gegenprobe: ohne Quelle kein Urteil', trotz([{ ...falsch!, sources: [] }]) === 0)

// --- Claude-Lesung, Beleg-Abgabe, Lückenliste ----------------------------------------------------------------------------------
const claude = { titel: 'Dengeki Daisy', zitat: ZITAT, art: 'start', sprache: 'deutsch', plattform: 'crunchyroll', datum: '2027-01-09', warnungen: [] } as unknown as GespeicherterVorschlag
pruefe('Claude-Lesung mit offenem Termin ist kein Termin', unbelastbarGrund(claude)?.startsWith('deutscher Termin offen') === true, unbelastbarGrund(claude))
pruefe('Claude-Lesung mit deutschem Tag bleibt belastbar', unbelastbarGrund({ ...claude, zitat: DEUTSCH }) === undefined)
const gespeichert = (zitat: string): Aussage => ({ ...aussage('Titel A'), zitat })
pruefe('Synchro-Beleg: gespeicherte Lesung „ja“ mit offenem Termin ist keiner', leserBelegAussagen([gespeichert(ZITAT), gespeichert(DEUTSCH)], [], true).anzahl === 1)
const alsErgebnis = (zitat: string): Ergebnis => ({ ...gespeichert(zitat), bestand: { status: 'neu' } })
pruefe('Lückenliste: offener Termin ist keine Lücke', luecken([alsErgebnis(ZITAT), alsErgebnis(DEUTSCH)], TAG).length === 1)

console.log(fehler ? `${fehler} Fehler` : 'check-deutsch-termin-offen: ok')
if (fehler) process.exit(1)
