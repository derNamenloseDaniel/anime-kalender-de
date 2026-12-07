/**
 * Direkte Tests für die Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil D):
 * `disc-bonus.ts` (hatDeutscheTonspur, erbtTonspur, eigeneSynchroMarke, datumJeArtikel), `jw-nachfrage.ts` (darfNachfragen, nachfrageFaellig, knotenZuPfad,
 * nachfrageUeberPfad), `netflix-umleitung-meldung.ts` (gemeldetMs, zeitUnlesbar, istBelegNachStichtag, istUmleitungsNotiz), `rohfolgen-cartoons.ts`
 * (cartoonsZurAdresse, zielTitelZurAdresse, haelftenInListe, ordneCartoonAdresse).
 * Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz (der Abruf ist eine eingespeiste Attrappe), kein Lesen von `public/data` oder `data/` (die Marken kommen über `setzeMarkenFuerPruefung`).
 */
import type { Title } from '../shared/types.ts'
import type { Artikel, EnthaltenerTitel } from './lib/anisearch-artikel.ts'
import { setzeMarkenFuerPruefung } from './lib/anisearch-marke.ts'
import { datumJeArtikel, eigeneSynchroMarke, erbtTonspur, hatDeutscheTonspur } from './lib/disc-bonus.ts'
import { darfNachfragen, knotenZuPfad, nachfrageFaellig, nachfrageUeberPfad } from './lib/jw-nachfrage.ts'
import { gemeldetMs, istBelegNachStichtag, istUmleitungsNotiz, zeitUnlesbar } from './lib/netflix-umleitung-meldung.ts'
import {
  cartoonsZurAdresse,
  haelftenInListe,
  ordneCartoonAdresse,
  zielTitelZurAdresse,
  type CartoonFolgenDatei,
  type CartoonRohfolge,
  type HandbelegAdressen,
  type ZielTitel,
} from './lib/rohfolgen-cartoons.ts'
import type { UnsereFolge } from './lib/episodentitel-block.ts'
import type { fetchJson } from './lib/util.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/* ───────── disc-bonus.ts ───────── */

gleich('hatDeutscheTonspur: Deutsch neben Japanisch', hatDeutscheTonspur(['Deutsch (DTS-HD 2.0)', 'Japanisch (DTS-HD 2.0)']), true)
gleich('hatDeutscheTonspur: nur Deutsch', hatDeutscheTonspur(['Deutsch (Dolby Digital 5.1)']), true)
gleich('hatDeutscheTonspur: Großschreibung zählt gleich', hatDeutscheTonspur(['DEUTSCH']), true)
gleich('hatDeutscheTonspur: Japanisch und Englisch', hatDeutscheTonspur(['Japanisch (DTS-HD 2.0)', 'Englisch (Dolby Digital 2.0)']), false)
gleich('hatDeutscheTonspur: Feld fehlt', hatDeutscheTonspur(undefined), false)
gleich('hatDeutscheTonspur: leere Liste', hatDeutscheTonspur([]), false)
gleich('hatDeutscheTonspur: Audiobeschreibung zählt nicht', hatDeutscheTonspur(['Deutsch (Audiobeschreibung)']), false)
gleich('hatDeutscheTonspur: Audio Description zählt nicht', hatDeutscheTonspur(['Deutsch (Audio Description)']), false)
gleich('hatDeutscheTonspur: Audio-Description zählt nicht', hatDeutscheTonspur(['Deutsch (Audio-Description)']), false)
gleich('hatDeutscheTonspur: AUDIOBESCHREIBUNG groß zählt nicht', hatDeutscheTonspur(['DEUTSCH (AUDIOBESCHREIBUNG)']), false)
gleich('hatDeutscheTonspur: Audiobeschreibung und echte Spur nebeneinander', hatDeutscheTonspur(['Deutsch (Audiobeschreibung)', 'Deutsch (DTS)']), true)

const ent = (typ: string, id = 1): EnthaltenerTitel => ({ anisearchId: id, typ })
const art = (...typen: string[]): Pick<Artikel, 'enthalten'> => ({ enthalten: typen.map((t, i) => ent(t, i + 1)) })
gleich('erbtTonspur: Film erbt (neben Bonus)', erbtTonspur(art('Film', 'Bonus'), ent('Film')), true)
gleich('erbtTonspur: OVA erbt (neben Film)', erbtTonspur(art('OVA', 'Film'), ent('OVA')), true)
gleich('erbtTonspur: OVA erbt auch neben Bonus-Inhalten', erbtTonspur(art('OVA', 'Bonus'), ent('OVA')), true)
gleich('erbtTonspur: Bonus neben Film erbt nicht', erbtTonspur(art('Film', 'Bonus'), ent('Bonus')), false)
gleich('erbtTonspur: Bonus neben TV-Serie und Bonus erbt nicht', erbtTonspur(art('TV-Serie', 'Bonus', 'Bonus'), ent('Bonus')), false)
gleich('erbtTonspur: Bonus allein erbt', erbtTonspur(art('Bonus'), ent('Bonus')), true)
gleich('erbtTonspur: nur Bonus-Inhalte erben', erbtTonspur(art('Bonus', 'Bonus'), ent('Bonus')), true)
gleich('erbtTonspur: Liste fehlt, Bonus erbt', erbtTonspur({ enthalten: undefined as unknown as EnthaltenerTitel[] }, ent('Bonus')), true)

type SynchroTitel = Pick<Title, 'id' | 'deErstausgabe'>
const titel = (id: number, de?: Record<string, unknown>): SynchroTitel => ({ id, deErstausgabe: de as SynchroTitel['deErstausgabe'] })
setzeMarkenFuerPruefung({ '101': 'd', '102': 'c', '103': 'p', '104': '-' })
gleich('eigeneSynchroMarke: Marke d', eigeneSynchroMarke(titel(101)), true)
gleich('eigeneSynchroMarke: Marke c (abgebrochen)', eigeneSynchroMarke(titel(102)), true)
gleich('eigeneSynchroMarke: Marke p (geplant) zählt nicht', eigeneSynchroMarke(titel(103)), false)
gleich('eigeneSynchroMarke: Marke - zählt nicht', eigeneSynchroMarke(titel(104)), false)
gleich('eigeneSynchroMarke: unbekannte Kennung, kein Beleg', eigeneSynchroMarke(titel(105)), false)
gleich('eigeneSynchroMarke: Beleg synchro, Quelle aniSearch', eigeneSynchroMarke(titel(105, { synchro: true, quelle: 'anisearch' })), true)
gleich('eigeneSynchroMarke: Beleg synchro, Quelle fehlt', eigeneSynchroMarke(titel(105, { synchro: true })), true)
gleich('eigeneSynchroMarke: Beleg synchro aus Disc zählt nicht', eigeneSynchroMarke(titel(105, { synchro: true, quelle: 'disc' })), false)
gleich('eigeneSynchroMarke: Beleg synchro false', eigeneSynchroMarke(titel(105, { synchro: false, quelle: 'anisearch' })), false)
gleich('eigeneSynchroMarke: Beleg ohne synchro', eigeneSynchroMarke(titel(105, { von: '2026-01-01' })), false)
gleich('eigeneSynchroMarke: Marke d trägt trotz Disc-Beleg', eigeneSynchroMarke(titel(101, { synchro: true, quelle: 'disc' })), true)
gleich('eigeneSynchroMarke: Marke p und Disc-Beleg zählen nicht', eigeneSynchroMarke(titel(103, { synchro: true, quelle: 'disc' })), false)
setzeMarkenFuerPruefung(undefined)

const aus = (m: Map<string, string>) => [...m.entries()].sort(([a], [b]) => (a < b ? -1 : 1))
gleich(
  'datumJeArtikel: frühestes Datum je Artikelnummer, beide Reihenfolgen',
  aus(
    datumJeArtikel({
      a: [
        { url: 'https://www.anisearch.de/article/111,disc-a', datum: '2026-05-02' },
        { url: 'https://www.anisearch.de/article/111,disc-a', datum: '2026-03-01' },
      ],
      b: [
        { url: 'https://www.anisearch.de/article/222,disc-b', datum: '2025-01-01' },
        { url: 'https://www.anisearch.de/article/222,disc-b', datum: '2025-12-31' },
      ],
    }),
  ),
  [['111', '2026-03-01'], ['222', '2025-01-01']],
)
gleich(
  'datumJeArtikel: gleiches Datum bleibt, Artikel über mehrere Schlüssel',
  aus(datumJeArtikel({ a: [{ url: '/article/5,x', datum: '2026-01-01' }], b: [{ url: '/article/5,x', datum: '2026-01-01' }, { url: '/article/6,y', datum: '2026-02-02' }] })),
  [['5', '2026-01-01'], ['6', '2026-02-02']],
)
gleich(
  'datumJeArtikel: ohne Datum, ohne Adresse oder ohne Artikelnummer mit Komma zählt nicht',
  aus(datumJeArtikel({ a: [{ url: '/article/7,x' }, { datum: '2026-01-01' }, { url: '/article/8', datum: '2026-01-01' }, { url: '/serie/9,x', datum: '2026-01-01' }] })),
  [],
)
gleich('datumJeArtikel: leere Eingabe', aus(datumJeArtikel({})), [])

/* ───────── jw-nachfrage.ts ───────── */

const alt = { jwId: 'tm1', jwPfad: '/de/serie/x', tmdbId: 123, verfehltAm: '2026-11-30' }
gleich('darfNachfragen: echter alter Befund mit Pfad', darfNachfragen(alt, 123), true)
gleich('darfNachfragen: tmdbId als Text gleicht', darfNachfragen({ ...alt, tmdbId: '123' as unknown as number }, 123), true)
gleich('darfNachfragen: tmdbId 0 gegen erwartet 0', darfNachfragen({ ...alt, tmdbId: 0 }, 0), true)
gleich('darfNachfragen: kein Befund', darfNachfragen(undefined, 123), false)
gleich('darfNachfragen: ohneTreffer', darfNachfragen({ ...alt, ohneTreffer: true }, 123), false)
gleich('darfNachfragen: ohneTreffer false zählt nicht als Sperre', darfNachfragen({ ...alt, ohneTreffer: false }, 123), true)
gleich('darfNachfragen: jwId fehlt', darfNachfragen({ ...alt, jwId: undefined }, 123), false)
gleich('darfNachfragen: jwId leer', darfNachfragen({ ...alt, jwId: '' }, 123), false)
gleich('darfNachfragen: Pfad fehlt', darfNachfragen({ ...alt, jwPfad: undefined }, 123), false)
gleich('darfNachfragen: Pfad leer', darfNachfragen({ ...alt, jwPfad: '' }, 123), false)
gleich('darfNachfragen: erwartete Kennung fehlt', darfNachfragen(alt, undefined), false)
gleich('darfNachfragen: fremde tmdbId (Negi)', darfNachfragen(alt, 124), false)
gleich('darfNachfragen: tmdbId im Befund fehlt', darfNachfragen({ ...alt, tmdbId: undefined }, 123), false)

// NACHFRAGE_SEIT = 2026-11-20; Frist 7 Tage nach dem Fehlschlag
const vor = (verfehltAm: string | undefined) => ({ ...alt, verfehltAm })
gleich('nachfrageFaellig: verfehlt am 19.11. (vor der Einführung) sofort', nachfrageFaellig(vor('2026-11-19'), 123, '2026-11-19'), true)
gleich('nachfrageFaellig: verfehlt am 20.11., 6 Tage später noch nicht', nachfrageFaellig(vor('2026-11-20'), 123, '2026-11-26'), false)
gleich('nachfrageFaellig: verfehlt am 20.11., genau 7 Tage später', nachfrageFaellig(vor('2026-11-20'), 123, '2026-11-27'), true)
gleich('nachfrageFaellig: verfehlt am 20.11., am selben Tag nicht', nachfrageFaellig(vor('2026-11-20'), 123, '2026-11-20'), false)
gleich('nachfrageFaellig: verfehlt am 30.11., 6 Tage nicht', nachfrageFaellig(vor('2026-11-30'), 123, '2026-12-06'), false)
gleich('nachfrageFaellig: verfehlt am 30.11., 7 Tage ja', nachfrageFaellig(vor('2026-11-30'), 123, '2026-12-07'), true)
gleich('nachfrageFaellig: Zeitstempel, eine Sekunde vor 7 Tagen', nachfrageFaellig(vor('2026-11-30T10:00:00Z'), 123, '2026-12-07T09:59:59Z'), false)
gleich('nachfrageFaellig: Zeitstempel, genau 7 Tage', nachfrageFaellig(vor('2026-11-30T10:00:00Z'), 123, '2026-12-07T10:00:00Z'), true)
gleich('nachfrageFaellig: Zeitstempel vom 20.11. liegt nicht vor dem Stichtag', nachfrageFaellig(vor('2026-11-20T08:00:00Z'), 123, '2026-11-21'), false)
gleich('nachfrageFaellig: ohne verfehltAm nie', nachfrageFaellig(vor(undefined), 123, '2026-12-30'), false)
gleich('nachfrageFaellig: Nachfrage nicht erlaubt (fremde Kennung) trotz alter Frist', nachfrageFaellig(vor('2026-11-01'), 124, '2026-12-30'), false)
gleich('nachfrageFaellig: Nachfrage nicht erlaubt (ohneTreffer) trotz alter Frist', nachfrageFaellig({ ...vor('2026-11-01'), ohneTreffer: true }, 123, '2026-12-30'), false)
gleich('nachfrageFaellig: kein Befund', nachfrageFaellig(undefined, 123, '2026-12-30'), false)

type Aufruf = { url: string; init: { method?: string; headers?: Record<string, string>; body?: string } }
const aufrufe: Aufruf[] = []
const attrappe = (antwort: unknown): typeof fetchJson =>
  (async (url: string, init: Aufruf['init']) => {
    aufrufe.push({ url, init })
    return antwort
  }) as unknown as typeof fetchJson
const werfend: typeof fetchJson = (async () => {
  throw new Error('Netz weg')
}) as unknown as typeof fetchJson
const knoten = (tmdb: number | string | null | undefined, fullPath = '/de/serie/x') => ({
  id: 'tm1',
  objectType: 'SHOW',
  content: { title: 'X', fullPath, ...(tmdb === undefined ? {} : { externalIds: { tmdbId: tmdb as number | null } }) },
})
const wirft = async (name: string, f: () => Promise<unknown>, nachricht: string) => {
  try {
    await f()
    pruefe(name, false, 'warf nicht')
  } catch (e) {
    pruefe(name, (e as Error).message === nachricht, (e as Error).message)
  }
}
const EP = 'https://example.invalid/graphql'

gleich('knotenZuPfad: Knoten mit eigenem Pfad bleibt unverändert', await knotenZuPfad('/de/serie/x', attrappe({ data: { urlV2: { node: knoten(123) } } }), EP, 'ua-1'), knoten(123))
gleich('knotenZuPfad: leerer fullPath bekommt die gefragte Adresse', (await knotenZuPfad('/de/serie/leer', attrappe({ data: { urlV2: { node: knoten(123, '') } } }), EP, 'ua-1'))?.content.fullPath, '/de/serie/leer')
gleich('knotenZuPfad: gefüllter fullPath des Knotens bleibt, auch wenn er von der Frage abweicht', (await knotenZuPfad('/de/serie/alt', attrappe({ data: { urlV2: { node: knoten(123, '/de/serie/neu') } } }), EP, 'ua-1'))?.content.fullPath, '/de/serie/neu')
gleich('knotenZuPfad: fehlender fullPath bekommt die gefragte Adresse', (await knotenZuPfad('/de/serie/fehlt', attrappe({ data: { urlV2: { node: { ...knoten(5), content: { title: 'X' } } } } }), EP, 'ua-1'))?.content.fullPath, '/de/serie/fehlt')
gleich('knotenZuPfad: Titel und Kennung des Knotens bleiben beim Ergänzen', (await knotenZuPfad('/de/serie/leer', attrappe({ data: { urlV2: { node: knoten(123, '') } } }), EP, 'ua-1'))?.content, { title: 'X', fullPath: '/de/serie/leer', externalIds: { tmdbId: 123 } })
gleich('knotenZuPfad: NOT_FOUND heißt unbekannt', await knotenZuPfad('/p', attrappe({ errors: [{ message: 'nf', extensions: { code: 'NOT_FOUND' } }] }), EP, 'u'), undefined)
gleich('knotenZuPfad: nur NOT_FOUND, mehrere Fehler, heißt unbekannt', await knotenZuPfad('/p', attrappe({ errors: [{ message: 'a', extensions: { code: 'NOT_FOUND' } }, { message: 'b', extensions: { code: 'NOT_FOUND' } }] }), EP, 'u'), undefined)
await wirft('knotenZuPfad: NOT_FOUND und anderer Fehler wirft die erste Meldung', () => knotenZuPfad('/p', attrappe({ errors: [{ message: 'erste', extensions: { code: 'NOT_FOUND' } }, { message: 'zweite', extensions: { code: 'RATE_LIMIT' } }] }), EP, 'u'), 'erste')
await wirft('knotenZuPfad: anderer Fehler wirft (Sperre ist keine Verneinung)', () => knotenZuPfad('/p', attrappe({ errors: [{ message: 'zu viele Anfragen', extensions: { code: 'RATE_LIMIT' } }] }), EP, 'u'), 'zu viele Anfragen')
await wirft('knotenZuPfad: Fehler ohne Code wirft', () => knotenZuPfad('/p', attrappe({ errors: [{ message: 'kaputt' }] }), EP, 'u'), 'kaputt')
await wirft('knotenZuPfad: Fehler des Abrufs wirft weiter', () => knotenZuPfad('/p', werfend, EP, 'u'), 'Netz weg')
gleich('knotenZuPfad: leere Fehlerliste, Knoten da', (await knotenZuPfad('/de/serie/x', attrappe({ errors: [], data: { urlV2: { node: knoten(1) } } }), EP, 'u'))?.id, 'tm1')
gleich('knotenZuPfad: data null', await knotenZuPfad('/p', attrappe({ data: null }), EP, 'u'), undefined)
gleich('knotenZuPfad: urlV2 null', await knotenZuPfad('/p', attrappe({ data: { urlV2: null } }), EP, 'u'), undefined)
gleich('knotenZuPfad: Knoten fehlt', await knotenZuPfad('/p', attrappe({ data: { urlV2: {} } }), EP, 'u'), undefined)
gleich('knotenZuPfad: Antwort ohne data', await knotenZuPfad('/p', attrappe({}), EP, 'u'), undefined)

aufrufe.length = 0
await knotenZuPfad('/de/serie/anfrage', attrappe({ data: null }), EP, 'ua-pruefung')
const a0 = aufrufe[0]
gleich('knotenZuPfad: ein Aufruf', aufrufe.length, 1)
gleich('knotenZuPfad: Endpunkt', a0?.url, EP)
gleich('knotenZuPfad: POST mit JSON und Kennung des Aufrufers', [a0?.init.method, a0?.init.headers], ['POST', { 'content-type': 'application/json', 'user-agent': 'ua-pruefung' }])
const gesendet = JSON.parse(a0?.init.body ?? '{}') as { query?: string; variables?: unknown }
gleich('knotenZuPfad: Variablen Pfad, Land DE, Sprache de', gesendet.variables, { p: '/de/serie/anfrage', country: 'DE', language: 'de' })
pruefe('knotenZuPfad: Abfrage fragt urlV2 nach dem Pfad', /urlV2\(fullPath: \$p\)/.test(gesendet.query ?? ''), gesendet.query)

const ueber = (erwartet: number, antwort: unknown) => nachfrageUeberPfad('/de/serie/x', erwartet, attrappe(antwort), EP, 'u')
gleich('nachfrageUeberPfad: gleiche Kennung gibt den Knoten', (await ueber(123, { data: { urlV2: { node: knoten(123) } } }))?.id, 'tm1')
gleich('nachfrageUeberPfad: Kennung als Text gleicht', (await ueber(123, { data: { urlV2: { node: knoten('123') } } }))?.id, 'tm1')
gleich('nachfrageUeberPfad: andere Kennung', await ueber(123, { data: { urlV2: { node: knoten(124) } } }), undefined)
gleich('nachfrageUeberPfad: Knoten ohne externalIds', await ueber(123, { data: { urlV2: { node: knoten(undefined) } } }), undefined)
gleich('nachfrageUeberPfad: tmdbId null', await ueber(123, { data: { urlV2: { node: knoten(null) } } }), undefined)
gleich('nachfrageUeberPfad: erwartet 0, tmdbId 0 gleicht', (await ueber(0, { data: { urlV2: { node: knoten(0) } } }))?.id, 'tm1')
gleich('nachfrageUeberPfad: erwartet 0, ohne tmdbId gleicht nicht', await ueber(0, { data: { urlV2: { node: knoten(undefined) } } }), undefined)
gleich('nachfrageUeberPfad: Adresse unbekannt', await ueber(123, { errors: [{ message: 'nf', extensions: { code: 'NOT_FOUND' } }] }), undefined)
gleich('nachfrageUeberPfad: ergänzter Pfad im Treffer', (await ueber(123, { data: { urlV2: { node: knoten(123, '') } } }))?.content.fullPath, '/de/serie/x')
await wirft('nachfrageUeberPfad: Sperre wirft', () => ueber(123, { errors: [{ message: 'gesperrt' }] }), 'gesperrt')

/* ───────── netflix-umleitung-meldung.ts ───────── */

// Stichtag 2026-11-17T18:15:04Z = 1794939304000 ms
gleich('gemeldetMs: SQLite-Schreibweise mit Leerzeichen', gemeldetMs('2026-11-17 18:15:04'), 1794939304000)
gleich('gemeldetMs: ISO mit Z', gemeldetMs('2026-11-17T18:15:04Z'), 1794939304000)
gleich('gemeldetMs: ohne Zone gilt UTC', gemeldetMs('2026-11-17T18:15:04'), 1794939304000)
gleich('gemeldetMs: Zone +01:00 liegt eine Stunde früher', gemeldetMs('2026-11-17T19:15:04+01:00'), 1794939304000)
gleich('gemeldetMs: Zone -02:00 liegt zwei Stunden später', gemeldetMs('2026-11-17T16:15:04-02:00'), 1794939304000)
gleich('gemeldetMs: Zone ohne Doppelpunkt', gemeldetMs('2026-11-17T19:15:04+0100'), 1794939304000)
gleich('gemeldetMs: Leerzeichen und Zone', gemeldetMs('2026-11-17 19:15:04+01:00'), 1794939304000)
gleich('gemeldetMs: umgebender Leerraum wird gekürzt', gemeldetMs('  2026-11-17 18:15:04  '), 1794939304000)
gleich('gemeldetMs: Leerraum hinter der Zone wird gekürzt', gemeldetMs('2026-11-17T18:15:04Z '), 1794939304000)
gleich('gemeldetMs: Leerraum hinter Zone mit Versatz wird gekürzt', gemeldetMs('2026-11-17 19:15:04+01:00 '), 1794939304000)
gleich('gemeldetMs: doppeltes Leerzeichen zwischen Tag und Uhrzeit ist unlesbar', Number.isNaN(gemeldetMs('2026-11-17  18:15:04')), true)
const tzVorher = process.env.TZ
process.env.TZ = 'Asia/Tokyo'
gleich('gemeldetMs: ohne Zone gilt UTC, auch wenn die Maschine in Tokio läuft', gemeldetMs('2026-11-17 18:15:04'), 1794939304000)
gleich('gemeldetMs: ohne Zone, ISO-Schreibweise, Maschine in Tokio', gemeldetMs('2026-11-17T18:15:04'), 1794939304000)
process.env.TZ = 'America/New_York'
gleich('gemeldetMs: ohne Zone gilt UTC, auch wenn die Maschine in New York läuft', gemeldetMs('2026-11-17 18:15:04'), 1794939304000)
if (tzVorher === undefined) delete process.env.TZ
else process.env.TZ = tzVorher
gleich('gemeldetMs: eine Sekunde später', gemeldetMs('2026-11-17 18:15:05') - gemeldetMs('2026-11-17 18:15:04'), 1000)
gleich('gemeldetMs: undefined ist NaN', Number.isNaN(gemeldetMs(undefined)), true)
gleich('gemeldetMs: leer ist NaN', Number.isNaN(gemeldetMs('')), true)
gleich('gemeldetMs: Unsinn ist NaN', Number.isNaN(gemeldetMs('gestern Abend')), true)

const mit = (gemeldet_am: string | undefined) => ({ id: 1, plattform: 'netflix', gemeldet_am })
gleich('zeitUnlesbar: lesbar mit Leerzeichen', zeitUnlesbar(mit('2026-11-17 20:08:00')), false)
gleich('zeitUnlesbar: lesbar mit Z', zeitUnlesbar(mit('2026-11-17T20:08:00Z')), false)
gleich('zeitUnlesbar: Feld fehlt', zeitUnlesbar(mit(undefined)), true)
gleich('zeitUnlesbar: leer', zeitUnlesbar(mit('')), true)
gleich('zeitUnlesbar: nur Leerraum', zeitUnlesbar(mit('   ')), true)
gleich('zeitUnlesbar: Unsinn', zeitUnlesbar(mit('kaputt')), true)

// Stichtag-Tag 2026-11-17: nur ein späterer TAG zählt (Handbelege tragen nur ein Datum)
gleich('istBelegNachStichtag: 16.11. davor', istBelegNachStichtag('2026-11-16'), false)
gleich('istBelegNachStichtag: 17.11. selbst', istBelegNachStichtag('2026-11-17'), false)
gleich('istBelegNachStichtag: 17.11. spät am Tag', istBelegNachStichtag('2026-11-17T23:59:59Z'), false)
gleich('istBelegNachStichtag: 18.11. danach', istBelegNachStichtag('2026-11-18'), true)
gleich('istBelegNachStichtag: 18.11. kurz nach Mitternacht', istBelegNachStichtag('2026-11-18T00:00:01Z'), true)
gleich('istBelegNachStichtag: nächstes Jahr', istBelegNachStichtag('2027-01-01'), true)
gleich('istBelegNachStichtag: Vormonat', istBelegNachStichtag('2026-10-31'), false)
gleich('istBelegNachStichtag: Datum fehlt', istBelegNachStichtag(undefined), false)
gleich('istBelegNachStichtag: leer', istBelegNachStichtag(''), false)
gleich('istBelegNachStichtag: keine Zeichenkette', istBelegNachStichtag(20261118 as unknown as string), false)

const NOTIZ = 'Vom Durchgang als nicht bei Netflix gemeldet — Umleitung auf Startseite'
gleich('istUmleitungsNotiz: der Wortlaut', istUmleitungsNotiz(NOTIZ), true)
gleich('istUmleitungsNotiz: mit Anhang', istUmleitungsNotiz(`${NOTIZ} (Takt 3)`), true)
gleich('istUmleitungsNotiz: andere Meldung desselben Durchgangs', istUmleitungsNotiz('Vom Durchgang als nicht bei Netflix gemeldet — Titel nicht gefunden'), false)
gleich('istUmleitungsNotiz: Bindestrich statt Gedankenstrich', istUmleitungsNotiz('Vom Durchgang als nicht bei Netflix gemeldet - Umleitung auf Startseite'), false)
gleich('istUmleitungsNotiz: Wortlaut steht nicht am Anfang', istUmleitungsNotiz(`Notiz: ${NOTIZ}`), false)
gleich('istUmleitungsNotiz: führendes Leerzeichen', istUmleitungsNotiz(` ${NOTIZ}`), false)
gleich('istUmleitungsNotiz: Notiz fehlt', istUmleitungsNotiz(undefined), false)
gleich('istUmleitungsNotiz: leer', istUmleitungsNotiz(''), false)

/* ───────── rohfolgen-cartoons.ts ───────── */

const cartoon = (id: number, namen: { titleDe?: string; titleEn?: string }, streams?: { url: string; seite?: string }[]): Title => ({ id, ...namen, streams }) as unknown as Title
const A = cartoon(-5, { titleDe: 'Die Kleinen', titleEn: 'The Littles' }, [{ url: 'https://www.netflix.com/title/100', seite: 'https://www.netflix.com/title/101' }])
const B = cartoon(-6, { titleEn: 'Little Ones' }, [{ url: 'https://www.primevideo.com/dp/B0ABCDEFGH' }])
const C = cartoon(-7, {}, [{ url: 'https://www.netflix.com/title/100' }])
const D = cartoon(-8, { titleDe: 'Ohne Verweis' })
const CARTOONS = [A, B, C, D]
const ids = (l: Title[]) => l.map((t) => t.id)

gleich('cartoonsZurAdresse: Adresse trifft die Verweis-Url (nur B)', ids(cartoonsZurAdresse('https://www.primevideo.com/dp/B0ABCDEFGH', null, CARTOONS)), [-6])
gleich('cartoonsZurAdresse: Adresse trifft die Seite des Verweises', ids(cartoonsZurAdresse('https://www.netflix.com/title/101', null, CARTOONS)), [-5])
gleich('cartoonsZurAdresse: geteilte Adresse nennt beide in Listenreihenfolge', ids(cartoonsZurAdresse('https://www.netflix.com/title/100', null, CARTOONS)), [-5, -7])
gleich('cartoonsZurAdresse: unbekannte Adresse', ids(cartoonsZurAdresse('https://www.netflix.com/title/999', null, CARTOONS)), [])
gleich('cartoonsZurAdresse: negative Kennung entscheidet, nicht die Adresse', ids(cartoonsZurAdresse('https://www.netflix.com/title/100', -6, CARTOONS)), [-6])
gleich('cartoonsZurAdresse: negative Kennung ohne Adresse in der Liste', ids(cartoonsZurAdresse('https://anderswo.example/x', -5, CARTOONS)), [-5])
gleich('cartoonsZurAdresse: negative, aber unbekannte Kennung gibt leer trotz passender Adresse', ids(cartoonsZurAdresse('https://www.netflix.com/title/101', -99, CARTOONS)), [])
gleich('cartoonsZurAdresse: positive Kennung geht über die Adresse', ids(cartoonsZurAdresse('https://www.netflix.com/title/101', 12, CARTOONS)), [-5])
gleich('cartoonsZurAdresse: Kennung 0 geht über die Adresse', ids(cartoonsZurAdresse('https://www.primevideo.com/dp/B0ABCDEFGH', 0, CARTOONS)), [-6])
gleich('cartoonsZurAdresse: Cartoon ohne Verweise wird nur über die Kennung gefunden', [ids(cartoonsZurAdresse('', null, [D])), ids(cartoonsZurAdresse('', -8, [D]))], [[], [-8]])
gleich('cartoonsZurAdresse: leere Liste', ids(cartoonsZurAdresse('https://www.netflix.com/title/100', -5, [])), [])

const BELEGE: HandbelegAdressen = new Map<string, ZielTitel[]>([
  ['netflix.com/title/555', [{ id: 77, name: 'Beleg Eins', dubFalse: true }, { id: 78, name: null }]],
  ['amazon:b0abcdefgh', [{ id: 79, name: 'Beleg Amazon' }]],
])
gleich('zielTitelZurAdresse: Cartoon mit deutschem Namen', zielTitelZurAdresse('https://www.netflix.com/title/101', null, CARTOONS, BELEGE), [{ id: -5, name: 'Die Kleinen' }])
gleich('zielTitelZurAdresse: Cartoon nur mit englischem Namen', zielTitelZurAdresse('https://www.primevideo.com/dp/B0ABCDEFGH', null, CARTOONS, new Map()), [{ id: -6, name: 'Little Ones' }])
gleich('zielTitelZurAdresse: Cartoon ganz ohne Namen', zielTitelZurAdresse('', -7, CARTOONS, new Map()), [{ id: -7, name: null }])
gleich('zielTitelZurAdresse: geteilte Adresse gibt beide Cartoons', zielTitelZurAdresse('https://www.netflix.com/title/100', null, CARTOONS, new Map()), [{ id: -5, name: 'Die Kleinen' }, { id: -7, name: null }])
gleich('zielTitelZurAdresse: Cartoon geht dem Handbeleg vor', zielTitelZurAdresse('https://www.primevideo.com/dp/B0ABCDEFGH', null, CARTOONS, BELEGE), [{ id: -6, name: 'Little Ones' }])
gleich('zielTitelZurAdresse: Kennung wählt den Cartoon trotz Handbeleg an der Adresse', zielTitelZurAdresse('https://www.netflix.com/title/555', -8, CARTOONS, BELEGE), [{ id: -8, name: 'Ohne Verweis' }])
gleich('zielTitelZurAdresse: ohne Cartoon der Handbeleg über den Adresskern', zielTitelZurAdresse('https://www.netflix.com/title/555?trackId=1/', null, CARTOONS, BELEGE), [{ id: 77, name: 'Beleg Eins', dubFalse: true }, { id: 78, name: null }])
gleich('zielTitelZurAdresse: ohne Cartoon, Handbeleg über die Amazon-Kennung', zielTitelZurAdresse('https://www.amazon.de/gp/video/detail/B0ABCDEFGH/ref=x', null, [A], BELEGE), [{ id: 79, name: 'Beleg Amazon' }])
gleich('zielTitelZurAdresse: weder noch', zielTitelZurAdresse('https://www.netflix.com/title/999', null, CARTOONS, BELEGE), [])
gleich('zielTitelZurAdresse: leere Adresse, kein Eintrag', zielTitelZurAdresse('', null, CARTOONS, BELEGE), [])

const unsere: UnsereFolge[] = [
  { nr: 1, de: 'The Great Escape', en: 'The Great Escape' },
  { nr: 2, de: 'Lost Kitten', en: 'Lost Kitten' },
  { nr: 3, de: 'Rainy Monday', en: 'Rainy Monday' },
  { nr: 4, de: 'Dup Title', en: 'Dup Title' },
  { nr: 5, de: 'Solo Title', en: 'Solo Title' },
  { nr: 6, de: 'Dup Title', en: 'Dup Title' },
]
gleich('haelftenInListe: zwei Hälften, beide gefunden', haelftenInListe('The Great Escape / Lost Kitten', unsere), [1, 2])
gleich('haelftenInListe: Reihenfolge der Meldung', haelftenInListe('Rainy Monday / The Great Escape', unsere), [3, 1])
gleich('haelftenInListe: dieselbe Hälfte zweimal zählt einmal', haelftenInListe('Lost Kitten / Lost Kitten', unsere), [2])
gleich('haelftenInListe: eine Hälfte unbekannt', haelftenInListe('Lost Kitten / Gibt es nicht', unsere), [2])
gleich('haelftenInListe: erste Hälfte unbekannt', haelftenInListe('Gibt es nicht / Rainy Monday', unsere), [3])
gleich('haelftenInListe: beide unbekannt', haelftenInListe('Gibt es nicht / Auch nicht', unsere), [])
gleich('haelftenInListe: mehrdeutige Hälfte fällt weg, eindeutige bleibt', haelftenInListe('Dup Title / Solo Title', unsere), [5])
gleich('haelftenInListe: nur mehrdeutige Hälften', haelftenInListe('Dup Title / Dup Title', unsere), [])
gleich('haelftenInListe: drei Teile', haelftenInListe('Lost Kitten / Rainy Monday / The Great Escape', unsere), [2, 3, 1])
gleich('haelftenInListe: Platzhalter tragen nichts', haelftenInListe('Folge 1 / Folge 2', unsere), [])
gleich('haelftenInListe: ohne Trenner mit Leerzeichen', haelftenInListe('Lost Kitten/Rainy Monday', unsere), [])
gleich('haelftenInListe: kein Doppeltitel', haelftenInListe('Lost Kitten', unsere), [])
gleich('haelftenInListe: Titel null', haelftenInListe(null, unsere), [])
gleich('haelftenInListe: leerer Titel', haelftenInListe('', unsere), [])
gleich('haelftenInListe: leere Liste', haelftenInListe('Lost Kitten / Rainy Monday', []), [])

const zeile = (extra: Partial<CartoonRohfolge> & { id: number }): CartoonRohfolge => ({
  url: 'https://www.netflix.com/title/100',
  asin: null,
  titel: null,
  sprachen: '["de"]',
  titel_id: null,
  ...extra,
})
const DATEI: CartoonFolgenDatei = {
  '-5': { folgen: [{ s: 1, e: 1, en: 'The Great Escape' }, { s: 1, e: 2, en: 'Lost Kitten' }, { s: 0, e: 1, en: 'Extra Pilot' }, { s: 2, e: 1, de: 'Rainy Monday', en: 'Wet Monday' }] },
  '-6': { folgen: [{ s: 1, e: 1, en: 'Dup Title' }, { s: 1, e: 2, en: 'Solo Title' }, { s: 1, e: 3, en: 'Dup Title' }] },
}
const Z = (extra: Partial<ZielTitel> = {}): ZielTitel => ({ id: -5, name: 'Die Kleinen', ...extra })
const DE = ['de']
const EN = ['en']

// Einzelzeile: Beleg gilt dem Titel
gleich('ordneCartoonAdresse: eine Zeile, Kopf vollständig', ordneCartoonAdresse([zeile({ id: 1, asin: 'B0ABC', seiten_kennung: 'S1', plattform: 'netflix', sprachen: '["de","en"]' })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: 'B0ABC', seite: 'S1', plattform: 'netflix', folgen: [{ unsere: null, sprachen: ['de', 'en'] }] } })
gleich('ordneCartoonAdresse: Plattform fehlt gilt primevideo', ordneCartoonAdresse([zeile({ id: 1 })], Z({ id: -9 }), DATEI), { zugeordnet: { titleId: -9, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: null, sprachen: DE }] } })
gleich('ordneCartoonAdresse: Plattform null gilt primevideo', ordneCartoonAdresse([zeile({ id: 1, plattform: null })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: null, sprachen: DE }] } })
gleich('ordneCartoonAdresse: Sprachen fehlen gelten als leer', ordneCartoonAdresse([zeile({ id: 1, sprachen: null })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: null, sprachen: [] }] } })
gleich('ordneCartoonAdresse: eine Zeile trotz passendem Folgentitel nur als Titel', ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten' })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: null, sprachen: DE }] } })

// Kopf aus mehreren Zeilen
const kopf2 = ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten', asin: null, seiten_kennung: 'S1' }), zeile({ id: 2, titel: 'Rainy Monday', asin: 'B0ZWEI', seiten_kennung: 'S1' })], Z(), DATEI)
gleich('ordneCartoonAdresse: erste vorhandene ASIN und gemeinsame Seite', 'zugeordnet' in kopf2 && [kopf2.zugeordnet.asin, kopf2.zugeordnet.seite], ['B0ZWEI', 'S1'])
const kopf3 = ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten', seiten_kennung: 'S1' }), zeile({ id: 2, titel: 'Rainy Monday', seiten_kennung: 'S2' })], Z(), DATEI)
gleich('ordneCartoonAdresse: verschiedene Seiten ergeben keine Seite', 'zugeordnet' in kopf3 && kopf3.zugeordnet.seite, null)
const kopf4 = ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten', seiten_kennung: 'S1' }), zeile({ id: 2, titel: 'Rainy Monday' })], Z(), DATEI)
gleich('ordneCartoonAdresse: eine Zeile mit Seite, eine ohne ergibt keine Seite', 'zugeordnet' in kopf4 && kopf4.zugeordnet.seite, null)

// Folgen über ihre Titel
gleich('ordneCartoonAdresse: zwei Zeilen treffen Folgen 2 und 3 (Extras zählen nicht mit)', ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten', sprachen: '["de"]' }), zeile({ id: 2, titel: 'Rainy Monday', sprachen: '["en"]' })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: 2, sprachen: DE }, { unsere: 3, sprachen: EN }] } })
gleich('ordneCartoonAdresse: Zeile ohne Treffer wird übergangen, Sprachen je Zeile', ordneCartoonAdresse([zeile({ id: 1, titel: 'Gibt es nicht', sprachen: '["fr"]' }), zeile({ id: 2, titel: 'The Great Escape', sprachen: '["en"]' })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: 1, sprachen: EN }] } })
gleich('ordneCartoonAdresse: Doppeltitel legt beide Hälften mit den Sprachen der Zeile an', ordneCartoonAdresse([zeile({ id: 1, titel: 'The Great Escape / Lost Kitten', sprachen: '["de"]' }), zeile({ id: 2, titel: 'Rainy Monday', sprachen: '["en"]' })], Z(), DATEI), { zugeordnet: { titleId: -5, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: 1, sprachen: DE }, { unsere: 2, sprachen: DE }, { unsere: 3, sprachen: EN }] } })
gleich('ordneCartoonAdresse: mehrdeutiger Titel (zwei Folgen heißen gleich) trifft nicht', ordneCartoonAdresse([zeile({ id: 1, titel: 'Dup Title', sprachen: '["de"]' }), zeile({ id: 2, titel: 'Solo Title', sprachen: '["en"]' })], Z({ id: -6, name: 'Dupe' }), DATEI), { zugeordnet: { titleId: -6, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: 2, sprachen: EN }] } })
gleich('ordneCartoonAdresse: Folgenliste gehört dem Titel (Titel aus der Liste -6 treffen bei -5 nicht)', ordneCartoonAdresse([zeile({ id: 1, titel: 'Solo Title', sprachen: '["de"]' }), zeile({ id: 2, titel: 'Dup Title', sprachen: '["en"]' })], Z(), DATEI), { offen: { titel: 'Die Kleinen', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: Cartoon-Folgenliste)' } })

// Ohne Treffer: einheitliche Tonspuren oder kein Deutsch gilt dem Titel, sonst offen
const ohneTreffer = (sprachen: (string | null)[], ziel: ZielTitel, datei: CartoonFolgenDatei = DATEI) => ordneCartoonAdresse(sprachen.map((s, i) => zeile({ id: i + 1, titel: `Unbekannt ${i}`, sprachen: s })), ziel, datei)
const alsTitel = (titleId: number, sprachen: string[]) => ({ zugeordnet: { titleId, asin: null, seite: null, plattform: 'primevideo', folgen: [{ unsere: null, sprachen }] } })
gleich('ordneCartoonAdresse: ohne Treffer, alle Zeilen deutsch gleich, gilt dem Titel', ohneTreffer(['["de"]', '["de"]'], Z()), alsTitel(-5, DE))
gleich('ordneCartoonAdresse: ohne Treffer, drei gleiche Zeilen, gilt dem Titel', ohneTreffer(['["en"]', '["en"]', '["en"]'], Z()), alsTitel(-5, EN))
gleich('ordneCartoonAdresse: ohne Treffer, fehlende und leere Sprachen sind gleich', ohneTreffer([null, '[]'], Z()), alsTitel(-5, []))
gleich('ordneCartoonAdresse: ohne Treffer, uneinheitlich, aber Handbeleg sagt kein Deutsch, gilt dem Titel', ohneTreffer(['["en"]', '["fr"]'], Z({ dubFalse: true })), alsTitel(-5, EN))
gleich('ordneCartoonAdresse: ohne Treffer, uneinheitlich, mit Folgenliste, offen', ohneTreffer(['["de"]', '["en"]'], Z()), { offen: { titel: 'Die Kleinen', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: Cartoon-Folgenliste)' } })
gleich('ordneCartoonAdresse: ohne Treffer, uneinheitlich, ohne Folgenliste, offen', ohneTreffer(['["de"]', '["en"]'], Z({ id: -9 })), { offen: { titel: 'Die Kleinen', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: keine Folgenliste in cartoon-folgen.json)' } })
gleich('ordneCartoonAdresse: Folgenliste nur mit Extras zählt als keine Liste', ohneTreffer(['["de"]', '["en"]'], Z(), { '-5': { folgen: [{ s: 0, e: 1, en: 'Extra' }] } }), { offen: { titel: 'Die Kleinen', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: keine Folgenliste in cartoon-folgen.json)' } })
gleich('ordneCartoonAdresse: offen ohne Namen nennt die Serie der Zeilen', ordneCartoonAdresse([zeile({ id: 1, titel: 'Unbekannt', sprachen: '["de"]', serientitel: 'Serie X' }), zeile({ id: 2, titel: 'Unbekannt 2', sprachen: '["en"]' })], Z({ name: null }), DATEI), { offen: { titel: 'Serie X', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: Cartoon-Folgenliste)' } })
gleich('ordneCartoonAdresse: offen ohne Namen und Serie nennt die erste Folge', ordneCartoonAdresse([zeile({ id: 1, titel: 'Unbekannt', sprachen: '["de"]' }), zeile({ id: 2, titel: 'Unbekannt 2', sprachen: '["en"]' })], Z({ name: null }), DATEI), { offen: { titel: 'Folge: Unbekannt', grund: 'keine einzige Folge zuzuordnen, Tonspuren uneinheitlich (Anker: Cartoon-Folgenliste)' } })

// Widerspruch: Handbeleg sagt kein Deutsch, die Zeilen nennen deutschen Ton
const WIDERSPRUCH = 'Handbeleg sagt kein Deutsch, die Zeilen nennen deutschen Ton (Widerspruch prüfen)'
gleich('ordneCartoonAdresse: Widerspruch bei einer Zeile', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["de"]' })], Z({ dubFalse: true }), DATEI), { offen: { titel: 'Die Kleinen', grund: WIDERSPRUCH } })
gleich('ordneCartoonAdresse: Widerspruch durch nur eine deutsche von mehreren Zeilen, trotz Titeltreffer', ordneCartoonAdresse([zeile({ id: 1, titel: 'Lost Kitten', sprachen: '["en"]' }), zeile({ id: 2, titel: 'Rainy Monday', sprachen: '["de"]' })], Z({ dubFalse: true }), DATEI), { offen: { titel: 'Die Kleinen', grund: WIDERSPRUCH } })
gleich('ordneCartoonAdresse: Widerspruch erkennt German und Code', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["German"]' })], Z({ dubFalse: true }), DATEI), { offen: { titel: 'Die Kleinen', grund: WIDERSPRUCH } })
gleich('ordneCartoonAdresse: Widerspruch ohne Namen nennt die Serie', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["de"]', serientitel: 'Serie X' })], Z({ dubFalse: true, name: null }), DATEI), { offen: { titel: 'Serie X', grund: WIDERSPRUCH } })
gleich('ordneCartoonAdresse: dubFalse ohne deutschen Ton ist kein Widerspruch', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["en"]' })], Z({ dubFalse: true }), DATEI), alsTitel(-5, EN))
gleich('ordneCartoonAdresse: deutscher Ton ohne dubFalse ist kein Widerspruch', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["de"]' })], Z({ dubFalse: false }), DATEI), alsTitel(-5, DE))
gleich('ordneCartoonAdresse: dubFalse fehlt, deutscher Ton ist kein Widerspruch', ordneCartoonAdresse([zeile({ id: 1, sprachen: '["de"]' })], Z(), DATEI), alsTitel(-5, DE))

if (fehler.length) {
  console.error(`check-lib-direkt-d: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-d: disc-bonus (4), jw-nachfrage (4), netflix-umleitung-meldung (4), rohfolgen-cartoons (4) direkt geprüft.')
