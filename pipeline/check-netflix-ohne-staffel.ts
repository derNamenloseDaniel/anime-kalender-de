/**
 * Eine Netflix-Meldung ohne Staffel landet nie bei einer falschen Staffel (25.12.2026, 547 Folgen mit `staffel: null`).
 * Regel (`lib/netflix-ohne-staffel.ts`), ihre Anwendung je Leser, der Kennungsbestand und die Momentaufnahme der Auffälligkeiten.
 * Die Verdrahtung in den Skripten prüft `check-netflix-ohne-staffel-lauf.ts`.
 */
import { indexText, merkeFolgenStaffeln, type StaffelIndex } from './lib/netflix-folgen-staffel.ts'
import { baueRiegel, type RiegelDaten, type RiegelTitel, type RiegelZeile } from './lib/netflix-ohne-staffel.ts'
import { erbtStaffelliste } from './lib/anbieter-roh.ts'
import { berichtZeilen, ladeRiegel, meldeRiegel, riegelAufPruefungen, riegelAufRohfolgen, riegelAufUrteilsMeldungen, teileNachAnker } from './lib/netflix-ohne-staffel-wege.ts'
import { gruppenSchluessel } from './lib/pruefungen-hilfen.ts'
import { momentaufnahme } from './lib/meldungs-auffaelligkeiten.ts'

const fehler: string[] = []
const pruefe = (name: string, ist: unknown, soll: unknown) => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const url = (k: number) => `https://www.netflix.com/title/${k}`
const titel = (id: number, k: number | null, franchiseId: number, format = 'TV', name = `Titel ${id}`): RiegelTitel => ({
  id,
  titleDe: name,
  format,
  franchiseId,
  streams: k ? [{ url: url(k) }] : [],
})
const liste = (...s: [number, number][]) => ({ staffeln: s.map(([seq, erste]) => ({ seq, erste, folgen: 12 })) })

const daten: RiegelDaten = {
  titles: [
    titel(11, 100, 1),
    titel(12, 100, 1),
    titel(21, 200, 2, 'TV', 'Einteiler'),
    titel(31, 300, 3),
    titel(32, null, 3),
    titel(41, 400, 4),
    titel(42, null, 4, 'MOVIE'),
    titel(51, 500, 5),
    titel(61, 600, 6),
    titel(62, 600, 6),
  ],
  anbieter: {
    '100': liste([1, 1], [2, 13]),
    '200': liste([1, 1], [2, 62]),
    '500': liste([1, 1], [2, 1]),
    '600': liste([1, 1]),
    '700': liste([1, 1], [2, 13]),
  },
  reihen: {},
  index: { '9001': 2, '9002': 0 },
  anker: (t, ids) => (t === 'Treffer' && ids.includes(12) ? { id: 12, nr: 3 } : null),
}
const riegel = baueRiegel(daten)
const zeile = (k: number, mehr: Partial<RiegelZeile> = {}): RiegelZeile => ({ plattform: 'netflix', url: url(k), staffel: null, folgeNr: 5, gti: '1', folgentitel: null, titelId: null, ...mehr })
const art = (z: RiegelZeile) => riegel.beurteile(z).art

pruefe('anderer Anbieter bleibt', art(zeile(100, { plattform: 'primevideo' })), 'frei')
pruefe('mit Staffel bleibt', art(zeile(100, { staffel: 2 })), 'frei')
pruefe('Staffel 0 zählt wie keine', art(zeile(100, { staffel: 0 })), 'zurueck')
pruefe('ohne Folgennummer bleibt', art(zeile(100, { folgeNr: null })), 'frei')
pruefe('Folgennummer 0 bleibt', art(zeile(100, { folgeNr: 0 })), 'frei')
pruefe('zwei Titel an der Adresse, durchgezählt: zurück', art(zeile(100)), 'zurueck')
pruefe('One Piece: ein Titel, Netflix zählt durch', art(zeile(200)), 'frei')
pruefe('ein Titel, Netflix zählt je Staffel neu: zurück', art(zeile(500)), 'zurueck')
pruefe('nur wir führen zwei Staffeln (Liste veraltet): zurück', art(zeile(600)), 'zurueck')
pruefe('zweite Staffel nur in der Reihe: zurück', art(zeile(300)), 'zurueck')
const einer = (episodes: number | null) => baueRiegel({ ...daten, titles: [{ id: 51, format: 'TV', episodes, streams: [{ url: url(600) }] }], anbieter: { '600': liste([1, 1], [2, 13]) } }).beurteile(zeile(600)).art
pruefe('ein Titel, der alle Folgen fasst: zählt durch', einer(24), 'frei')
pruefe('ein Titel ohne Folgenzahl: zählt durch', einer(null), 'frei')
pruefe('ein Titel, der die Netflix-Folgen nicht fasst: zurück', einer(23), 'zurueck')
pruefe('ein Film in der Reihe ist keine Staffel', art(zeile(400)), 'frei')
pruefe('nur Netflix führt zwei Staffeln (Meldung trägt die Liste): zurück', art(zeile(400, { staffeln: JSON.stringify(liste([1, 1], [2, 1]).staffeln) })), 'zurueck')
pruefe('unlesbare Liste zählt nicht', art(zeile(400, { staffeln: '{' })), 'frei')
pruefe('unbekannte Adresse: die gemeldete Kennung nennt die Reihe', art(zeile(999, { titelId: 31 })), 'zurueck')
pruefe('umgeleitete und Sprach-Adresse gilt wie die Kennung', art(zeile(100, { url: 'https://www.netflix.com/de/title/100' })), 'zurueck')
pruefe('Folgentitel ordnet zu', riegel.beurteile(zeile(100, { folgentitel: 'Treffer', titelId: 11 })), { art: 'folgentitel', id: 12, nr: 3 })
pruefe('Folgenkennung nennt die Staffel', riegel.beurteile(zeile(100, { gti: '9001' })), { art: 'kennung', staffel: 2, folgen: 12 })
pruefe('widersprüchliche Folgenkennung: zurück', art(zeile(100, { gti: '9002' })), 'zurueck')
const reihen = { '1': [{ id: 11, name: 'Titel', format: 'TV', jpStart: '2020-01-01' }, { id: 12, name: 'Titel 2', format: 'TV', jpStart: '2021-01-01' }] }
pruefe('Folgentitel und Kennung einig', baueRiegel({ ...daten, reihen }).beurteile(zeile(100, { folgentitel: 'Treffer', gti: '9001' })).art, 'folgentitel')
pruefe('Folgentitel und Kennung uneinig: zurück', baueRiegel({ ...daten, reihen, index: { '9001': 1 } }).beurteile(zeile(100, { folgentitel: 'Treffer', gti: '9001' })).art, 'zurueck')
pruefe('Name ohne Seriennamen', riegel.nameDer(url(200)), 'Einteiler')

const liste2 = JSON.stringify(liste([1, 1], [2, 13]).staffeln)
const meldung = (id: number, mehr: Record<string, unknown>) => ({ id, plattform: 'netflix', url: url(100), befund: 'dub', staffel: null as number | null, staffeln: liste2 as string | null, folge_nr: 20 as number | null, notiz: null as string | null, titel_id: 11 as number | null, folge: '1', ...mehr })
const p = riegelAufPruefungen(
  [meldung(1, {}), meldung(2, { notiz: 'Folge 20: Treffer' }), meldung(3, { folge: '9001' }), meldung(4, { folge: '9001', staffeln: null }), meldung(5, { befund: 'weg' })],
  riegel,
)
pruefe('Meldungen: was weitergeht', p.zeilen.map((z) => [z.id, z.titel_id, z.staffel, z.folge_nr, z.staffeln === null]), [[2, 12, null, 3, true], [3, null, 2, 20, false], [5, 11, null, 20, false]])
pruefe('Meldungen: Kennungszeile trägt die Staffelgröße', (p.zeilen.find((z) => z.id === 3) as { folgen?: number } | undefined)?.folgen, 12)
pruefe('Meldungen: zurück', p.zurueck.map((z) => z.id), [1, 4])
pruefe('Meldungen: Originale der Zugeordneten', p.zugeordnet.map((z) => [z.id, z.folge_nr]), [[2, 20], [3, 20]])
pruefe('Meldungen: Zahlen je Adresse', p.jeAdresse, [{ url: url(100), name: 'Titel 11', zurueck: 2, folgentitel: 1, kennung: 1 }])
pruefe('Bericht', berichtZeilen(p.jeAdresse), [`Netflix ohne Staffel: Titel 11 (${url(100)}): 2 zurückgehalten, 1 über den Folgentitel, 1 mit Staffel aus der Folgenkennung`])
pruefe('Seriennamen der Meldung gehen vor', riegelAufPruefungen([meldung(9, { serientitel: 'Serie' })], riegel).jeAdresse[0]!.name, 'Serie')
pruefe('Folgentitel-Gruppe je Titel', gruppenSchluessel(p.zeilen[0]!) === gruppenSchluessel({ ...p.zeilen[0]!, titel_id: 11 }), false)

const roh = (nummer: number, mehr: Record<string, unknown>) => ({ plattform: 'netflix', url: url(100), staffel_nr: null, nummer, gti: '1', titel: null as string | null, titel_id: 11 as number | null, ...mehr })
const r = riegelAufRohfolgen([roh(20, {}), roh(21, { titel: 'Treffer' }), roh(22, { gti: '9001' })], riegel)
pruefe('Rohfolgen: nur der Folgentitel', r.zeilen.map((z) => [z.nummer, z.titel_id]), [[3, 12]])
pruefe('Rohfolgen: Kennung allein bleibt offen', r.zurueck.map((z) => z.nummer), [20, 22])
pruefe('Rohfolgen ohne Anbieter sind Prime', riegelAufRohfolgen([roh(20, { plattform: null })], riegel).zeilen.length, 1)
const gruppen = teileNachAnker(new Map([['a', [...r.zeilen, roh(1, { plattform: 'primevideo' })]]]))
pruefe('Gruppen je Titel', [...gruppen.keys()], ['a#t12', 'a'])

const urteil = (befund: string, notiz: string | null) => ({ plattform: 'netflix', url: url(100), befund, staffel: null, staffeln: null, folge_nr: 20, notiz, titel_id: 11 })
const u = riegelAufUrteilsMeldungen([urteil('dub', null), urteil('dub', 'Folge 20: Treffer'), urteil('weg', null)], riegel)
pruefe('Urteile', u.zeilen.map((z) => [z.befund, z.titel_id, z.folge_nr]), [['dub', 12, 3], ['weg', 11, 20]])

const index: StaffelIndex = {}
const m = (folge: string | null, staffel: number | null, mehr: Record<string, unknown> = {}) => ({ plattform: 'netflix', folge, staffel, gemeldet_am: '2026-09-19T00:00:00Z', ...mehr })
pruefe('neu eingetragen', merkeFolgenStaffeln(index, [m('7', 2), m('8', 1), m('x', 1), m(null, 1), m('9', 0), m('10', null), m('11', -1), m('12', 1, { plattform: 'primevideo' }), m('13', 1, { gemeldet_am: '2026-09-18T23:00:00Z' })]), 2)
pruefe('Bestand', index, { '7': 2, '8': 1 })
pruefe('gleiche Staffel ändert nichts', merkeFolgenStaffeln(index, [m('7', 2)]), 0)
pruefe('Widerspruch wird 0 und bleibt', [merkeFolgenStaffeln(index, [m('7', 3)]), merkeFolgenStaffeln(index, [m('7', 3)]), index['7']], [1, 0, 0])
pruefe('Datei sortiert nach Kennung', indexText({ '10': 1, '9': 2 }), '{\n"9":2,\n"10":1\n}\n')

const alt = [{ am: '2026-12-24', text: 'bleibt' }, { am: '2026-12-24', text: 'erledigt' }]
pruefe('wieder gemeldeter Befund behält sein Datum', momentaufnahme(['bleibt'], alt, '2026-12-25', () => false), [alt[0]])

/* Geerbte Liste: nur Netflix, nur ohne Staffel und mit Folgennummer. */
pruefe('erbt: Folge ohne Staffel', erbtStaffelliste({ plattform: 'netflix', staffel: null, folge_nr: 3 }), true)
pruefe('erbt: mit Staffel', erbtStaffelliste({ plattform: 'netflix', staffel: 2, folge_nr: 3 }), false)
pruefe('erbt: ohne Folge', erbtStaffelliste({ plattform: 'netflix', staffel: null, folge_nr: null }), false)
pruefe('erbt: anderer Anbieter', erbtStaffelliste({ plattform: 'primevideo', staffel: null, folge_nr: 3 }), false)

/* Ohne Bestandsdateien sperrt der geladene Riegel nichts und wirft nicht. */
const leer = ladeRiegel('gibt-es-nicht')
pruefe('leere Wurzel', leer.beurteile({ plattform: 'netflix', url: 'https://www.netflix.com/title/1', staffel: null, folgeNr: 3, gti: '1', folgentitel: null, titelId: null }).art, 'frei')

const meldungsZeilen: string[] = []
const altLog = console.log
const altWarn = console.warn
console.log = console.warn = (...a: unknown[]) => void meldungsZeilen.push(a.join(' '))
meldeRiegel('Probe', [{ url: 'u', name: 'N', zurueck: 2, folgentitel: 0, kennung: 0 }])
console.log = altLog
console.warn = altWarn
pruefe('meldeRiegel nennt Weg, Titel und Zahl', meldungsZeilen.some((z) => z.includes('Probe: Netflix ohne Staffel: N (u): 2 zurückgehalten')), true)

if (fehler.length) {
  console.error(`FEHL check-netflix-ohne-staffel: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('check-netflix-ohne-staffel: Regel, vier Leser, Kennungsbestand und Momentaufnahme geprüft.')
