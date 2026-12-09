/**
 * Zusicherungen zu `bau/folgentitel-tmdb-gegenprobe.ts`: deutsche TMDB-Folgentitel dort, wo der Serienname sie nicht trägt (Gegenprobe an den
 * schon benannten Folgen) und für OVA und Kurzserien mit 2 bis 5 Folgen. Fälle aus dem Bestand vom 09.12.2026: Baki (2), Bakugan Mechtanium Surge,
 * Strike Witches: Operation Victory Arrow. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { Title } from '../shared/types.ts'
import type { TmdbEintrag, TmdbFolge } from './bau/folgentitel-tmdb.ts'
import { istKurzeSerie, tmdbFolgenNutzbar, tmdbKurzeSerie, tmdbStaffelMitGegenprobe } from './bau/folgentitel-tmdb-gegenprobe.ts'
import { mitFremdTiteln, type TitelQuellen } from './bau/folgentitel-stufen.ts'
import { bannerOhneTmdbSerie } from './lib/bild-sprache.ts'
import { REGELN, type Kontext } from './lib/maengel-regeln.ts'
import { ohneKennungen } from './lib/tmdb-von-hand.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const bis = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const staffel = (s: number, n: number, jahr: number, titel = (e: number) => `Deutsch ${s}-${e}`): TmdbFolge[] =>
  bis(n).map((e) => ({ s, e, titel: titel(e), en: `English ${s}-${e}`, datum: `${jahr}-0${1 + (e % 9)}-15` }))
const titel = (extra: object = {}) =>
  ({ id: 900101, format: 'TV', episodes: 24, jpYear: 2001, titleDe: 'Beispiel (2)', streams: [], ...extra }) as unknown as Title
/** Die schon benannten Folgen (aniSearch o. ä.): Nummer → Titel, so wie Staffel 2 sie führt. */
const vorhandenAus = (s: number, nummern: number[]) => new Map(nummern.map((e) => [e, `Deutsch ${s}-${e}`] as [number, string]))

console.log('\nGegenprobe statt Name: Zuordnung')
// Baki (2): TMDB führt zwei Staffeln zu 24 Folgen aus 2001; nur Staffel 2 trägt die Titel, die aniSearch schon kennt (23 von 24).
const baki: TmdbEintrag = { nameDe: 'Beispiel', folgen: [...staffel(1, 24, 2001), ...staffel(2, 24, 2001)] }
const fast = bis(23)
const gebaut = tmdbStaffelMitGegenprobe(titel(), baki, bis(24), vorhandenAus(2, fast))
pruefe('zwei gleich lange Staffeln im selben Jahr: die mit den passenden Titeln gewinnt, Folge 24 kommt dazu', gebaut?.get(24) === 'Deutsch 2-24' && gebaut?.get(1) === 'Deutsch 2-1', gebaut?.get(24))
pruefe('auch ohne Namensgleichheit (TMDB-Name ganz anders)', tmdbStaffelMitGegenprobe(titel({ titleDe: 'Etwas völlig Anderes' }), { ...baki, nameDe: 'Wieder Anderes' }, bis(24), vorhandenAus(2, fast))?.size === 24)
pruefe('Jahr der Staffel um eins daneben gilt, um zwei nicht', tmdbStaffelMitGegenprobe(titel({ jpYear: 2002 }), baki, bis(24), vorhandenAus(2, fast))?.size === 24 && tmdbStaffelMitGegenprobe(titel({ jpYear: 2003 }), baki, bis(24), vorhandenAus(2, fast)) === undefined)

console.log('\nGegenprobe statt Name: Sperren')
pruefe('beide Staffeln tragen dieselben Titel: nicht eindeutig, nichts', tmdbStaffelMitGegenprobe(titel(), { nameDe: 'B', folgen: [...staffel(1, 24, 2001), ...staffel(2, 24, 2001).map((f) => ({ ...f, titel: `Deutsch 1-${f.e}` }))] }, bis(24), vorhandenAus(1, fast)) === undefined)
pruefe('keine Staffel trägt die vorhandenen Titel: nichts', tmdbStaffelMitGegenprobe(titel(), baki, bis(24), vorhandenAus(9, fast)) === undefined)
pruefe('verschobene Nummern (Titel stehen um eine Stelle versetzt): nichts', tmdbStaffelMitGegenprobe(titel(), baki, bis(24), new Map(bis(20).map((e) => [e, `Deutsch 2-${e + 1}`] as [number, string]))) === undefined)
pruefe('weniger als fünf benannte Folgen vergleichen nichts', tmdbStaffelMitGegenprobe(titel(), baki, bis(24), vorhandenAus(2, [1, 2, 3, 4])) === undefined && tmdbStaffelMitGegenprobe(titel(), baki, bis(24), new Map()) === undefined)
pruefe('ein Fünftel abweichender Titel unterschreitet die 90 %', tmdbStaffelMitGegenprobe(titel(), baki, bis(24), new Map(bis(20).map((e) => [e, e <= 4 ? `Ganz Anderes ${e}` : `Deutsch 2-${e}`] as [number, string]))) === undefined)
pruefe('andere Folgenzahl der Staffel (25 statt 24): nichts', tmdbStaffelMitGegenprobe(titel({ episodes: 25 }), baki, bis(25), vorhandenAus(2, fast)) === undefined)
pruefe('Lücke in den TMDB-Nummern: nichts', tmdbStaffelMitGegenprobe(titel(), { nameDe: 'B', folgen: staffel(2, 24, 2001).filter((f) => f.e !== 7) }, bis(24), vorhandenAus(2, fast)) === undefined)
pruefe('Film, OVA und Serie unter sechs Folgen gelten hier nicht', ['MOVIE', 'OVA'].every((format) => tmdbStaffelMitGegenprobe(titel({ format }), baki, bis(24), vorhandenAus(2, fast)) === undefined) && tmdbStaffelMitGegenprobe(titel({ episodes: 5 }), { nameDe: 'B', folgen: staffel(2, 5, 2001) }, bis(5), vorhandenAus(2, bis(5))) === undefined)
pruefe('ohne Beginnjahr bei uns oder ohne Datum bei TMDB: nichts', tmdbStaffelMitGegenprobe(titel({ jpYear: null }), baki, bis(24), vorhandenAus(2, fast)) === undefined && tmdbStaffelMitGegenprobe(titel(), { nameDe: 'B', folgen: staffel(2, 24, 2001).map((f) => ({ ...f, datum: null })) }, bis(24), vorhandenAus(2, fast)) === undefined)
pruefe('englischer Rückfall und Platzhalter bleiben draußen', (() => {
  const e: TmdbEintrag = { nameDe: 'B', folgen: staffel(2, 24, 2001, (n) => (n === 24 ? 'English 2-24' : n === 23 ? 'Folge 23' : `Deutsch 2-${n}`)) }
  const a = tmdbStaffelMitGegenprobe(titel(), e, bis(24), vorhandenAus(2, bis(20)))
  return a?.size === 22 && !a.has(24) && !a.has(23)
})())

console.log('\nKurzserie (OVA, 2 bis 5 Folgen)')
const kurz = (extra: object = {}) => titel({ id: 900102, format: 'OVA', episodes: 3, jpYear: 2014, titleDe: 'Kurze Beispiel-Serie', ...extra })
const kurzEintrag = (extra: Partial<TmdbEintrag> = {}): TmdbEintrag => ({ nameDe: 'Kurze Beispiel-Serie', folgen: staffel(1, 3, 2014), ...extra })
const kurzAus = (t = kurz(), e: TmdbEintrag | undefined = kurzEintrag(), name: string | undefined = undefined) => tmdbKurzeSerie(t, name, e, bis(t.episodes ?? 0))
pruefe('OVA mit drei Folgen, ein TMDB-Name, eine Staffel zu drei Folgen im selben Jahr: alle drei Titel', kurzAus()?.size === 3 && kurzAus()?.get(2) === 'Deutsch 1-2')
pruefe('ONA mit vier und TV mit zwei Folgen gelten ebenso', kurzAus(kurz({ format: 'ONA', episodes: 4 }), kurzEintrag({ folgen: staffel(1, 4, 2014) }))?.size === 4 && kurzAus(kurz({ format: 'TV', episodes: 2 }), kurzEintrag({ folgen: staffel(1, 2, 2014) }))?.size === 2)
pruefe('der Name aus tmdb-titles.json genügt, wenn der Abruf keinen mitschrieb', kurzAus(kurz(), kurzEintrag({ nameDe: undefined }), 'Kurze Beispiel-Serie')?.size === 3)
pruefe('zwei TMDB-Staffeln: nichts (welche gemeint ist, sagt keine Gegenprobe)', kurzAus(kurz(), kurzEintrag({ folgen: [...staffel(1, 3, 2014), ...staffel(2, 3, 2015)] })) === undefined)
pruefe('Staffel mit anderer Länge: nichts', kurzAus(kurz(), kurzEintrag({ folgen: staffel(1, 4, 2014) })) === undefined)
pruefe('Jahr zwei Jahre daneben: nichts, eins daneben: gilt', kurzAus(kurz({ jpYear: 2016 })) === undefined && kurzAus(kurz({ jpYear: 2015 }))?.size === 3)
pruefe('anderer TMDB-Name: nichts', kurzAus(kurz(), kurzEintrag({ nameDe: 'Ganz Anderes Werk' })) === undefined)
pruefe('Special, Film, Musik und Serie ab sechs Folgen gelten hier nicht', ['SPECIAL', 'MOVIE', 'MUSIC'].every((format) => kurzAus(kurz({ format })) === undefined) && kurzAus(kurz({ episodes: 6 }), kurzEintrag({ folgen: staffel(1, 6, 2014) })) === undefined)
pruefe('eine Folge allein ist keine Serie', kurzAus(kurz({ episodes: 1 }), kurzEintrag({ folgen: staffel(1, 1, 2014) })) === undefined)
pruefe('nur Staffel 0 (Specials) gibt nichts', kurzAus(kurz(), kurzEintrag({ folgen: staffel(0, 3, 2014) })) === undefined)
pruefe('Folgen ohne deutschen Titel (englischer Rückfall) fehlen im Ergebnis', kurzAus(kurz(), kurzEintrag({ folgen: staffel(1, 3, 2014, (e) => (e === 2 ? 'English 1-2' : `Deutsch 1-${e}`)) }))?.size === 2)

console.log('\nWelche Titel der Sammler abruft')
pruefe('Serienformat ab sechs Folgen und Kurzserie ja, Special, Film, eine Folge und unbekannte Zahl nein', tmdbFolgenNutzbar('TV', 12) && tmdbFolgenNutzbar('OVA', 3) && tmdbFolgenNutzbar('ONA', 2) && !tmdbFolgenNutzbar('SPECIAL', 3) && !tmdbFolgenNutzbar('MOVIE', 3) && !tmdbFolgenNutzbar('OVA', 1) && !tmdbFolgenNutzbar('TV', null) && !tmdbFolgenNutzbar('OVA', 8))
pruefe('Kurzserie: 2 bis 5, nur diese Formate', istKurzeSerie('OVA', 5) && istKurzeSerie('TV_SHORT', 2) && !istKurzeSerie('OVA', 6) && !istKurzeSerie('SPECIAL', 3))
const sammler = readFileSync(new URL('./fetch-tmdb-folgen.ts', import.meta.url), 'utf8')
pruefe('der Sammler wählt die Lückentitel mit `tmdbFolgenNutzbar`, nicht mehr mit der alten Sechs-Folgen-Grenze', sammler.includes('tmdbFolgenNutzbar(x.t.format, x.t.episodes)') && !/>= 6 \? \(x\.t\.episodes/.test(sammler))

console.log('\nIm Bau (mitFremdTiteln)')
const quellen = (id: number, e: TmdbEintrag | undefined, name?: string): TitelQuellen => ({
  crSerien: new Map(),
  tmdbFolgen: e ? { [id]: e } : {},
  tmdbNamen: { [id]: { nameDe: name } },
  kitsu: {},
  rtlplus: {},
  hand: {},
})
const leer = (n: number) => bis(n).map((nr) => ({ nr }))
const baukurz = mitFremdTiteln(kurz(), leer(3), quellen(900102, kurzEintrag()))
pruefe('OVA ohne Titel bekommt die drei deutschen Titel aus TMDB', baukurz?.length === 3 && baukurz.map((f) => f.de).join('|') === 'Deutsch 1-1|Deutsch 1-2|Deutsch 1-3', baukurz)
pruefe('ohne TMDB-Eintrag bleibt die OVA ohne Titel', mitFremdTiteln(kurz(), leer(3), quellen(900102, undefined))?.every((f) => !f.de) === true)
const aniSearchListe = bis(23).map((nr) => ({ nr, de: `Deutsch 2-${nr}` }))
const baubaki = mitFremdTiteln(titel(), aniSearchListe, quellen(900101, baki, 'Beispiel'))
pruefe('Baki-Fall: aniSearch führt 23 von 24, die 24. kommt aus der passenden TMDB-Staffel (Staffel 1 würde ihr falsche Titel geben)', baubaki?.length === 24 && baubaki[23]?.de === 'Deutsch 2-24' && baubaki[0]?.de === 'Deutsch 2-1', baubaki?.[23])
pruefe('die vorhandenen Titel bleiben unangetastet', baubaki?.slice(0, 23).every((f, i) => f.de === `Deutsch 2-${i + 1}`) === true)

console.log('\nBanner 220622 (Handzeile „ohne“ in data/tmdb-von-hand.yaml)')
const bannerRegel = REGELN.find((r) => r.art === 'banner')
const bannerKontext = { banner: bannerOhneTmdbSerie(() => undefined, ohneKennungen()), franchiseTeile: () => [] } as unknown as Kontext
const steelBallRun = { id: 220622, streams: [] } as unknown as Title
pruefe('Steel Ball Run 4th–6th: ohne Banner und von Hand als „TMDB führt es nicht“ belegt, gilt der Mangel als Ausnahme', bannerRegel?.ausnahme?.(steelBallRun, bannerKontext) === 'kein-banner-bekannt', bannerRegel?.ausnahme?.(steelBallRun, bannerKontext))
pruefe('ein Titel ohne Handzeile bleibt offen (kein Schluss aus „nie gesucht“)', bannerRegel?.ausnahme?.({ id: 1, streams: [] } as unknown as Title, bannerKontext) === undefined)

console.log(`\ncheck-folgentitel-gegenprobe: ${verletzt ? `${verletzt} Fehler` : 'alle Zusicherungen halten.'}`)
process.exit(verletzt ? 1 : 0)
