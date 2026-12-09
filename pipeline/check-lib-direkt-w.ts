/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil W):
 * `inStufen` (offiziell-lauf), `robotsFrisch` (offiziell-stand), `schriftDatei` (og-schriften), `offenUrsache` (ohne-weg-offen),
 * `istStaffelMeldung` (pillen-luecken-hand), `mitUeberholtDurchTermin` (quelle-ueberholt), `katalogKomponenten` (rein-ids-grund),
 * `bearbeiteGruppe` (rohfolgen-ordnen), `schalterOderAbbruch` (schalter) und `eigeneLinks` (seiten-erreichbar).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), Zeitpunkte sind feste Zeichenketten, der Zuordner bekommt eingespeiste Anker.
 */
import { deflateSync } from 'node:zlib'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { Quelle, Release, Title } from '../shared/types.ts'
import type { AnkerErgebnis } from '../shared/folgen-anker.ts'
import type { JwBefund } from './lib/jw-vertrauen.ts'
import type { OhneWegEingabe } from './lib/ohne-weg.ts'
import type { Seite } from './lib/offiziell-seiten.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'
import type { ZuordnerKontext } from './lib/rohfolgen-ordnen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
/** Tiefer Vergleich ohne Rücksicht auf die Reihenfolge der Felder. */
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, isDeepStrictEqual(ist, soll), { ist, soll })
/** Führt `f` ohne Konsolenausgabe aus (der Zuordner meldet gehaltene Seiten auf `console.log`). */
function leise<T>(f: () => T): T {
  const alt = { log: console.log, warn: console.warn }
  console.log = () => {}
  console.warn = () => {}
  try {
    return f()
  } finally {
    console.log = alt.log
    console.warn = alt.warn
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-w-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { inStufen } = await import('./lib/offiziell-lauf.ts')
const { robotsFrisch } = await import('./lib/offiziell-stand.ts')
const { schriftDatei } = await import('./lib/og-schriften.ts')
const { offenUrsache } = await import('./lib/ohne-weg-offen.ts')
const { istStaffelMeldung } = await import('./lib/pillen-luecken-hand.ts')
const { mitUeberholtDurchTermin } = await import('./lib/quelle-ueberholt.ts')
const { katalogKomponenten } = await import('./lib/rein-ids-grund.ts')
const { bearbeiteGruppe } = await import('./lib/rohfolgen-ordnen.ts')
const { schalterOderAbbruch } = await import('./lib/schalter.ts')
const { eigeneLinks } = await import('./lib/seiten-erreichbar.ts')

// ---------- offiziell-lauf: inStufen ----------
function pruefeInStufen(): void {
  const seite = (host: string, muster: Seite['muster']): Seite => ({
    host,
    url: `https://${host}/news`,
    muster,
    sprache: 'de',
  })
  const hosts = (liste: Seite[]): string[] => liste.map((s) => s.host)
  const gemischt = [seite('h1', 'html'), seite('f1', 'feed'), seite('h2', 'html'), seite('j1', 'json'), seite('w1', 'wp'), seite('f2', 'feed')]
  gleich('inStufen: maschinenlesbare Muster zuerst, HTML danach, Reihenfolge je Stufe bleibt', hosts(inStufen(gemischt)), ['f1', 'j1', 'w1', 'f2', 'h1', 'h2'])
  gleich('inStufen: nur HTML bleibt unverändert', hosts(inStufen([seite('a', 'html'), seite('b', 'html')])), ['a', 'b'])
  gleich('inStufen: nur maschinenlesbar bleibt unverändert', hosts(inStufen([seite('a', 'wp'), seite('b', 'feed')])), ['a', 'b'])
  gleich('inStufen: leere Liste', inStufen([]), [])
  const eingabe = [seite('h', 'html'), seite('f', 'feed')]
  inStufen(eingabe)
  gleich('inStufen: die Eingabe wird nicht umgestellt', hosts(eingabe), ['h', 'f'])
  gleich('inStufen: eine Seite je Eintrag, nichts geht verloren', inStufen(gemischt).length, 6)
}

// ---------- offiziell-stand: robotsFrisch ----------
function pruefeRobotsFrisch(): void {
  const heute = '2026-12-08'
  gleich('robotsFrisch: kein Stand', robotsFrisch(undefined, heute), false)
  gleich('robotsFrisch: Stand ohne robots-Text', robotsFrisch({ robotsAm: '2026-12-07' }, heute), false)
  gleich('robotsFrisch: Text ohne Lesetag gilt als nie gelesen', robotsFrisch({ robots: 'User-agent: *' }, heute), false)
  gleich('robotsFrisch: gestern gelesen', robotsFrisch({ robots: 'User-agent: *', robotsAm: '2026-12-07' }, heute), true)
  gleich('robotsFrisch: heute gelesen', robotsFrisch({ robots: 'User-agent: *', robotsAm: '2026-12-08' }, heute), true)
  gleich('robotsFrisch: sechs Tage alt ist noch frisch', robotsFrisch({ robots: 'User-agent: *', robotsAm: '2026-12-02' }, heute), true)
  gleich('robotsFrisch: sieben Tage alt ist nicht mehr frisch', robotsFrisch({ robots: 'User-agent: *', robotsAm: '2026-12-01' }, heute), false)
  gleich('robotsFrisch: acht Tage alt', robotsFrisch({ robots: 'User-agent: *', robotsAm: '2026-11-30' }, heute), false)
  gleich('robotsFrisch: leerer Text (404, keine Regeln) zählt als gelesen', robotsFrisch({ robots: '', robotsAm: '2026-12-07' }, heute), true)
  gleich('robotsFrisch: leerer Text, aber sieben Tage alt', robotsFrisch({ robots: '', robotsAm: '2026-12-01' }, heute), false)
  gleich('robotsFrisch: ein Lesetag in der Zukunft ist nicht alt', robotsFrisch({ robots: 'x', robotsAm: '2026-12-10' }, heute), true)
}

// ---------- og-schriften: schriftDatei ----------
type WoffTabelle = { tag: string; daten: Buffer; pruef: number }
/** Eine kleine WOFF 1.0 mit ungepackten Tabellen (Aufbau wie `check-og-schriften.ts`). */
function baueWoff(tabellen: WoffTabelle[]): Buffer {
  const kopf = Buffer.alloc(44 + 20 * tabellen.length)
  kopf.write('wOFF', 0, 'ascii')
  kopf.writeUInt32BE(0x00010000, 4)
  kopf.writeUInt16BE(tabellen.length, 12)
  const teile: Buffer[] = [kopf]
  let pos = kopf.length
  tabellen.forEach((t, i) => {
    const gepackt = deflateSync(t.daten)
    const roh = gepackt.length < t.daten.length ? gepackt : t.daten
    const o = 44 + i * 20
    kopf.write(t.tag, o, 'ascii')
    kopf.writeUInt32BE(pos, o + 4)
    kopf.writeUInt32BE(roh.length, o + 8)
    kopf.writeUInt32BE(t.daten.length, o + 12)
    kopf.writeUInt32BE(t.pruef, o + 16)
    teile.push(roh)
    pos += roh.length
  })
  return Buffer.concat(teile)
}

function pruefeSchriftDatei(): void {
  const woff = baueWoff([
    { tag: 'name', daten: Buffer.from('ALTER-NAME'), pruef: 1 },
    { tag: 'head', daten: Buffer.from('HEADDATEN'), pruef: 2 },
  ])
  const fontsource = join(wurzel, 'node_modules', '@fontsource')
  mkdirSync(join(fontsource, 'unbounded', 'files'), { recursive: true })
  mkdirSync(join(fontsource, 'manrope', 'files'), { recursive: true })
  const titelQuelle = join(fontsource, 'unbounded', 'files', 'unbounded-latin-700-normal.woff')
  writeFileSync(titelQuelle, woff)
  writeFileSync(join(fontsource, 'manrope', 'files', 'manrope-latin-800-normal.woff'), woff)

  const titel = schriftDatei('titel')
  gleich('schriftDatei: Pfad liegt im Cache der Wurzel, Name aus der Pango-Familie', titel, join(wurzel, 'data', 'cache', 'og-schriften', 'AKtitel.ttf'))
  pruefe('schriftDatei: die TTF wurde beim ersten Aufruf geschrieben', existsSync(titel))
  const ttf = readFileSync(titel)
  gleich('schriftDatei: Flavor aus der WOFF übernommen', ttf.readUInt32BE(0), 0x00010000)
  gleich('schriftDatei: zwei Tabellen', ttf.readUInt16BE(4), 2)
  gleich('schriftDatei: Tabellen nach Tag sortiert', [ttf.toString('ascii', 12, 16), ttf.toString('ascii', 28, 32)], ['head', 'name'])
  pruefe('schriftDatei: die Kopftabelle steht unverändert in der TTF', ttf.includes(Buffer.from('HEADDATEN')))
  pruefe('schriftDatei: der Name der Datei steht als Familie in der name-Tabelle', ttf.includes(Buffer.from('AKtitel', 'utf16le').swap16()))
  pruefe('schriftDatei: der alte Name ist ersetzt', !ttf.includes(Buffer.from('ALTER-NAME')))

  writeFileSync(titel, 'MARKE')
  rmSync(titelQuelle)
  gleich('schriftDatei: zweiter Aufruf liefert denselben Pfad, ohne die Quelle zu lesen', schriftDatei('titel'), titel)
  gleich('schriftDatei: eine vorhandene TTF wird nicht neu geschrieben', readFileSync(titel, 'utf8'), 'MARKE')

  const fett = schriftDatei('fett')
  gleich('schriftDatei: andere Schrift, anderer Pfad und andere Quelle', fett, join(wurzel, 'data', 'cache', 'og-schriften', 'AKfett.ttf'))
  pruefe('schriftDatei: die Familie der zweiten Schrift steht in ihrer name-Tabelle', readFileSync(fett).includes(Buffer.from('AKfett', 'utf16le').swap16()))
  let geworfen = ''
  try {
    schriftDatei('marke')
  } catch (e) {
    geworfen = (e as NodeJS.ErrnoException).code ?? String(e)
  }
  gleich('schriftDatei: fehlt Datei und Quelle, bricht der Aufruf ab', geworfen, 'ENOENT')
  pruefe('schriftDatei: bei fehlender Quelle bleibt keine halbe TTF zurück', !existsSync(join(wurzel, 'data', 'cache', 'og-schriften', 'AKmarke.ttf')))
}

// ---------- ohne-weg-offen: offenUrsache ----------
function pruefeOffenUrsache(): void {
  const heute = '2026-12-08'
  const frisch = '2026-12-01'
  const handbeleg = (anilistId: number, dub: boolean): OhneWegEingabe['handbelege'][number] => ({ anilistId, platform: 'primevideo', url: 'https://example.org/x', dub, checkedAt: '2026-12-01' }) as DubCheck
  const befund = (teil: Partial<JwBefund>): JwBefund => ({ geprueftAm: frisch, angebote: [], ...teil })
  const eingabe = (justwatch: Record<string, JwBefund>, handbelege: OhneWegEingabe['handbelege'] = []): OhneWegEingabe => ({
    titel: [],
    termine: [],
    handbelege,
    justwatch,
    discAusgaben: {},
    heute,
  })
  const geteilt = new Set<string>(['JW-GETEILT'])
  const ursache = (justwatch: Record<string, JwBefund>, handbelege: OhneWegEingabe['handbelege'] = []): string => offenUrsache({ id: 5 }, { eingabe: eingabe(justwatch, handbelege), geteilt })
  const abo = (audio?: string[], art = 'FLATRATE') => ({ anbieter: 'X', art, audio })

  gleich('offenUrsache: Handbeleg „deutsch“ geht vor jedem Befund', ursache({ '5': befund({ ohneTreffer: true }) }, [handbeleg(5, true)]), 'handbeleg-deutsch')
  gleich('offenUrsache: Handbeleg „deutsch“ auch ohne Befund', ursache({}, [handbeleg(5, true)]), 'handbeleg-deutsch')
  gleich('offenUrsache: ein Handbeleg „nein“ zählt nicht', ursache({}, [handbeleg(5, false)]), 'jw-kein-befund')
  gleich('offenUrsache: der Handbeleg eines anderen Titels zählt nicht', ursache({}, [handbeleg(6, true)]), 'jw-kein-befund')
  gleich('offenUrsache: ohne Befund', ursache({}), 'jw-kein-befund')
  gleich('offenUrsache: der Befund eines anderen Titels zählt nicht', ursache({ '6': befund({}) }), 'jw-kein-befund')

  gleich('offenUrsache: ohne Treffer, frisch', ursache({ '5': befund({ ohneTreffer: true }) }), 'jw-kein-treffer')
  gleich('offenUrsache: ohne Treffer, 27 Tage alt noch frisch', ursache({ '5': befund({ ohneTreffer: true, geprueftAm: '2026-11-11' }) }), 'jw-kein-treffer')
  gleich('offenUrsache: ohne Treffer, 28 Tage alt ist abgelaufen', ursache({ '5': befund({ ohneTreffer: true, geprueftAm: '2026-11-10' }) }), 'jw-abgelaufen')
  gleich('offenUrsache: ohne Treffer, verfehlt', ursache({ '5': befund({ ohneTreffer: true, verfehltAm: '2026-12-02' }) }), 'jw-verfehlt')
  gleich('offenUrsache: ohne Treffer, gleichnamiger Kandidat', ursache({ '5': befund({ ohneTreffer: true, namenTreffer: { gleicherName: true, jwId: 'J9' } }) }), 'jw-mehrdeutig')
  gleich('offenUrsache: Namenstreffer ohne gleichen Namen ist Suchrauschen', ursache({ '5': befund({ ohneTreffer: true, namenTreffer: { gleicherName: false, jwId: 'J9' } }) }), 'jw-kein-treffer')
  gleich('offenUrsache: Suchrauschen und alt', ursache({ '5': befund({ ohneTreffer: true, geprueftAm: '2026-11-01', namenTreffer: { jwId: 'J9' } }) }), 'jw-abgelaufen')
  gleich('offenUrsache: verfehlt geht vor mehrdeutig', ursache({ '5': befund({ ohneTreffer: true, verfehltAm: '2026-12-02', namenTreffer: { gleicherName: true } }) }), 'jw-verfehlt')
  gleich('offenUrsache: mehrdeutig geht vor abgelaufen', ursache({ '5': befund({ ohneTreffer: true, geprueftAm: '2026-11-01', namenTreffer: { gleicherName: true } }) }), 'jw-mehrdeutig')

  gleich('offenUrsache: mit Treffer, aber verfehlt', ursache({ '5': befund({ jwId: 'J1', verfehltAm: '2026-12-02', angebote: [abo(['de'])] }) }), 'jw-verfehlt')
  gleich('offenUrsache: Kennung hängt an einer zweiten TMDB-Reihe', ursache({ '5': befund({ jwId: 'JW-GETEILT', angebote: [abo(['de'])] }) }), 'jw-fremd')
  gleich('offenUrsache: eine nicht geteilte Kennung ist nicht fremd', ursache({ '5': befund({ jwId: 'JW-EIGEN', angebote: [abo(['de'])] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: ohne Kennung ist nichts fremd', ursache({ '5': befund({ angebote: [abo(['de'])] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: fremd geht vor abgelaufen', ursache({ '5': befund({ jwId: 'JW-GETEILT', geprueftAm: '2026-11-01' }) }), 'jw-fremd')
  gleich('offenUrsache: verfehlt geht vor fremd', ursache({ '5': befund({ jwId: 'JW-GETEILT', verfehltAm: '2026-12-02' }) }), 'jw-verfehlt')
  gleich('offenUrsache: mit Treffer, 28 Tage alt', ursache({ '5': befund({ jwId: 'J1', geprueftAm: '2026-11-10', angebote: [abo(['de'])] }) }), 'jw-abgelaufen')
  gleich('offenUrsache: mit Treffer, 27 Tage alt gilt noch', ursache({ '5': befund({ jwId: 'J1', geprueftAm: '2026-11-11', angebote: [abo(['de'])] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: heute geprüft', ursache({ '5': befund({ jwId: 'J1', geprueftAm: heute, angebote: [abo(['de'])] }) }), 'jw-gilt-abo-mit-deutsch')

  gleich('offenUrsache: Abo mit deutschem Ton', ursache({ '5': befund({ angebote: [abo(['en', 'de'])] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: Abo ohne Tonangabe (fehlt)', ursache({ '5': befund({ angebote: [abo(undefined)] }) }), 'jw-gilt-abo-ton-unbekannt')
  gleich('offenUrsache: Abo ohne Tonangabe (leer)', ursache({ '5': befund({ angebote: [abo([])] }) }), 'jw-gilt-abo-ton-unbekannt')
  gleich('offenUrsache: Abo nur mit anderem Ton', ursache({ '5': befund({ angebote: [abo(['en'])] }) }), 'jw-gilt-sonst')
  gleich('offenUrsache: deutscher Ton geht vor unbekanntem Ton', ursache({ '5': befund({ angebote: [abo(undefined), abo(['de'])] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: unbekannter Ton neben fremdem Ton', ursache({ '5': befund({ angebote: [abo(['en']), abo([])] }) }), 'jw-gilt-abo-ton-unbekannt')
  gleich('offenUrsache: Kauf mit deutschem Ton zählt nicht als Abo', ursache({ '5': befund({ angebote: [abo(['de'], 'BUY')] }) }), 'jw-gilt-sonst')
  gleich('offenUrsache: Leihe mit deutschem Ton zählt nicht als Abo', ursache({ '5': befund({ angebote: [abo(['de'], 'RENT')] }) }), 'jw-gilt-sonst')
  gleich('offenUrsache: Kino mit deutschem Ton zählt nicht als Abo', ursache({ '5': befund({ angebote: [abo(['de'], 'CINEMA')] }) }), 'jw-gilt-sonst')
  gleich('offenUrsache: Werbung und gratis zählen als Abo-Seite', ursache({ '5': befund({ angebote: [abo(['de'], 'ADS')] }) }), 'jw-gilt-abo-mit-deutsch')
  gleich('offenUrsache: ohne Angebote', ursache({ '5': befund({ angebote: [] }) }), 'jw-gilt-sonst')
  gleich('offenUrsache: Kauf ohne Tonangabe zählt nicht als unbekannter Abo-Ton', ursache({ '5': befund({ angebote: [abo(undefined, 'BUY')] }) }), 'jw-gilt-sonst')
  gleich(
    'offenUrsache: auch die Angebote einer Staffel zählen',
    ursache({ '5': befund({ angebote: [], staffeln: [{ nr: 2, angebote: [{ anbieter: 'X', art: 'FLATRATE', audio: ['de'] }] }] }) }),
    'jw-gilt-abo-mit-deutsch',
  )
}

// ---------- pillen-luecken-hand: istStaffelMeldung ----------
function pruefeIstStaffelMeldung(): void {
  gleich('istStaffelMeldung: Ja ohne Bereiche mit „alle N Folgen geprüft“', istStaffelMeldung({ dub: true, note: 'alle 24 Folgen geprüft' }), true)
  gleich('istStaffelMeldung: leere Bereichsliste ist keine Bereichsangabe', istStaffelMeldung({ dub: true, dubRanges: [], note: 'alle 24 Folgen geprüft' }), true)
  gleich('istStaffelMeldung: der Satz darf in längerem Text stehen', istStaffelMeldung({ dub: true, note: 'Prime: alle 12 Folgen geprüft, Ton Deutsch' }), true)
  gleich('istStaffelMeldung: mit Bereichen ist es eine Folgenmeldung', istStaffelMeldung({ dub: true, dubRanges: [{ from: 1, to: 12, dub: true }], note: 'alle 12 Folgen geprüft' }), false)
  gleich('istStaffelMeldung: ein Nein ist keine Staffel-Meldung', istStaffelMeldung({ dub: false, note: 'alle 24 Folgen geprüft' }), false)
  gleich('istStaffelMeldung: ohne Urteil ebenso nicht', istStaffelMeldung({ note: 'alle 24 Folgen geprüft' }), false)
  gleich('istStaffelMeldung: ohne Notiz', istStaffelMeldung({ dub: true }), false)
  gleich('istStaffelMeldung: andere Notiz', istStaffelMeldung({ dub: true, note: 'Folge 1 geprüft' }), false)
  gleich('istStaffelMeldung: ohne Zahl', istStaffelMeldung({ dub: true, note: 'alle Folgen geprüft' }), false)
  gleich('istStaffelMeldung: Großschreibung am Anfang gilt nicht', istStaffelMeldung({ dub: true, note: 'Alle 24 Folgen geprüft' }), false)
  gleich('istStaffelMeldung: zwei Leerzeichen statt der Zahl', istStaffelMeldung({ dub: true, note: 'alle  Folgen geprüft' }), false)
  gleich('istStaffelMeldung: andere Zählung als Folgen', istStaffelMeldung({ dub: true, note: 'alle 24 Titel geprüft' }), false)
  gleich('istStaffelMeldung: Zahl mit mehreren Stellen', istStaffelMeldung({ dub: true, note: 'alle 1146 Folgen geprüft' }), true)
}

// ---------- quelle-ueberholt: mitUeberholtDurchTermin ----------
function pruefeUeberholt(): void {
  const q = (name: string, teil: Partial<Quelle>): Quelle => ({ url: `https://example.org/${name}`, name, gesehenAm: '2026-11-01', ...teil }) as Quelle
  const lauf = (platform: string, termin: string, quellen: Quelle[], observed?: Record<number, string>): Quelle[] =>
    mitUeberholtDurchTermin({ platform, schedule: { firstEpisodeDate: termin, observed } } as unknown as Pick<Release, 'platform' | 'schedule'>, quellen)
  const alt = q('alt', { sagt: '2026-11-03' })
  const neu = q('neu', { sagt: '2026-11-10', stand: 'aktuell' })

  const a = lauf('adn', '2026-11-10', [alt, neu])
  gleich('mitUeberholtDurchTermin: abweichende Quelle wird überholt, Grund nennt den Termin', a[0], { ...alt, stand: 'ueberholt', grund: 'Termin: 2026-11-10' })
  pruefe('mitUeberholtDurchTermin: die stützende Quelle bleibt dieselbe', a[1] === neu)
  gleich('mitUeberholtDurchTermin: Länge und Reihenfolge bleiben', a.map((x) => x.name), ['alt', 'neu'])
  gleich('mitUeberholtDurchTermin: die Eingabe wird nicht verändert', alt, { url: 'https://example.org/alt', name: 'alt', gesehenAm: '2026-11-01', sagt: '2026-11-03' })

  gleich('mitUeberholtDurchTermin: ohne Stütze bleibt die Abweichung aktuell', lauf('adn', '2026-11-10', [alt]), [alt])
  gleich('mitUeberholtDurchTermin: leere Liste', lauf('adn', '2026-11-10', []), [])
  const b = lauf('adn', '2026-11-10', [alt], { 1: '2026-11-10' })
  gleich('mitUeberholtDurchTermin: Folge 1 am Termin beobachtet stützt allein', b[0], { ...alt, stand: 'ueberholt', grund: 'Folge 1 erschien am 2026-11-10' })
  gleich('mitUeberholtDurchTermin: Folge 1 an einem anderen Tag stützt nicht', lauf('adn', '2026-11-10', [alt], { 1: '2026-11-09' }), [alt])
  gleich('mitUeberholtDurchTermin: Folge 2 am Termin ist keine Stütze', lauf('adn', '2026-11-10', [alt], { 2: '2026-11-10' }), [alt])
  const c = lauf('adn', '2026-11-10', [alt, neu], { 1: '2026-11-10' })
  gleich('mitUeberholtDurchTermin: Folge 1 geht vor der Quelle als Grund', c[0]?.grund, 'Folge 1 erschien am 2026-11-10')

  gleich('mitUeberholtDurchTermin: Sendeplan-Plattform tv ist ausgenommen', lauf('tv', '2026-11-10', [alt, neu]), [alt, neu])
  const ohneSagt = q('ohne', {})
  gleich('mitUeberholtDurchTermin: eine Quelle ohne eigene Aussage stützt den Termin', lauf('adn', '2026-11-10', [alt, ohneSagt])[0]?.grund, 'Termin: 2026-11-10')
  pruefe('mitUeberholtDurchTermin: die Quelle ohne Aussage bleibt unverändert', lauf('adn', '2026-11-10', [alt, ohneSagt])[1] === ohneSagt)
  const schonUeberholt = q('schon', { sagt: '2026-11-10', stand: 'ueberholt' })
  gleich('mitUeberholtDurchTermin: eine überholte Quelle stützt nicht', lauf('adn', '2026-11-10', [alt, schonUeberholt]), [alt, schonUeberholt])
  const andererTag = q('anders', { sagt: '2026-11-05' })
  gleich('mitUeberholtDurchTermin: zwei Abweichungen stützen sich nicht gegenseitig', lauf('adn', '2026-11-10', [alt, andererTag]), [alt, andererTag])
  const text = q('text', { sagt: 'Mitte November' })
  gleich('mitUeberholtDurchTermin: ein Satz statt eines Tages ist keine Abweichung', lauf('adn', '2026-11-10', [text, neu]), [text, neu])
  const d = lauf('adn', '2026-11-10', [alt, andererTag, neu])
  gleich('mitUeberholtDurchTermin: beide Abweichungen werden überholt, wenn eine dritte Quelle stützt', d.map((x) => x.stand), ['ueberholt', 'ueberholt', 'aktuell'])
  const schonAlt = q('schonalt', { sagt: '2026-11-03', stand: 'ueberholt', grund: 'früherer Grund' })
  const schonAltErgebnis = lauf('adn', '2026-11-10', [schonAlt, neu])
  pruefe('mitUeberholtDurchTermin: eine schon überholte Quelle bleibt mit ihrem Grund unverändert', schonAltErgebnis[0] === schonAlt, schonAltErgebnis[0])
  gleich('mitUeberholtDurchTermin: Quelle mit stand aktuell ausdrücklich zählt wie ohne Angabe', lauf('adn', '2026-11-10', [q('a', { sagt: '2026-11-03', stand: 'aktuell' }), neu])[0]?.stand, 'ueberholt')
}

// ---------- rein-ids-grund: katalogKomponenten ----------
function pruefeKatalogKomponenten(): void {
  const rein = (e: { komp: Map<number, number>; groesse: Map<number, number> }) => ({ komp: [...e.komp.entries()], groesse: [...e.groesse.entries()] })
  gleich(
    'katalogKomponenten: eine Richtung genügt, beide Richtungen gelten, ein Einzelgänger bleibt allein, eine Beziehung zu einer Kennung außerhalb des Katalogs',
    rein(katalogKomponenten([{ id: 1, rel: [2] }, { id: 2 }, { id: 3, rel: [2] }, { id: 4 }, { id: 5, rel: [6] }])),
    { komp: [[1, 2], [2, 2], [3, 2], [4, 4], [5, 6]], groesse: [[2, 3], [4, 1], [6, 1]] },
  )
  gleich('katalogKomponenten: Kette über drei Titel', rein(katalogKomponenten([{ id: 1, rel: [2] }, { id: 2, rel: [3] }, { id: 3 }])), { komp: [[1, 3], [2, 3], [3, 3]], groesse: [[3, 3]] })
  gleich('katalogKomponenten: gegenseitige Beziehung ist eine Komponente', rein(katalogKomponenten([{ id: 1, rel: [2] }, { id: 2, rel: [1] }])), { komp: [[1, 2], [2, 2]], groesse: [[2, 2]] })
  gleich('katalogKomponenten: leere Beziehungsliste und fehlende Liste sind gleich', rein(katalogKomponenten([{ id: 7, rel: [] }, { id: 8 }])), { komp: [[7, 7], [8, 8]], groesse: [[7, 1], [8, 1]] })
  gleich('katalogKomponenten: Beziehung auf sich selbst', rein(katalogKomponenten([{ id: 9, rel: [9] }])), { komp: [[9, 9]], groesse: [[9, 1]] })
  gleich('katalogKomponenten: Beziehung auf einen späteren Titel verbindet zwei Gruppen', rein(katalogKomponenten([{ id: 1, rel: [2] }, { id: 3, rel: [4] }, { id: 2, rel: [3] }, { id: 4 }])), { komp: [[1, 4], [3, 4], [2, 4], [4, 4]], groesse: [[4, 4]] })
  gleich('katalogKomponenten: zwei Beziehungen einer Kennung verbinden alle drei', rein(katalogKomponenten([{ id: 1, rel: [2, 3] }, { id: 2 }, { id: 3 }])), { komp: [[1, 3], [2, 3], [3, 3]], groesse: [[3, 3]] })
  gleich('katalogKomponenten: leerer Katalog', rein(katalogKomponenten([])), { komp: [], groesse: [] })
}

// ---------- rohfolgen-ordnen: bearbeiteGruppe ----------
const roh = (teil: Partial<Rohfolge>): Rohfolge => ({
    id: 1,
    url: 'https://www.amazon.de/dp/B0AAA',
    asin: null,
    gti: null,
    nummer: null,
    titel: null,
    erschienen: null,
    dauer_sek: null,
    sprachen: null,
    untertitel: null,
    staffel_text: null,
    staffel_nr: null,
    gemeldet_am: '2026-12-01',
    titel_id: null,
    ...teil,
  })
  const titel = (teil: Partial<Title>): Title => ({ id: 0, ...teil }) as Title
  const ohneAnker: AnkerErgebnis = { listen: [], grund: 'keine Folgentitel vorhanden (weder aniSearch noch TMDB)' }
  const kontext = (titles: Title[], anker: AnkerErgebnis = ohneAnker, jeTitel = new Map<number, Set<string>>()): ZuordnerKontext => ({
    titles,
    suchZuTitel: new Map(),
    karten: { jeTitel, nurAniSearch: new Map() },
    listenFuer: () => anker,
  })
  const leer = { erledigt: [], ueberFolgentitel: false, uebersprungenStaffel: false, ohneFolgenzuordnung: false }
  const adresse = 'https://www.amazon.de/dp/B0AAA'
  const bearbeite = (schluessel: string, liste: Rohfolge[], ctx: ZuordnerKontext) => leise(() => bearbeiteGruppe(schluessel, liste, ctx))
  const kopf = titel({ id: 7, titleDe: 'Titel Sieben', titleEn: 'Title Seven' })
  const mehrere = [
    roh({ id: 61, titel_id: 7, titel: 'Erste Seite', sprachen: '["Deutsch"]' }),
    roh({ id: 62, titel_id: 7, titel: 'Zweite Seite', sprachen: '["Deutsch"]' }),
  ]

function pruefeOffenUndEinzel(): void {

  // Kein oder mehrdeutiger Titel: die Adresse bleibt offen, nichts wird abgehakt.
  gleich(
    'bearbeiteGruppe: kein Titel zur Adresse → offen mit Grund und Zahl der Folgen',
    bearbeite(adresse, [roh({ id: 1, serientitel: 'Meine Serie' }), roh({ id: 2 })], kontext([titel({ id: 10, streams: [{ url: 'https://andere.example/x' }] as Title['streams'] })])),
    { ...leer, offen: { url: adresse, titel: 'Meine Serie', grund: 'kein Titel zu dieser Adresse', folgen: 2, mitKennung: false } },
  )
  const zwei = [
    titel({ id: 10, streams: [{ url: adresse }] as Title['streams'] }),
    titel({ id: 11, streams: [{ url: adresse }] as Title['streams'] }),
  ]
  gleich(
    'bearbeiteGruppe: zwei Titel teilen die Adresse → offen, Kennung der Meldung fehlt',
    bearbeite(adresse, [roh({ id: 1, titel: 'Pilot' })], kontext(zwei)),
    { ...leer, offen: { url: adresse, titel: 'Folge: Pilot', grund: '2 Titel teilen diese Adresse', folgen: 1, mitKennung: false } },
  )
  gleich(
    'bearbeiteGruppe: genau ein Titel über die Adresse im Bestand wird zugeordnet',
    bearbeite(adresse, [roh({ id: 4, sprachen: '["Deutsch"]' })], kontext([zwei[0]!])).zugeordnet?.titleId,
    10,
  )

  // Ein einziger Eintrag ist der Titel selbst: Beleg ohne Folgennummer.
  gleich(
    'bearbeiteGruppe: ein Eintrag mit Kennung → Beleg ohne Folgennummer, Plattform und Seite der Meldung',
    bearbeite(adresse, [roh({ id: 41, titel_id: 7, plattform: 'netflix', asin: 'B1', seiten_kennung: 's1', sprachen: '["Deutsch","Englisch"]' })], kontext([kopf])),
    {
      ...leer,
      erledigt: [41],
      zugeordnet: { titleId: 7, plattform: 'netflix', seite: 's1', asin: 'B1', folgen: [{ unsere: null, sprachen: ['Deutsch', 'Englisch'] }] },
    },
  )
  gleich(
    'bearbeiteGruppe: ein Eintrag ohne Plattform, Seite, ASIN und Sprachen → Vorgaben primevideo, null, []',
    bearbeite(adresse, [roh({ id: 42, titel_id: 7 })], kontext([kopf])),
    {
      ...leer,
      erledigt: [42],
      zugeordnet: { titleId: 7, plattform: 'primevideo', seite: null, asin: null, folgen: [{ unsere: null, sprachen: [] }] },
    },
  )

}

function pruefeStaffelRiegel(): void {
  // Staffel-Riegel: ab Staffel 2 wird ein Treffer auf den Reihenkopf verworfen.
  const reihe = [
    titel({ id: 20, titleDe: 'Reihe Eins', franchiseId: 5, jpYear: 2019, episodes: 12 }),
    titel({ id: 21, titleDe: 'Reihe Zwei', franchiseId: 5, jpYear: 2021, episodes: 12 }),
  ]
  const zweiZeilen = (staffel: number | null, kennung: number) => [
    roh({ id: 51, titel_id: kennung, staffel_nr: staffel, titel: 'Sturmwarnung am Hafen', sprachen: '["Deutsch"]' }),
    roh({ id: 52, titel_id: kennung, staffel_nr: staffel, titel: 'Die letzte Schlacht', sprachen: '["Deutsch"]' }),
  ]
  gleich('bearbeiteGruppe: Staffel 2 auf den Reihenkopf → Seite übersprungen', bearbeite(adresse, zweiZeilen(2, 20), kontext(reihe)), { ...leer, uebersprungenStaffel: true })
  gleich(
    'bearbeiteGruppe: Staffel 1 auf den Reihenkopf wird nicht verworfen',
    bearbeite(adresse, zweiZeilen(1, 20), kontext(reihe)).uebersprungenStaffel,
    false,
  )
  gleich(
    'bearbeiteGruppe: Staffel 2 auf einen Titel, der nicht der Kopf ist, wird nicht verworfen',
    bearbeite(adresse, zweiZeilen(2, 21), kontext(reihe)).uebersprungenStaffel,
    false,
  )
  gleich('bearbeiteGruppe: ohne gemeldete Staffel wird nichts verworfen', bearbeite(adresse, zweiZeilen(null, 20), kontext(reihe)).uebersprungenStaffel, false)

}

function pruefeOhneAnker(): void {
  // Mehrere Zeilen ohne Anker: offen mit dem Grund des Ankers, außer die Adresse trägt eine Staffelmarke.
  gleich(
    'bearbeiteGruppe: zwei Zeilen ohne Anker → offen mit dem Grund des Ankers, nichts abgehakt',
    bearbeite(adresse, mehrere, kontext([kopf])),
    { ...leer, offen: { url: adresse, titel: 'Titel Sieben', grund: 'keine Folgentitel vorhanden (weder aniSearch noch TMDB)', folgen: 2 } },
  )
  gleich(
    'bearbeiteGruppe: Titel ohne deutschen und englischen Namen → offen mit Titel null',
    bearbeite(adresse, mehrere, kontext([titel({ id: 7 })])).offen?.titel,
    null,
  )
  gleich(
    'bearbeiteGruppe: Staffelmarke an der Adresse, Titel über die Kennung, einheitliche Sprachen → Beleg für den Titel ohne Folgennummer',
    bearbeite(`${adresse}#s1`, mehrere, kontext([kopf])),
    {
      ...leer,
      erledigt: [61, 62],
      ohneFolgenzuordnung: true,
      zugeordnet: { titleId: 7, plattform: 'primevideo', seite: null, asin: null, folgen: [{ unsere: null, sprachen: ['Deutsch'] }] },
    },
  )
  gleich(
    'bearbeiteGruppe: Staffelmarke, aber verschiedene Sprachen → bleibt offen',
    bearbeite(`${adresse}#s1`, [mehrere[0]!, roh({ id: 62, titel_id: 7, titel: 'Zweite Seite', sprachen: '["Englisch"]' })], kontext([kopf])).offen?.grund,
    'keine Folgentitel vorhanden (weder aniSearch noch TMDB)',
  )
  gleich('bearbeiteGruppe: Staffelmarke, aber Titel nur über die Adresse im Bestand gefunden → Beleg für den Titel',
    bearbeite(`${adresse}#s2`, mehrere.map((z) => ({ ...z, titel_id: null })), kontext([titel({ id: 7, titleDe: 'Titel Sieben', streams: [{ url: adresse }] as Title['streams'] })])).ohneFolgenzuordnung,
    true,
  )
  gleich(
    'bearbeiteGruppe: Staffelmarke ohne Nummer am Ende gilt nicht',
    bearbeite(`${adresse}#sx`, mehrere, kontext([kopf])).ohneFolgenzuordnung,
    false,
  )

  gleich(
    'bearbeiteGruppe: Staffelmarke, Sprachen fehlen in allen Zeilen → eine Sprachenmenge, Beleg ohne Sprachen',
    bearbeite(`${adresse}#s1`, [roh({ id: 63, titel_id: 7 }), roh({ id: 64, titel_id: 7 })], kontext([kopf])).zugeordnet?.folgen,
    [{ unsere: null, sprachen: [] }],
  )
  const mitAsin = bearbeite(`${adresse}#s1`, [roh({ id: 65, titel_id: 7, sprachen: '["Deutsch"]' }), roh({ id: 66, titel_id: 7, sprachen: '["Deutsch"]', asin: 'B2', plattform: 'netflix' })], kontext([kopf]))
  gleich('bearbeiteGruppe: Titelbeleg nimmt die erste gesetzte ASIN', mitAsin.zugeordnet?.asin, 'B2')
  gleich('bearbeiteGruppe: Titelbeleg nimmt die Plattform der ersten Zeile', mitAsin.zugeordnet?.plattform, 'primevideo')
  gleich(
    'bearbeiteGruppe: offen trägt die Adresse ohne Staffelmarke und den deutschen Namen',
    bearbeite(`${adresse}#s1`, [mehrere[0]!, roh({ id: 62, titel_id: 7, sprachen: '["Englisch"]' })], kontext([kopf])).offen,
    { url: adresse, titel: 'Titel Sieben', grund: 'keine Folgentitel vorhanden (weder aniSearch noch TMDB)', folgen: 2 },
  )
  gleich(
    'bearbeiteGruppe: ohne deutschen Namen gilt der englische',
    bearbeite(adresse, mehrere, kontext([titel({ id: 7, titleEn: 'Title Seven' })])).offen?.titel,
    'Title Seven',
  )
}

function pruefeNameUndAnker(): void {
  // Titel über den Namen: nur der genaue Name macht den Beleg ohne Folgennummer tragfähig, ein Namensanfang nicht.
  const ohneId = (serientitel: string) => [
    roh({ id: 67, serientitel, sprachen: '["Deutsch"]' }),
    roh({ id: 68, serientitel, sprachen: '["Deutsch"]' }),
  ]
  gleich('bearbeiteGruppe: genauer Name und Staffelmarke → Beleg ohne Folgennummer', bearbeite(`${adresse}#s1`, ohneId('Titel Sieben'), kontext([kopf])).ohneFolgenzuordnung, true)
  gleich('bearbeiteGruppe: nur der Anfang des Namens und Staffelmarke → bleibt offen', bearbeite(`${adresse}#s1`, ohneId('Titel'), kontext([kopf])).ohneFolgenzuordnung, false)
  gleich('bearbeiteGruppe: Titel nur über Folgentitel gefunden und Staffelmarke → bleibt offen', bearbeite(`${adresse}#s1`, [roh({ id: 91, titel: 'Sturmwarnung am Hafen', sprachen: '["Deutsch"]' }), roh({ id: 92, titel: 'Die letzte Schlacht', sprachen: '["Deutsch"]' }), roh({ id: 93, titel: 'Der erste Morgen', sprachen: '["Deutsch"]' })], kontext([titel({ id: 40, titleDe: 'Gefunden' })], ohneAnker, new Map([[40, new Set(['sturmwarnungamhafen', 'dieletzteschlacht', 'dererstemorgen'])]]))).ohneFolgenzuordnung, false)

  // Anker, die zu keiner Zeile passen: nur ein belastbarer Titelbeleg gilt als Antwort.
  const fremderAnker: AnkerErgebnis = { listen: [{ quelle: 'TMDB', folgen: [{ s: 1, e: 1, titel: 'Etwas völlig anderes', datum: null, minuten: null }] }], grund: '' }
  gleich(
    'bearbeiteGruppe: Anker ohne Treffer, Titel nicht belastbar → offen mit Grund',
    bearbeite(adresse, ohneId('Titel'), kontext([kopf], fremderAnker)).offen?.grund,
    'keine einzige Folge zuzuordnen (Anker: TMDB)',
  )
  gleich(
    'bearbeiteGruppe: Anker ohne Treffer, Titel belastbar → Beleg ohne Folgennummer',
    bearbeite(adresse, mehrere, kontext([kopf], fremderAnker)).ohneFolgenzuordnung,
    true,
  )

}

function pruefeGeschwister(): void {
  // Geschwister-Probe: Passen drei Zeilen zum Anker eines Geschwisters, gehört der Beleg diesem (nicht für den Kopf bei gemeldeter Staffel ab 2).
  const geschwister = [
    titel({ id: 20, titleDe: 'Reihe Eins', franchiseId: 5, jpYear: 2019, episodes: 4 }),
    titel({ id: 21, titleDe: 'Reihe Zwei', franchiseId: 5, jpYear: 2021, episodes: 4 }),
  ]
  const kopfAnker: AnkerErgebnis = {
    listen: [
      {
        quelle: 'TMDB',
        folgen: [
          { s: 1, e: 1, titel: 'Der erste Morgen', datum: null, minuten: null },
          { s: 1, e: 2, titel: 'Zwischen den Wolken', datum: null, minuten: null },
          { s: 1, e: 3, titel: 'Sturmwarnung am Hafen', datum: null, minuten: null },
          { s: 1, e: 4, titel: 'Die letzte Schlacht', datum: null, minuten: null },
        ],
      },
    ],
    grund: '',
  }
  const ankerNurKopf = (t: Title): AnkerErgebnis => (t.id === 20 ? kopfAnker : ohneAnker)
  const dreiZeilen = (staffel: number | null) => [
    roh({ id: 94, titel_id: 21, staffel_nr: staffel, titel: 'Der erste Morgen', sprachen: '["Deutsch"]' }),
    roh({ id: 95, titel_id: 21, staffel_nr: staffel, titel: 'Zwischen den Wolken', sprachen: '["Deutsch"]' }),
    roh({ id: 96, titel_id: 21, staffel_nr: staffel, titel: 'Sturmwarnung am Hafen', sprachen: '["Deutsch"]' }),
  ]
  const probeKontext = (): ZuordnerKontext => ({ ...kontext(geschwister), listenFuer: ankerNurKopf })
  gleich('bearbeiteGruppe: Staffel 1, Anker des Geschwisters trifft drei Zeilen → Beleg für das Geschwister', bearbeite(adresse, dreiZeilen(1), probeKontext()).zugeordnet?.titleId, 20)
  gleich('bearbeiteGruppe: ohne Staffel ebenso', bearbeite(adresse, dreiZeilen(null), probeKontext()).zugeordnet?.titleId, 20)
  gleich('bearbeiteGruppe: Staffel 2 schließt den Reihenkopf als Geschwister aus → offen', bearbeite(adresse, dreiZeilen(2), probeKontext()).zugeordnet, undefined)

}

function pruefeMitAnker(): void {
  // Mit Anker: Folgen werden einzeln auf unsere Folgen gelegt, jede Zeile der Adresse wird abgehakt.
  const anker: AnkerErgebnis = {
    listen: [
      {
        quelle: 'TMDB',
        folgen: [
          { s: 1, e: 1, titel: 'Der erste Morgen', datum: null, minuten: null },
          { s: 1, e: 2, titel: 'Zwischen den Wolken', datum: null, minuten: null },
          { s: 1, e: 3, titel: 'Sturmwarnung am Hafen', datum: null, minuten: null },
          { s: 1, e: 4, titel: 'Die letzte Schlacht', datum: null, minuten: null },
        ],
      },
    ],
    grund: '',
  }
  const langer = titel({ id: 30, titleDe: 'Langer Titel', episodes: 4 })
  const treffer = [
    roh({ id: 71, titel_id: 30, titel: 'Der erste Morgen', sprachen: '["Deutsch"]', plattform: 'netflix', seiten_kennung: 'sk' }),
    roh({ id: 72, titel_id: 30, titel: 'Unbekannte Folge ohne Anker', sprachen: '["Englisch"]', seiten_kennung: 'sk' }),
    roh({ id: 73, titel_id: 30, titel: 'Die letzte Schlacht', sprachen: null, asin: 'A2', seiten_kennung: 'sk' }),
  ]
  gleich(
    'bearbeiteGruppe: Anker trifft zwei von drei Zeilen → nur die getroffenen Folgen, alle Zeilen abgehakt',
    bearbeite(adresse, treffer, kontext([langer], anker)),
    {
      ...leer,
      erledigt: [71, 72, 73],
      zugeordnet: {
        titleId: 30,
        plattform: 'netflix',
        seite: 'sk',
        asin: 'A2',
        folgen: [
          { unsere: 1, sprachen: ['Deutsch'] },
          { unsere: 4, sprachen: [] },
        ],
      },
    },
  )
  // Zweite Hälfte eines längeren Einzeltitels: Staffel 2 auf den Kopf bleibt, wenn mindestens zwei Treffer jenseits der Seitenlänge liegen.
  const reiheLang = [titel({ id: 30, titleDe: 'Langer Titel', episodes: 4, franchiseId: 9, jpYear: 2020 }), titel({ id: 31, titleDe: 'Spaeter', episodes: 4, franchiseId: 9, jpYear: 2022 })]
  const hinten = [
    roh({ id: 81, titel_id: 30, staffel_nr: 2, titel: 'Sturmwarnung am Hafen', sprachen: '["Deutsch"]' }),
    roh({ id: 82, titel_id: 30, staffel_nr: 2, titel: 'Die letzte Schlacht', sprachen: '["Deutsch"]' }),
  ]
  const zweite = bearbeite(adresse, hinten, kontext(reiheLang, anker))
  gleich('bearbeiteGruppe: Staffel 2 auf den Kopf, aber beide Treffer jenseits der Seitenlänge → Seite bleibt', zweite.uebersprungenStaffel, false)
  gleich('bearbeiteGruppe: die zweite Hälfte trägt die Folgen 3 und 4', zweite.zugeordnet?.folgen, [
    { unsere: 3, sprachen: ['Deutsch'] },
    { unsere: 4, sprachen: ['Deutsch'] },
  ])

  // Titel allein über seine Folgentitel gefunden.
  const kerne = new Set(['sturmwarnungamhafen', 'dieletzteschlacht', 'dererstemorgen'])
  const ohneKennung = [
    roh({ id: 91, titel: 'Sturmwarnung am Hafen', sprachen: '["Deutsch"]' }),
    roh({ id: 92, titel: 'Die letzte Schlacht', sprachen: '["Deutsch"]' }),
    roh({ id: 93, titel: 'Der erste Morgen', sprachen: '["Deutsch"]' }),
  ]
  const ueber = bearbeite(adresse, ohneKennung, kontext([titel({ id: 40, titleDe: 'Gefunden' })], ohneAnker, new Map([[40, kerne]])))
  gleich('bearbeiteGruppe: Titel nur über Folgentitel gefunden → Kennzeichen gesetzt', ueber.ueberFolgentitel, true)
  gleich('bearbeiteGruppe: der über Folgentitel gefundene Titel ohne Anker bleibt offen, mit seinem Namen', ueber.offen?.titel, 'Gefunden')
  gleich('bearbeiteGruppe: ohne Folgentitel-Treffer ist das Kennzeichen aus', bearbeite(adresse, ohneKennung, kontext([titel({ id: 40, titleDe: 'Gefunden' })])).ueberFolgentitel, false)
  gleich('bearbeiteGruppe: Kennzeichen auch bei bloßem Kennungstreffer aus', bearbeite(adresse, mehrere, kontext([kopf])).ueberFolgentitel, false)
}

// ---------- schalter: schalterOderAbbruch ----------
class Abbruch extends Error {
  code: number | undefined
  constructor(code: number | undefined) {
    super(`exit ${code}`)
    this.code = code
  }
}

function pruefeSchalter(): void {
  const alt = { argv: process.argv, exit: process.exit, error: console.error }
  const npmSchluessel = 'npm_config_nur_testen'
  const gemerkt = process.env[npmSchluessel]
  const lauf = (erlaubt: string[], argumente: string[], npm?: string): { exit: number | undefined | 'keiner'; zeilen: string[] } => {
    const zeilen: string[] = []
    process.argv = ['node', 'skript.ts', ...argumente]
    if (npm === undefined) delete process.env[npmSchluessel]
    else process.env[npmSchluessel] = npm
    console.error = (...a: unknown[]) => void zeilen.push(a.join(' '))
    process.exit = ((code?: number) => {
      throw new Abbruch(code)
    }) as typeof process.exit
    try {
      schalterOderAbbruch(erlaubt)
      return { exit: 'keiner', zeilen }
    } catch (e) {
      if (e instanceof Abbruch) return { exit: e.code, zeilen }
      throw e
    } finally {
      process.argv = alt.argv
      process.exit = alt.exit
      console.error = alt.error
      if (gemerkt === undefined) delete process.env[npmSchluessel]
      else process.env[npmSchluessel] = gemerkt
    }
  }
  const erlaubt = ['--nur-testen', '--trocken']
  gleich('schalterOderAbbruch: keine Argumente laufen durch', lauf(erlaubt, []), { exit: 'keiner', zeilen: [] })
  gleich('schalterOderAbbruch: erlaubte Schalter laufen durch', lauf(erlaubt, ['--nur-testen', '--trocken']), { exit: 'keiner', zeilen: [] })
  gleich('schalterOderAbbruch: ein unbekanntes Argument bricht mit Exit 1 ab', lauf(erlaubt, ['--falsch']), { exit: 1, zeilen: ['✖ unbekanntes Argument --falsch'] })
  gleich(
    'schalterOderAbbruch: jedes unbekannte Argument steht in einer eigenen Zeile, das erlaubte nicht',
    lauf(erlaubt, ['--nur-testen', '--a', '--b']),
    { exit: 1, zeilen: ['✖ unbekanntes Argument --a', '✖ unbekanntes Argument --b'] },
  )
  gleich(
    'schalterOderAbbruch: ein von npm geschluckter Schalter bricht ab, auch ohne Argumente',
    lauf(erlaubt, [], 'true'),
    { exit: 1, zeilen: ['✖ --nur-testen ging an npm statt ans Skript (npm run … -- --nur-testen)'] },
  )
  gleich('schalterOderAbbruch: eine npm-Einstellung für einen Schalter, den das Skript nicht kennt, stört nicht', lauf(['--trocken'], [], 'true'), { exit: 'keiner', zeilen: [] })
  gleich('schalterOderAbbruch: ohne erlaubte Schalter ist jedes Argument unbekannt', lauf([], ['--x']).exit, 1)
}

// ---------- seiten-erreichbar: eigeneLinks ----------
function pruefeEigeneLinks(): void {
  const site = 'https://anime-kalender.de/'
  gleich(
    'eigeneLinks: eigene Links ohne Anker, Suchteil und Schrägstrich am Ende, Dubletten einmal',
    eigeneLinks(
      `<a href="${site}serie/a/">A</a> <a href="${site}serie/a#folgen">A2</a> <a href="${site}serie/b?x=1">B</a> <a href="${site}serie/a">A3</a>`,
      site,
    ),
    ['serie/a', 'serie/b'],
  )
  gleich('eigeneLinks: Links auf andere Hosts fallen weg', eigeneLinks(`<a href="https://example.org/x">F</a><a href="${site}ok">O</a>`, site), ['ok'])
  gleich('eigeneLinks: der Link auf die Startseite heißt Pfad leer', eigeneLinks(`<a href="${site}">Start</a>`, site), [''])
  gleich('eigeneLinks: Startseite mit Anker oder Suchteil ebenso', eigeneLinks(`<a href="${site}#oben">1</a><a href="${site}?q=x">2</a>`, site), [''])
  gleich('eigeneLinks: relative Links zählen nicht', eigeneLinks('<a href="/serie/a">A</a>', site), [])
  gleich('eigeneLinks: ein anderes Element mit href ist kein Link', eigeneLinks(`<link href="${site}css" rel="stylesheet"><area href="${site}karte">`, site), [])
  gleich('eigeneLinks: weitere Attribute vor href', eigeneLinks(`<a class="x" data-y="1" href="${site}z">Z</a>`, site), ['z'])
  gleich('eigeneLinks: Attribute nach href', eigeneLinks(`<a href="${site}z" class="x">Z</a>`, site), ['z'])
  gleich('eigeneLinks: Reihenfolge der ersten Nennung', eigeneLinks(`<a href="${site}b">1</a><a href="${site}a">2</a><a href="${site}b">3</a>`, site), ['b', 'a'])
  gleich('eigeneLinks: Seite ohne Links', eigeneLinks('<p>nichts</p>', site), [])
  gleich('eigeneLinks: tiefer Pfad mit Schrägstrich am Ende', eigeneLinks(`<a href="${site}x/y/">Q</a>`, site), ['x/y'])
  gleich('eigeneLinks: großes A als Tag wird nicht erkannt', eigeneLinks(`<A href="${site}x">X</A>`, site), [])
}

try {
  pruefeInStufen()
  pruefeRobotsFrisch()
  pruefeSchriftDatei()
  pruefeOffenUrsache()
  pruefeIstStaffelMeldung()
  pruefeUeberholt()
  pruefeKatalogKomponenten()
  pruefeOffenUndEinzel()
  pruefeStaffelRiegel()
  pruefeOhneAnker()
  pruefeNameUndAnker()
  pruefeGeschwister()
  pruefeMitAnker()
  pruefeSchalter()
  pruefeEigeneLinks()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-w: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-w: alle Prüfungen bestanden')
