/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Crunchyroll und Disc), die bisher nur das Modul, nie die Funktion selbst aufrufen
 * (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil R):
 * `nameKern` (cr-katalog-adresse), `zerlege` (cr-staffel-nummer), `crunchyrollAdressen` (crunchyroll-adressen), `beurteileTeilblock` (crunchyroll-dub),
 * `blockZumTermin` (crunchyroll-termine), `vollstaendigDeutsch` (crunchyroll-vollstaendig), `discNummer` (disc-termin), `titelKern` (disc-uebersicht),
 * `buyUrlNachVerschiebung` (disc-ean), `baueEanHaendlerWege` (disc-haendler-weg).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), die Marken sind eingespeist.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { CrDeutscheFolge, CrSerie, CrStaffel } from './lib/crunchyroll-dub.ts'
import type { DiscIndex } from './lib/disc-ean.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })
/** Führt `f` ohne Konsolenausgabe aus und gibt die geschriebenen Zeilen zurück. */
function leise(f: () => void): string[] {
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    f()
  } finally {
    console.log = alt
  }
  return zeilen
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-r-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { nameKern } = await import('./lib/cr-katalog-adresse.ts')
const { zerlege } = await import('./lib/cr-staffel-nummer.ts')
const { crunchyrollAdressen } = await import('./lib/crunchyroll-adressen.ts')
const { beurteileTeilblock } = await import('./lib/crunchyroll-dub.ts')
const { blockZumTermin } = await import('./lib/crunchyroll-termine.ts')
const { vollstaendigDeutsch } = await import('./lib/crunchyroll-vollstaendig.ts')
const { discNummer } = await import('./lib/disc-termin.ts')
const { titelKern } = await import('./lib/disc-uebersicht.ts')
const { buyUrlNachVerschiebung } = await import('./lib/disc-ean.ts')
const { baueEanHaendlerWege } = await import('./lib/disc-haendler-weg.ts')
const { setzeMarkenFuerPruefung } = await import('./lib/anisearch-marke.ts')

// ---------------------------------------------------------------- nameKern
function pruefeNameKern(): void {
  gleich('nameKern: Kleinbuchstaben, Wörter mit einem Leerzeichen', nameKern('Attack on Titan'), 'attack on titan')
  gleich('nameKern: Apostroph trennt Wörter', nameKern("Narumi's Week at Work"), 'narumi s week at work')
  gleich('nameKern: Satzzeichen vorn, hinten und doppelt', nameKern('  --Foo!!Bar  '), 'foo bar')
  gleich('nameKern: Bindestrich und Großschreibung', nameKern('ONE-PUNCH MAN'), 'one punch man')
  gleich('nameKern: Ziffern bleiben', nameKern('Mob Psycho 100 II'), 'mob psycho 100 ii')
  gleich('nameKern: Umlaut und Akzent sind keine a-z (werden zu Trennern)', nameKern('Café Übel'), 'caf bel')
  gleich('nameKern: nur Satzzeichen ergibt leer', nameKern('!!!'), '')
  gleich('nameKern: nur Schriftzeichen außerhalb a-z ergibt leer', nameKern('日本'), '')
  gleich('nameKern: leerer Name', nameKern(''), '')
}

// ---------------------------------------------------------------- zerlege
function pruefeZerlege(): void {
  gleich('zerlege: nur „Staffel 3“', zerlege('Staffel 3'), { nr: 3, kern: '' })
  gleich('zerlege: „Season 2“ am Ende', zerlege('My Hero Academia Season 2'), { nr: 2, kern: 'my hero academia' })
  gleich('zerlege: Großschreibung, Umlaut, Zeichen im Rest', zerlege('SEASON 12: Übel-Welt'), { nr: 12, kern: 'übel welt' })
  gleich('zerlege: „Season2“ ohne Leerzeichen', zerlege('Re:Zero Season2'), { nr: 2, kern: 're zero' })
  gleich('zerlege: Nummer 0 ist eine Nummer, kein Fehlen', zerlege('Season 0'), { nr: 0, kern: '' })
  gleich('zerlege: Ordinalform „3rd Season“ ist hier keine Nummer', zerlege('Attack on Titan 3rd Season'), { nr: null, kern: 'attack on titan 3rd season' })
  gleich('zerlege: nur die erste Nennung wird entfernt', zerlege('Show Staffel 1 Staffel 2'), { nr: 1, kern: 'show staffel 2' })
  gleich('zerlege: Buchstabe hinter der Ziffer ist keine Nummer', zerlege('Staffel 3a'), { nr: null, kern: 'staffel 3a' })
  gleich('zerlege: Bindestrich statt Leerzeichen ist keine Nummer', zerlege('Kein Season-3'), { nr: null, kern: 'kein season 3' })
  gleich('zerlege: Wortteil „Midseason“ ist keine Staffel', zerlege('Midseason 3'), { nr: null, kern: 'midseason 3' })
  gleich('zerlege: Satzzeichen mit Leerzeichen im Rest werden zu einem Trenner', zerlege('Foo: Bar Season 1'), { nr: 1, kern: 'foo bar' })
  gleich('zerlege: leerer Name', zerlege(''), { nr: null, kern: '' })
}

// ---------------------------------------------------------------- crunchyrollAdressen
const stream = (url: string, extra: { platform?: string; dub?: boolean } = {}) => ({
  platform: extra.platform ?? 'crunchyroll',
  url,
  ...(extra.dub === undefined ? {} : { dub: extra.dub }),
})
const mitStreams = (...streams: ReturnType<typeof stream>[]): Title => ({ streams }) as unknown as Title

function pruefeCrunchyrollAdressen(): void {
  const titel = [
    mitStreams(
      stream('https://www.crunchyroll.com/series/A1/eins'),
      stream('https://crunchyroll.com/series/B2'),
      stream('https://www.amazon.de/dp/B0C9H2BQWM?ref=crunchyroll'),
      stream('https://evilcrunchyroll.com/series/C3'),
      stream('kein-link'),
      stream('https://www.crunchyroll.com/series/N4', { platform: 'netflix' }),
    ),
    mitStreams(stream('https://www.crunchyroll.com/series/A1/eins'), stream('https://beta.crunchyroll.com/series/D5')),
  ]
  gleich(
    'crunchyrollAdressen: nur Host crunchyroll.com und Unterhosts, einmal je Adresse',
    [...crunchyrollAdressen(titel, false)],
    ['https://www.crunchyroll.com/series/A1/eins', 'https://crunchyroll.com/series/B2', 'https://beta.crunchyroll.com/series/D5'],
  )
  const beantwortet = [
    mitStreams(
      stream('https://www.crunchyroll.com/series/E6', { dub: true }),
      stream('https://www.crunchyroll.com/series/F7', { dub: false }),
      stream('https://www.crunchyroll.com/series/G8'),
    ),
  ]
  gleich(
    'crunchyrollAdressen: ohne Schalter kommen beantwortete Adressen mit',
    [...crunchyrollAdressen(beantwortet, false)],
    ['https://www.crunchyroll.com/series/E6', 'https://www.crunchyroll.com/series/F7', 'https://www.crunchyroll.com/series/G8'],
  )
  gleich('crunchyrollAdressen: mit nurOffene fallen true und false weg, undefined bleibt', [...crunchyrollAdressen(beantwortet, true)], ['https://www.crunchyroll.com/series/G8'])
  gleich('crunchyrollAdressen: keine Titel', [...crunchyrollAdressen([], false)], [])
}

// ---------------------------------------------------------------- Crunchyroll-Blöcke
const folge = (nummer: number | undefined, laufend: number | undefined, verfuegbarAb: string | undefined): CrDeutscheFolge => ({
  guid: `g-${nummer ?? 'x'}-${laufend ?? 'x'}`,
  nummer,
  laufend,
  verfuegbarAb,
})
const block = (name: string, folgen: number, deutscheFolgen: CrDeutscheFolge[], fremd = 0): CrStaffel => ({
  name,
  folgen,
  kacheln: folgen,
  deutsch: deutscheFolgen.length,
  fremd,
  deutscheFolgen,
})
/** `null` heißt „Feld fehlt“ (ein weggelassener Wert nähme den Standard). */
const serie = (staffeln: CrStaffel[] | undefined, katalog: string | null = 'de', geprueftAm: string | null = '2026-09-21T10:00:00Z'): CrSerie => ({
  url: 'https://www.crunchyroll.com/series/TEST1/test',
  katalog: katalog ?? undefined,
  staffeln,
  geprueftAm: geprueftAm as string,
})
const durchgezaehlt = (n: number): CrDeutscheFolge[] => Array.from({ length: n }, (_, i) => folge(i + 1, i + 1, undefined))

const titelMitFolgen = (id: number, titleEn: string, episodes: number | undefined): Title => ({ id, titleEn, episodes }) as unknown as Title

function pruefeBeurteileTeilblock(): void {
  const erster = titelMitFolgen(900101, 'Alicization War of Underworld', 12)
  const zweiter = titelMitFolgen(900102, 'Alicization War of Underworld Part 2', 11)
  const grund = (name: string, n: number, a: number, b: number) => `Block „${name}" ist mit ${n} Folgen restlos deutsch und deckt ${a} + ${b} unserer Folgen`
  const soll = [
    { titleId: 900101, dub: true, grund: grund('Alicization War of Underworld', 23, 12, 11) },
    { titleId: 900102, dub: true, grund: grund('Alicization War of Underworld', 23, 12, 11) },
  ]
  const ganz = block('Alicization War of Underworld', 23, durchgezaehlt(23))
  gleich('beurteileTeilblock: Block zerfällt in zwei Titel, beide deutsch', beurteileTeilblock(serie([ganz]), [erster, zweiter]), soll)
  gleich('beurteileTeilblock: Reihenfolge der Titel egal, Urteil erst Kopf dann Teil 2', beurteileTeilblock(serie([ganz]), [zweiter, erster]), soll)
  const unsortiert = block('Alicization War of Underworld', 23, [...durchgezaehlt(23)].reverse())
  gleich('beurteileTeilblock: Folgennummern unsortiert werden sortiert', beurteileTeilblock(serie([unsortiert]), [erster, zweiter]).length, 2)
  gleich('beurteileTeilblock: Kennzeichnung (German Dub) im Blocknamen wird abgezogen', beurteileTeilblock(serie([block('Alicization War of Underworld (German Dub)', 23, durchgezaehlt(23))]), [erster, zweiter]).length, 2)
  gleich('beurteileTeilblock: Katalog us', beurteileTeilblock(serie([ganz], 'us'), [erster, zweiter]), [])
  gleich('beurteileTeilblock: Katalog nicht belegt', beurteileTeilblock(serie([ganz], null), [erster, zweiter]), [])
  gleich('beurteileTeilblock: nur ein Titel', beurteileTeilblock(serie([ganz]), [erster]), [])
  gleich('beurteileTeilblock: keine Staffeln', beurteileTeilblock(serie(undefined), [erster, zweiter]), [])
  gleich('beurteileTeilblock: Block mit fremdsprachiger Folge', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, durchgezaehlt(23), 1)]), [erster, zweiter]), [])
  gleich('beurteileTeilblock: Block meldet 24 Folgen, 23 deutsch', beurteileTeilblock(serie([block('Alicization War of Underworld', 24, durchgezaehlt(23))]), [erster, zweiter]), [])
  gleich('beurteileTeilblock: keine deutsche Folge', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, [])]), [erster, zweiter]), [])
  const ab2 = Array.from({ length: 23 }, (_, i) => folge(i + 2, i + 2, undefined))
  gleich('beurteileTeilblock: Zählung beginnt bei 2', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, ab2)]), [erster, zweiter]), [])
  const luecke = [...durchgezaehlt(22), folge(24, 24, undefined)]
  gleich('beurteileTeilblock: Lücke in der Zählung (letzte Nummer 24 bei 23 Folgen)', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, luecke)]), [erster, zweiter]), [])
  const ohneNummer = [...durchgezaehlt(22), folge(undefined, undefined, undefined)]
  gleich('beurteileTeilblock: Folge ohne Nummer zählt nicht mit', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, ohneNummer)]), [erster, zweiter]), [])
  gleich('beurteileTeilblock: 11 + 11 passt nicht zu 23', beurteileTeilblock(serie([ganz]), [erster, titelMitFolgen(900102, 'Alicization War of Underworld Part 2', 10)]), [])
  gleich('beurteileTeilblock: 12 + 12 passt nicht zu 23', beurteileTeilblock(serie([ganz]), [erster, titelMitFolgen(900102, 'Alicization War of Underworld Part 2', 12)]), [])
  gleich('beurteileTeilblock: Teil 2 ohne Folgenzahl', beurteileTeilblock(serie([ganz]), [erster, titelMitFolgen(900102, 'Alicization War of Underworld Part 2', undefined)]), [])
  gleich('beurteileTeilblock: Kopf ohne Folgenzahl', beurteileTeilblock(serie([ganz]), [titelMitFolgen(900101, 'Alicization War of Underworld', undefined), zweiter]), [])
  gleich('beurteileTeilblock: kein Titel trägt den Blocknamen', beurteileTeilblock(serie([ganz]), [titelMitFolgen(900103, 'Anderer Titel Eins', 12), titelMitFolgen(900104, 'Anderer Titel Zwei', 11)]), [])
  const zweiKoepfe = [erster, titelMitFolgen(900105, 'Alicization War of Underworld', 11), zweiter]
  gleich('beurteileTeilblock: zwei Titel tragen den Blocknamen', beurteileTeilblock(serie([ganz]), zweiKoepfe), [])
  gleich('beurteileTeilblock: kein zweiter Teil mit Zusatz', beurteileTeilblock(serie([ganz]), [erster, titelMitFolgen(900106, 'Alicization War of Underworld', 11)]), [])
  gleich('beurteileTeilblock: Zusatz davor statt dahinter ist kein Teil 2', beurteileTeilblock(serie([ganz]), [erster, titelMitFolgen(900110, 'Der Alicization War of Underworld Teil 2', 11)]), [])
  const nullBeginn = [folge(0, 0, undefined), ...Array.from({ length: 22 }, (_, i) => folge(i + 2, i + 2, undefined))]
  gleich('beurteileTeilblock: erste Nummer 0, letzte 23 bei 23 Folgen', beurteileTeilblock(serie([block('Alicization War of Underworld', 23, nullBeginn)]), [erster, zweiter]), [])
  gleich('beurteileTeilblock: Kopf mit 0 Folgen, Teil 2 mit 23', beurteileTeilblock(serie([ganz]), [titelMitFolgen(900101, 'Alicization War of Underworld', 0), titelMitFolgen(900102, 'Alicization War of Underworld Part 2', 23)]), [])
  gleich('beurteileTeilblock: Kopf mit 23 Folgen, Teil 2 mit 0', beurteileTeilblock(serie([ganz]), [titelMitFolgen(900101, 'Alicization War of Underworld', 23), titelMitFolgen(900102, 'Alicization War of Underworld Part 2', 0)]), [])
  const dritter = titelMitFolgen(900107, 'Alicization War of Underworld OVAs', 2)
  gleich('beurteileTeilblock: zwei Titel mit Zusatz', beurteileTeilblock(serie([ganz]), [erster, zweiter, dritter]), [])
  const kurz8 = (n: string, a: number, b: number) => [titelMitFolgen(900108, n, a), titelMitFolgen(900109, `${n} 2`, b)]
  gleich('beurteileTeilblock: Blockname mit genau 8 Zeichen reicht', beurteileTeilblock(serie([block('Abcdefgh', 5, durchgezaehlt(5))]), kurz8('Abcdefgh', 3, 2)).length, 2)
  gleich('beurteileTeilblock: Blockname mit 7 Zeichen reicht nicht', beurteileTeilblock(serie([block('Abcdefg', 5, durchgezaehlt(5))]), kurz8('Abcdefg', 3, 2)), [])
  const ueber = [
    block('Sonstiges', 3, durchgezaehlt(3), 1),
    ganz,
  ]
  gleich('beurteileTeilblock: ein unpassender Block hindert den nächsten nicht', beurteileTeilblock(serie(ueber), [erster, zweiter]).length, 2)
}

const Tag = {
  eins: '2026-10-01T15:00:00Z',
  zwei: '2026-10-08T15:00:00Z',
  nachtDrei: '2026-10-15T22:30:00Z',
} as const

function pruefeBlockZumTermin(): void {
  const a = block('S1', 3, [folge(1, 1, Tag.eins), folge(2, 2, Tag.zwei), folge(3, 3, Tag.nachtDrei)])
  const treffer = (s: CrSerie, beob: Record<number, string>) => {
    const t = blockZumTermin(s, beob)
    return t ? { name: t.st.name, zaehlung: t.zaehlung } : undefined
  }
  gleich('blockZumTermin: eine beobachtete Folge am selben Tag', treffer(serie([a]), { 1: '2026-10-01' }), { name: 'S1', zaehlung: 'nummer' })
  gleich('blockZumTermin: Berliner Tag, nicht UTC (22:30 UTC ist schon der Folgetag)', treffer(serie([a]), { 3: '2026-10-16' }), { name: 'S1', zaehlung: 'nummer' })
  gleich('blockZumTermin: der UTC-Tag stimmt nicht', treffer(serie([a]), { 3: '2026-10-15' }), undefined)
  gleich('blockZumTermin: zwei gemeinsame Folgen, beide stimmen', treffer(serie([a]), { 1: '2026-10-01', 2: '2026-10-08' }), { name: 'S1', zaehlung: 'nummer' })
  gleich('blockZumTermin: zwei gemeinsame Folgen, eine weicht ab', treffer(serie([a]), { 1: '2026-10-01', 2: '2026-10-09' }), undefined)
  gleich('blockZumTermin: Folge außerhalb des Blocks wird übergangen', treffer(serie([a]), { 1: '2026-10-01', 9: '2026-12-01' }), { name: 'S1', zaehlung: 'nummer' })
  gleich('blockZumTermin: keine gemeinsame Folge', treffer(serie([a]), { 9: '2026-12-01' }), undefined)
  gleich('blockZumTermin: nichts beobachtet', treffer(serie([a]), {}), undefined)
  gleich('blockZumTermin: Katalog us', treffer(serie([a], 'us'), { 1: '2026-10-01' }), undefined)
  gleich('blockZumTermin: Katalog nicht belegt', treffer(serie([a], null), { 1: '2026-10-01' }), undefined)
  gleich('blockZumTermin: keine Staffeln', treffer(serie(undefined), { 1: '2026-10-01' }), undefined)

  const laufend = block('S3', 3, [folge(49, 1, Tag.eins), folge(50, 2, Tag.zwei), folge(51, 3, Tag.nachtDrei)])
  gleich('blockZumTermin: Stelle im Block, wenn Crunchyrolls Nummer nicht passt', treffer(serie([laufend]), { 2: '2026-10-08' }), { name: 'S3', zaehlung: 'laufend' })
  gleich('blockZumTermin: Crunchyrolls Nummer auch im zweiten Block', treffer(serie([laufend]), { 50: '2026-10-08' }), { name: 'S3', zaehlung: 'nummer' })
  const beides = block('S4', 2, [folge(1, 1, Tag.eins), folge(2, 2, Tag.zwei)])
  gleich('blockZumTermin: passen beide Zählungen, gilt die Crunchyroll-Nummer', treffer(serie([beides]), { 1: '2026-10-01' }), { name: 'S4', zaehlung: 'nummer' })

  const anders = block('S5', 1, [folge(1, 1, '2026-11-05T15:00:00Z')])
  gleich('blockZumTermin: zwei Blöcke, nur einer passt', treffer(serie([anders, a]), { 1: '2026-10-01' }), { name: 'S1', zaehlung: 'nummer' })
  const zwilling = block('S1b', 3, [folge(1, 1, Tag.eins), folge(2, 2, Tag.zwei)])
  gleich('blockZumTermin: zwei Blöcke passen, keine eindeutige Wahl', treffer(serie([a, zwilling]), { 1: '2026-10-01' }), undefined)

  const undatiert = block('S6', 2, [folge(1, 1, undefined), folge(2, 2, Tag.zwei)])
  gleich('blockZumTermin: Folge ohne Datum zählt nicht', treffer(serie([undatiert]), { 1: '2026-10-01' }), undefined)
  gleich('blockZumTermin: andere Folge mit Datum zählt', treffer(serie([undatiert]), { 2: '2026-10-08' }), { name: 'S6', zaehlung: 'nummer' })
  const nullNummer = block('S7', 1, [folge(0, 0, Tag.eins)])
  gleich('blockZumTermin: Nummer 0 ist keine Nummer', treffer(serie([nullNummer]), { 0: '2026-10-01' }), undefined)
  const kaputt = block('S8', 1, [folge(1, 1, 'kein-datum')])
  gleich('blockZumTermin: unlesbares Datum passt nie', treffer(serie([kaputt]), { 1: '2026-10-01' }), undefined)
}

function pruefeVollstaendigDeutsch(): void {
  const stand = '2026-09-21T10:00:00Z'
  const zwei = [block('S1', 12, durchgezaehlt(12)), block('S2', 12, durchgezaehlt(12))]
  const mitStart = (id: number, omuAb: string | undefined): Title =>
    ({ id, ankuendigung: omuAb ? { platform: 'crunchyroll', omuAb, synchro: 'angekuendigt', quellen: ['https://example.org/q'], stand: '2026-09-01' } : undefined }) as unknown as Title
  const urteil = (id: number, n: number) => ({ titleId: id, dub: true, grund: `alle ${n} Blöcke vollständig deutsch` })
  gleich(
    'vollstaendigDeutsch: zwei Titel ohne Ankündigung, beide deutsch',
    vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900201, undefined), mitStart(900202, undefined)]),
    [urteil(900201, 2), urteil(900202, 2)],
  )
  gleich('vollstaendigDeutsch: Zahl der Blöcke steht im Grund', vollstaendigDeutsch(serie(zwei, 'de', stand), [zwei[0]!], [mitStart(900203, undefined)]), [urteil(900203, 1)])
  gleich('vollstaendigDeutsch: Start nach der Prüfung bleibt ohne Urteil', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900204, '2026-09-26')]), [])
  gleich('vollstaendigDeutsch: Start einen Tag nach der Prüfung bleibt ohne Urteil', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900205, '2026-09-22')]), [])
  gleich('vollstaendigDeutsch: Start am Tag der Prüfung zählt als vorhanden', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900206, '2026-09-21')]), [urteil(900206, 2)])
  gleich('vollstaendigDeutsch: Start vor der Prüfung zählt als vorhanden', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900207, '2026-09-20')]), [urteil(900207, 2)])
  gleich(
    'vollstaendigDeutsch: gemischt, nur der spätere Start fällt weg, Reihenfolge bleibt',
    vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900208, undefined), mitStart(900209, '2026-09-26'), mitStart(900210, '2026-09-01')]),
    [urteil(900208, 2), urteil(900210, 2)],
  )
  gleich('vollstaendigDeutsch: Ankündigung nur in der Datei (nicht am Titel) wird gelesen', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, [mitStart(900261, undefined)]), [])
  gleich('vollstaendigDeutsch: ohne Prüfdatum gibt es nichts zu vergleichen', vollstaendigDeutsch(serie(zwei, 'de', null), zwei, [mitStart(900211, '2026-12-01')]), [urteil(900211, 2)])
  gleich('vollstaendigDeutsch: keine Titel', vollstaendigDeutsch(serie(zwei, 'de', stand), zwei, []), [])
}

// ---------------------------------------------------------------- discNummer
function pruefeDiscNummer(): void {
  gleich('discNummer: Box in einer Adresse', discNummer('/dragon-ball-z-box-4-termin/'), { art: 'box', nr: 4 })
  gleich('discNummer: führende Null, Bruch dahinter', discNummer('Box 04/10 (Uncut)'), { art: 'box', nr: 4 })
  gleich('discNummer: Volume mit Null', discNummer('Volume 03'), { art: 'vol', nr: 3 })
  gleich('discNummer: Vol. mit Punkt, Großschreibung', discNummer('VOL.12'), { art: 'vol', nr: 12 })
  gleich('discNummer: Vol ohne Trenner', discNummer('Vol1'), { art: 'vol', nr: 1 })
  gleich('discNummer: Unterstrich als Trenner', discNummer('Box_5'), { art: 'box', nr: 5 })
  gleich('discNummer: erste Nennung gewinnt', discNummer('Box 2 Vol 3'), { art: 'box', nr: 2 })
  gleich('discNummer: Staffel davor, Vol dahinter', discNummer('Staffel 2 - Vol. 1/3'), { art: 'vol', nr: 1 })
  gleich('discNummer: Nummer 0', discNummer('Box 0'), { art: 'box', nr: 0 })
  gleich('discNummer: zwei Ziffern sind die Grenze', discNummer('Box 99'), { art: 'box', nr: 99 })
  gleich('discNummer: dreistellig ist keine Nummer', discNummer('Box 123'), null)
  gleich('discNummer: „Komplettbox“ ist keine Box mit Nummer', discNummer('Komplettbox 2'), null)
  gleich('discNummer: Wortteil „subvol“ zählt nicht', discNummer('subvol 3'), null)
  gleich('discNummer: „Volumes“ ist nicht Volume', discNummer('Volumes 3'), null)
  gleich('discNummer: Box ohne Zahl', discNummer('Box'), null)
  gleich('discNummer: leer', discNummer(''), null)
}

// ---------------------------------------------------------------- titelKern
function pruefeTitelKern(): void {
  gleich('titelKern: Füllwörter, Einbuchstabiges, Zahl und Klammer fallen weg', titelKern('Dragon Ball Z – Box 4 (Uncut)'), ['dragon', 'ball'])
  gleich('titelKern: nur Füllwörter ergibt leer', titelKern('The Ultimate Edition Blu-ray'), [])
  gleich('titelKern: Staffel, Vol und Bruch fallen weg, zwei Buchstaben bleiben', titelKern('Attack on Titan: Staffel 2 – Vol. 1/3'), ['attack', 'on', 'titan'])
  gleich('titelKern: Umlaut bleibt, „part2“ ist kein Füllwort, „4K“ schon', titelKern('Überflieger Part2 4K'), ['überflieger', 'part2'])
  gleich('titelKern: „2nd“ ist keine reine Zahl, „season“ ein Füllwort', titelKern('Dr. Stone 2nd Season'), ['dr', 'stone', '2nd'])
  gleich('titelKern: Verschachtelte Klammer entfernt nur bis zur ersten schließenden', titelKern('x (a (b) cc) y'), ['cc'])
  gleich('titelKern: „Box-Set“ lässt „set“ stehen', titelKern('Box-Set'), ['set'])
  gleich('titelKern: Großschreibung wird angeglichen', titelKern('NARUTO SHIPPUDEN'), ['naruto', 'shippuden'])
  gleich('titelKern: mehrere Klammern, alle fallen weg', titelKern('Foo (aa) Bar (bb)'), ['foo', 'bar'])
  gleich(
    'titelKern: jedes Füllwort der Liste fällt weg',
    titelKern('vol volume staffel season teil part box komplettbox komplettset gesamtausgabe edition ultimate limited collectors film the movie der die das und bundle sammelschuber blu ray dvd 4k uhd steelbook serie komplett'),
    [],
  )
  gleich('titelKern: mehrstellige Zahl fällt weg', titelKern('Mob Psycho 100'), ['mob', 'psycho'])
  gleich('titelKern: leer', titelKern(''), [])
}

// ---------------------------------------------------------------- buyUrlNachVerschiebung
const index = (ausgaben: DiscIndex['ausgaben'], artikel: DiscIndex['artikel'], asin: Record<string, string> = { '4020628000001': 'B0LIBDR001' }): DiscIndex => ({ ausgaben, artikel, asin })
const eineAusgabe = index(
  {
    '42': [
      {
        datum: '2026-12-10',
        url: 'https://www.anisearch.de/article/111',
        kurz: 'Box 1',
        format: 'Blu-ray',
      },
    ],
  },
  {
    '111': {
      ean: '4020628000001',
      publisher: 'Kazé Deutschland',
      umfang: '3 Discs',
    },
  },
)
const amazonSuche = 'https://www.amazon.de/s?k=Conan+Box+1'

function pruefeBuyUrlNachVerschiebung(): void {
  const ean = 'https://www.amazon.de/dp/B0LIBDR001'
  gleich('buyUrlNachVerschiebung: Namenssuche wird durch die Produktseite der EAN ersetzt', buyUrlNachVerschiebung(amazonSuche, 42, '2026-12-10', eineAusgabe), ean)
  gleich('buyUrlNachVerschiebung: Amazon-Handlink wird ersetzt', buyUrlNachVerschiebung('https://www.amazon.de/dp/B0C9H2BQWM', 42, '2026-12-10', eineAusgabe), ean)
  gleich('buyUrlNachVerschiebung: Amazon ohne www wird ersetzt', buyUrlNachVerschiebung('https://amazon.de/dp/B0C9H2BQWM', 42, '2026-12-10', eineAusgabe), ean)
  gleich('buyUrlNachVerschiebung: EAN ohne bekannte ASIN, Link bleibt', buyUrlNachVerschiebung(amazonSuche, 42, '2026-12-10', { ...eineAusgabe, asin: {} }), amazonSuche)
  gleich('buyUrlNachVerschiebung: kein Link, keine Ergänzung', buyUrlNachVerschiebung(undefined, 42, '2026-12-10', eineAusgabe), undefined)
  gleich('buyUrlNachVerschiebung: leerer Link bleibt leer', buyUrlNachVerschiebung('', 42, '2026-12-10', eineAusgabe), '')
  gleich('buyUrlNachVerschiebung: fremder Händler bleibt', buyUrlNachVerschiebung('https://www.rightstuf.com/p/1', 42, '2026-12-10', eineAusgabe), 'https://www.rightstuf.com/p/1')
  gleich('buyUrlNachVerschiebung: Händler mit „amazon“ im Namen bleibt', buyUrlNachVerschiebung('https://www.notamazon.de/p/1', 42, '2026-12-10', eineAusgabe), 'https://www.notamazon.de/p/1')
  gleich('buyUrlNachVerschiebung: Amazon ohne https gilt als fremd und bleibt', buyUrlNachVerschiebung('http://www.amazon.de/dp/B0C9H2BQWM', 42, '2026-12-10', eineAusgabe), 'http://www.amazon.de/dp/B0C9H2BQWM')
  gleich('buyUrlNachVerschiebung: am neuen Tag keine Ausgabe, Link bleibt', buyUrlNachVerschiebung(amazonSuche, 42, '2026-12-11', eineAusgabe), amazonSuche)
  gleich('buyUrlNachVerschiebung: anderer Titel, Link bleibt', buyUrlNachVerschiebung(amazonSuche, 43, '2026-12-10', eineAusgabe), amazonSuche)
  gleich('buyUrlNachVerschiebung: Titel ohne Kennung, Link bleibt', buyUrlNachVerschiebung(amazonSuche, undefined, '2026-12-10', eineAusgabe), amazonSuche)
  const zwei = index(
    {
      '42': [
        { datum: '2026-12-10', url: 'https://www.anisearch.de/article/111', kurz: 'Box 1', format: 'Blu-ray' },
        { datum: '2026-12-10', url: 'https://www.anisearch.de/article/112', kurz: 'Box 2', format: 'Blu-ray' },
      ],
    },
    { '111': { ean: '4020628000001', publisher: 'Kazé Deutschland', umfang: '3 Discs' }, '112': { ean: '4020628000002', publisher: 'Kazé Deutschland', umfang: '3 Discs' } },
  )
  gleich('buyUrlNachVerschiebung: zwei verschiedene Ausgaben am Tag, Link bleibt', buyUrlNachVerschiebung(amazonSuche, 42, '2026-12-10', zwei), amazonSuche)
  const ohneEan = index(eineAusgabe.ausgaben, { '111': { publisher: 'Kazé Deutschland', umfang: '3 Discs' } })
  gleich('buyUrlNachVerschiebung: Ausgabe ohne EAN, Link bleibt', buyUrlNachVerschiebung(amazonSuche, 42, '2026-12-10', ohneEan), amazonSuche)
}

// ---------------------------------------------------------------- baueEanHaendlerWege
const aniSearchWeg = { name: 'aniSearch', url: 'https://www.anisearch.de/anime/1', kind: 'info' }
const nurAniSearch = (id: number, extra: Record<string, unknown> = {}): Title =>
  ({
    id,
    streams: [],
    watchLinks: [aniSearchWeg],
    ...extra,
  }) as unknown as Title

function schreibeKulisse(): void {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const ausgabe = (artikel: string, datum: string) => ({ datum, url: `https://www.anisearch.de/article/${artikel}`, kurz: `K${artikel}`, format: 'Blu-ray' })
  writeFileSync(
    join(wurzel, 'data', 'disc-ausgaben.json'),
    JSON.stringify({
      '900301': [ausgabe('301', '2026-12-10')],
      '900302': [ausgabe('302', '2026-12-10')],
      '900303': [ausgabe('303', '2026-12-10')],
      '900304': [ausgabe('304', '2026-12-10')],
      '900305': [ausgabe('305', '2026-12-10')],
      '900306': [ausgabe('306', '2026-12-10')],
      '900307': [ausgabe('307', '2026-12-10')],
      '900308': [ausgabe('308', '2026-12-10')],
      '900309': [ausgabe('309', '2026-12-10')],
    }),
  )
  const artikel = (ean: string, audio: string[], enthalten: { anisearchId: number; typ: string }[] = []) => ({ ean, publisher: 'Kazé Deutschland', umfang: '2 Discs', audio, enthalten })
  writeFileSync(
    join(wurzel, 'data', 'anisearch-artikel.json'),
    JSON.stringify({
      '301': artikel('4020628000301', ['Deutsch (DTS-HD 2.0)', 'Japanisch (DTS-HD 2.0)']),
      '302': artikel('4020628000302', ['Japanisch (DTS-HD 2.0)']),
      '303': artikel('4020628000303', ['Deutsch (DTS-HD 2.0)']),
      '304': artikel('4020628000304', ['Deutsch (DTS-HD 2.0)'], [{ anisearchId: 8, typ: 'Bonus' }, { anisearchId: 9, typ: 'TV-Serie' }]),
      '305': artikel('4020628000305', ['Deutsch (DTS-HD 2.0)'], [{ anisearchId: 8, typ: 'Bonus' }, { anisearchId: 9, typ: 'TV-Serie' }]),
      '306': artikel('4020628000306', ['Deutsch (DTS-HD 2.0)'], [{ anisearchId: 8, typ: 'Bonus' }, { anisearchId: 9, typ: 'TV-Serie' }]),
      '307': artikel('4020628000307', ['Deutsch (DTS-HD 2.0)'], [{ anisearchId: 8, typ: 'Bonus' }, { anisearchId: 9, typ: 'TV-Serie' }]),
      '308': artikel('4020628000308', ['Deutsch (DTS-HD 2.0)']),
      '309': artikel('4020628000309', ['Deutsch (DTS-HD 2.0)']),
    }),
  )
  // 309 ohne ASIN: kein Weg, steht auf der Restliste
  writeFileSync(join(wurzel, 'data', 'disc-asin.json'), JSON.stringify({ zuordnung: { '4020628000301': 'B0LIBDR301', '4020628000306': 'B0LIBDR306', '4020628000308': 'B0LIBDR308' } }))
}

const amazonWeg = (asin: string) => ({ name: 'Amazon', url: `https://www.amazon.de/dp/${asin}`, kind: 'buy', zugang: 'kauf' })

function pruefeBaueEanHaendlerWege(): void {
  schreibeKulisse()
  setzeMarkenFuerPruefung({ '900306': 'd' })
  const mitEan = nurAniSearch(900301)
  const ohneDeutsch = nurAniSearch(900302)
  const mitStream = nurAniSearch(900303, { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }] })
  const mitHaendler = nurAniSearch(900303, { watchLinks: [aniSearchWeg, { name: 'Amazon', url: 'https://www.amazon.de/s?k=alt', kind: 'buy' }] })
  const bonus = nurAniSearch(900304, { anisearchId: 8 })
  const bonusEigen = nurAniSearch(900306, { anisearchId: 8 })
  const bonus2 = nurAniSearch(900307, { anisearchId: 8 })
  const mitEan2 = nurAniSearch(900308)
  const ohneAsin = nurAniSearch(900309)
  const ohneWeg = nurAniSearch(900305, { watchLinks: [] })
  const titel = new Map<number, Title>([
    [900301, mitEan],
    [900302, ohneDeutsch],
    [1, mitStream],
    [2, mitHaendler],
    [900304, bonus],
    [900306, bonusEigen],
    [900307, bonus2],
    [900308, mitEan2],
    [900309, ohneAsin],
    [3, ohneWeg],
  ])
  const zeilen = leise(() => baueEanHaendlerWege(titel))
  gleich('baueEanHaendlerWege: Titel mit deutscher Tonspur bekommt die Produktseite der EAN hinter den aniSearch-Weg', mitEan.watchLinks, [aniSearchWeg, amazonWeg('B0LIBDR301')])
  gleich('baueEanHaendlerWege: zweiter Titel mit ASIN bekommt seine Produktseite', mitEan2.watchLinks, [aniSearchWeg, amazonWeg('B0LIBDR308')])
  gleich('baueEanHaendlerWege: EAN ohne bekannte ASIN bekommt keinen Weg (keine Suche)', ohneAsin.watchLinks, [aniSearchWeg])
  gleich('baueEanHaendlerWege: Ausgabe ohne deutsche Tonspur bleibt', ohneDeutsch.watchLinks, [aniSearchWeg])
  gleich('baueEanHaendlerWege: Titel mit Stream bleibt', mitStream.watchLinks, [aniSearchWeg])
  gleich('baueEanHaendlerWege: Titel mit eigenem Händler bleibt', mitHaendler.watchLinks, [aniSearchWeg, { name: 'Amazon', url: 'https://www.amazon.de/s?k=alt', kind: 'buy' }])
  gleich('baueEanHaendlerWege: Bonus neben anderem Inhalt erbt die Tonspur nicht', bonus.watchLinks, [aniSearchWeg])
  gleich('baueEanHaendlerWege: Bonus mit eigener Synchro-Marke erbt sie', bonusEigen.watchLinks, [aniSearchWeg, amazonWeg('B0LIBDR306')])
  gleich('baueEanHaendlerWege: Titel ohne Weg bleibt ohne Weg', ohneWeg.watchLinks, [])
  gleich(
    'baueEanHaendlerWege: Meldung zählt drei gesetzte, einen ohne ASIN und zwei Bonus-Titel',
    zeilen,
    ['[pipeline] 3 Titel bekamen neben dem aniSearch-Artikel die Amazon-Produktseite der EAN, 1 nicht (ASIN unbekannt, Restliste: npm run data:disc:asin-offen; 2 nur als Bonus neben anderem Inhalt ohne eigene Marke: 900304, 900307)'],
  )
  gleich('baueEanHaendlerWege: leere Sammlung meldet null', leise(() => baueEanHaendlerWege(new Map())), [
    '[pipeline] 0 Titel bekamen neben dem aniSearch-Artikel die Amazon-Produktseite der EAN, 0 nicht (ASIN unbekannt, Restliste: npm run data:disc:asin-offen; 0 nur als Bonus neben anderem Inhalt ohne eigene Marke: –)',
  ])
  setzeMarkenFuerPruefung(undefined)
}

try {
  // Die Marken sind eingespeist; die Wegwerf-Wurzel hat keine Sammlerdatei dazu.
  setzeMarkenFuerPruefung({})
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(
    join(wurzel, 'data', 'ankuendigungen.yaml'),
    [
      'quellen: {}',
      'eintraege:',
      '  - anilistId: 900261',
      '    platform: crunchyroll',
      "    omuAb: '2026-12-01'",
      '    synchro: offen',
      "    stand: '2026-11-30'",
      '    quellen:',
      "      - 'https://example.org/q'",
      '',
    ].join('\n'),
  )
  pruefeNameKern()
  pruefeZerlege()
  pruefeCrunchyrollAdressen()
  pruefeBeurteileTeilblock()
  pruefeBlockZumTermin()
  pruefeVollstaendigDeutsch()
  pruefeDiscNummer()
  pruefeTitelKern()
  pruefeBuyUrlNachVerschiebung()
  pruefeBaueEanHaendlerWege()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-r: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-r: alle Prüfungen bestanden')
