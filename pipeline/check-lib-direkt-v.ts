/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil V, JustWatch, Lücken und Invarianten):
 * `jahrAbweisungsZeile` (jw-kennung-fremd), `passtZumFranchise` (jw-namenssuche), `alleAngebote` (jw-seite), `anbieterDatumSchluessel` (invarianten),
 * `synchroHinterToggle` (invarianten-auslieferung), `joynBeleg` (joyn-luecke), `istFreenetWeg` (freenet-sprache), `deutscheWegeJeTitel` (link-rauschen),
 * `laufendErklaert` (maengel-staffel) und `zaehltJeStaffel` (meldungen-bereiche).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein `public/data`, keine Dateien gelesen: alles sind eingespeiste Fixtures; `AK_ROOT` zeigt auf eine Wegwerf-Wurzel, falls ein Import die Wurzel liest.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'
import type { JwBefund } from './lib/jw-vertrauen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-v-'))
process.env.AK_ROOT = wurzel
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { jahrAbweisungsZeile } = await import('./lib/jw-kennung-fremd.ts')
const { passtZumFranchise } = await import('./lib/jw-namenssuche.ts')
const { alleAngebote } = await import('./lib/jw-seite.ts')
const { anbieterDatumSchluessel } = await import('./lib/invarianten.ts')
const { synchroHinterToggle } = await import('./lib/invarianten-auslieferung.ts')
const { joynBeleg } = await import('./lib/joyn-luecke.ts')
const { istFreenetWeg } = await import('./lib/freenet-sprache.ts')
const { deutscheWegeJeTitel } = await import('./lib/link-rauschen.ts')
const { laufendErklaert } = await import('./lib/maengel-staffel.ts')
const { zaehltJeStaffel } = await import('./lib/meldungen-bereiche.ts')

// ---------- jw-kennung-fremd: jahrAbweisungsZeile ----------
function pruefeJahrAbweisungsZeile(): void {
  gleich(
    'jahrAbweisungsZeile: zwei Namen, Zahl vorn, Namen mit „; “ verbunden',
    jahrAbweisungsZeile(['Film A', 'Film B']),
    '⚠ WARNUNG JustWatch: 2 Filme per Jahr abgewiesen, das JustWatch-Jahr weicht um mehr als 1 ab: Film A; Film B',
  )
  gleich(
    'jahrAbweisungsZeile: ein Name, Zahl 1, kein Trenner',
    jahrAbweisungsZeile(['Film A']),
    '⚠ WARNUNG JustWatch: 1 Filme per Jahr abgewiesen, das JustWatch-Jahr weicht um mehr als 1 ab: Film A',
  )
  gleich(
    'jahrAbweisungsZeile: keine Namen, Zahl 0 und leerer Schluss (der Aufrufer ruft sie nur mit Namen auf)',
    jahrAbweisungsZeile([]),
    '⚠ WARNUNG JustWatch: 0 Filme per Jahr abgewiesen, das JustWatch-Jahr weicht um mehr als 1 ab: ',
  )
  pruefe('jahrAbweisungsZeile: beginnt mit der Warnmarke, die das Log sucht', jahrAbweisungsZeile(['x']).startsWith('⚠ WARNUNG JustWatch: '))
}

// ---------- jw-namenssuche: passtZumFranchise ----------
type FranchiseTitel = Parameters<typeof passtZumFranchise>[0]
type FranchiseKnoten = Parameters<typeof passtZumFranchise>[1]
const staffelTitel = (felder: Record<string, unknown> = {}): FranchiseTitel =>
  ({
    titleDe: 'Foo: Staffel 2',
    format: 'TV',
    jpYear: 2020,
    ...felder,
  }) as unknown as FranchiseTitel
const knoten = (felder: { objectType?: string; title?: string; jahr?: number | null } = {}): FranchiseKnoten =>
  ({
    id: 'ts1',
    objectType: felder.objectType ?? 'SHOW',
    content: {
      title: felder.title ?? 'Foo',
      originalReleaseYear: felder.jahr === undefined ? 2020 : felder.jahr,
    },
  }) as FranchiseKnoten

function pruefePasstZumFranchise(): void {
  gleich('passtZumFranchise: Staffeltitel, Franchise-Serie im selben Jahr → passt', passtZumFranchise(staffelTitel(), knoten()), true)
  gleich('passtZumFranchise: Franchise-Start ein Jahr nach unserem frühesten Jahr (Grenze) → passt', passtZumFranchise(staffelTitel(), knoten({ jahr: 2021 })), true)
  gleich('passtZumFranchise: Franchise-Start zwei Jahre danach (knapp über der Grenze) → passt nicht', passtZumFranchise(staffelTitel(), knoten({ jahr: 2022 })), false)
  gleich('passtZumFranchise: Franchise startete früher als unser Titel → passt (die Fortsetzung kommt nach der Reihe)', passtZumFranchise(staffelTitel(), knoten({ jahr: 2010 })), true)
  gleich('passtZumFranchise: Film als unser Format → nie', passtZumFranchise(staffelTitel({ format: 'MOVIE' }), knoten()), false)
  gleich('passtZumFranchise: Knoten ist ein Film → nie', passtZumFranchise(staffelTitel(), knoten({ objectType: 'MOVIE' })), false)
  gleich('passtZumFranchise: anderer Name des Knotens → passt nicht', passtZumFranchise(staffelTitel(), knoten({ title: 'Bar' })), false)
  gleich('passtZumFranchise: Name ohne Akzent und Satzzeichen gleich („FÓO!“ = „Foo“) → passt', passtZumFranchise(staffelTitel(), knoten({ title: 'FÓO!' })), true)
  gleich('passtZumFranchise: Name mit Staffelzusatz im Knoten ist nicht der Franchise-Name → passt nicht', passtZumFranchise(staffelTitel(), knoten({ title: 'Foo: Staffel 2' })), false)
  gleich('passtZumFranchise: Knoten ohne Jahr (null) → passt nicht', passtZumFranchise(staffelTitel(), knoten({ jahr: null })), false)
  gleich('passtZumFranchise: unser Titel ohne jedes Jahr → passt nicht', passtZumFranchise(staffelTitel({ jpYear: undefined }), knoten()), false)
  gleich('passtZumFranchise: Titel ohne Staffelzusatz hat keinen Franchise-Namen → passt nicht, auch bei gleichem Namen', passtZumFranchise(staffelTitel({ titleDe: 'Foo' }), knoten()), false)
  gleich(
    'passtZumFranchise: der Franchise-Name darf aus dem Romaji kommen, wenn der deutsche Name keinen Zusatz trägt',
    passtZumFranchise(staffelTitel({ titleDe: 'Anderer Name', titleRomaji: 'Foo Season 3' }), knoten()),
    true,
  )
  gleich(
    'passtZumFranchise: mehrere Jahre: das früheste zählt (Japan 2020, deutsche Erstausgabe 2018 → 2019 passt, 2020 nicht)',
    [
      passtZumFranchise(staffelTitel({ deErstausgabe: { von: '2018-05-01' } }), knoten({ jahr: 2019 })),
      passtZumFranchise(staffelTitel({ deErstausgabe: { von: '2018-05-01' } }), knoten({ jahr: 2020 })),
    ],
    [true, false],
  )
}

// ---------- jw-seite: alleAngebote ----------
const angebot = (anbieter: string, url: string) => ({ anbieter, url })
function befund(felder: Record<string, unknown>): JwBefund {
  return { geprueftAm: '2026-12-01', ...felder } as unknown as JwBefund
}
function pruefeAlleAngebote(): void {
  const a = angebot('Prime', 'https://example.org/a')
  const b = angebot('Netflix', 'https://example.org/b')
  const c = angebot('Disney', 'https://example.org/c')
  const d = angebot('Joyn', 'https://example.org/d')
  const e = angebot('ARD', 'https://example.org/e')
  gleich('alleAngebote: ohne Staffeln nur die Angebote des Befunds', alleAngebote(befund({ angebote: [a, b] })), [a, b])
  gleich('alleAngebote: leere Staffelliste ändert nichts', alleAngebote(befund({ angebote: [a], staffeln: [] })), [a])
  gleich(
    'alleAngebote: zuerst die des Befunds, dann die der Staffeln in ihrer Reihenfolge',
    alleAngebote(befund({ angebote: [a, b], staffeln: [{ angebote: [c] }, { angebote: [d, e] }] })),
    [a, b, c, d, e],
  )
  gleich('alleAngebote: ohne eigene Angebote zählen die der Staffeln', alleAngebote(befund({ angebote: [], staffeln: [{ angebote: [c] }] })), [c])
  gleich('alleAngebote: eine Staffel ohne Angebote steuert nichts bei', alleAngebote(befund({ angebote: [a], staffeln: [{ angebote: [] }, { angebote: [e] }] })), [a, e])
  gleich('alleAngebote: derselbe Befund wird nicht verändert (keine Mutation der Eingabe)', (() => {
    const eingabe = befund({ angebote: [a], staffeln: [{ angebote: [c] }] })
    alleAngebote(eingabe)
    return eingabe.angebote.length
  })(), 1)
}

// ---------- invarianten: anbieterDatumSchluessel ----------
function pruefeAnbieterDatumSchluessel(): void {
  gleich('anbieterDatumSchluessel: Titelkennung, Doppelpunkt, Plattform', anbieterDatumSchluessel({ titleId: 42, platform: 'adn' } as Pick<Release, 'titleId' | 'platform'>), '42:adn')
  gleich('anbieterDatumSchluessel: Cartoons tragen negative Kennungen', anbieterDatumSchluessel({ titleId: -7, platform: 'joyn' } as Pick<Release, 'titleId' | 'platform'>), '-7:joyn')
  gleich('anbieterDatumSchluessel: andere Plattform, anderer Schlüssel', anbieterDatumSchluessel({ titleId: 42, platform: 'netflix' } as Pick<Release, 'titleId' | 'platform'>), '42:netflix')
  pruefe(
    'anbieterDatumSchluessel: Kennung und Plattform sind nicht vertauschbar',
    anbieterDatumSchluessel({ titleId: 1, platform: 'adn' } as Pick<Release, 'titleId' | 'platform'>) !== 'adn:1',
  )
}

// ---------- invarianten-auslieferung: synchroHinterToggle ----------
type Quellen = Parameters<typeof synchroHinterToggle>[1]
type Auslief = Parameters<typeof synchroHinterToggle>[0]
const titelMit = (felder: Record<string, unknown>): Title => ({ titleRomaji: 'Titel', ...felder }) as unknown as Title
const quellen = (felder: Record<string, unknown> = {}): Quellen =>
  ({
    dubsAnilist: {},
    dubIds: {},
    handbelegteIds: new Set<number>(),
    handKeine: new Set<number>(),
    heute: '2026-12-08',
    ...felder,
  }) as Quellen
const auslieferung = (titles: Title[], ohneSynchro: Title[]): Auslief => ({ titles, ohneSynchro }) as Auslief
const kennungen = (treffer: { titel: Title }[]): number[] => treffer.map((t) => t.titel.id)

function pruefeSynchroHinterToggle(): void {
  const eins = titelMit({ id: 1 })
  const zwei = titelMit({ id: 2, anisearchId: 200 })
  const drei = titelMit({ id: 3 })
  const dub = (r: { titel: Title; quellen: string[] }[]) => r.map((t) => [t.titel.id, t.quellen])
  gleich(
    'synchroHinterToggle: je Quelle ein Name; nur die Titel mit mindestens einer Quelle, in der Reihenfolge der Liste',
    dub(synchroHinterToggle(auslieferung([], [eins, zwei, drei]), quellen({ dubsAnilist: { '1': 'd' }, dubIds: { '200': 'd' }, handbelegteIds: new Set([3]) }))),
    [
      [1, ['aniSearch-Dub-Liste']],
      [2, ['aniSearch-Kennung „d"']],
      [3, ['Handbeleg dub:true']],
    ],
  )
  const alle = titelMit({ id: 4, anisearchId: 400 })
  gleich(
    'synchroHinterToggle: alle vier Quellen an einem Titel, in fester Reihenfolge (Dub-Liste, Kennung, Handbeleg, weitere)',
    dub(
      synchroHinterToggle(
        auslieferung([], [alle]),
        quellen({ dubsAnilist: { '4': 'd' }, dubIds: { '400': 'd' }, handbelegteIds: new Set([4]), weitere: () => ['Weitere Quelle'] }),
      ),
    ),
    [[4, ['aniSearch-Dub-Liste', 'aniSearch-Kennung „d"', 'Handbeleg dub:true', 'Weitere Quelle']]],
  )
  gleich('synchroHinterToggle: das Ergebnis trägt das Titelobjekt selbst', synchroHinterToggle(auslieferung([], [eins]), quellen({ dubsAnilist: { '1': 'd' } }))[0].titel === eins, true)
  gleich('synchroHinterToggle: andere Kennzeichen als „d“ (Dub-Liste „n“, Kennung „u“) sind keine Quelle', kennungen(synchroHinterToggle(auslieferung([], [eins, zwei]), quellen({ dubsAnilist: { '1': 'n' }, dubIds: { '200': 'u' } }))), [])
  gleich('synchroHinterToggle: Kennung „d“ ohne aniSearch-Kennung am Titel zählt nicht', kennungen(synchroHinterToggle(auslieferung([], [eins]), quellen({ dubIds: { '1': 'd' } }))), [])
  gleich('synchroHinterToggle: ohne Quelle kein Treffer, auch ohne `weitere`', kennungen(synchroHinterToggle(auslieferung([], [eins, zwei]), quellen())), [])
  gleich('synchroHinterToggle: `weitere` allein reicht (leere Antwort nicht)', kennungen(synchroHinterToggle(auslieferung([], [eins, drei]), quellen({ weitere: (t: Title) => (t.id === 3 ? ['Spur'] : []) }))), [3])
  gleich('synchroHinterToggle: steht der Titel schon im Hauptbestand, ist er nicht verloren', kennungen(synchroHinterToggle(auslieferung([eins], [eins, drei]), quellen({ dubsAnilist: { '1': 'd', '3': 'd' } }))), [3])
  gleich('synchroHinterToggle: Handurteil „keine Synchro“ nimmt den Titel aus, andere bleiben', kennungen(synchroHinterToggle(auslieferung([], [eins, drei]), quellen({ dubsAnilist: { '1': 'd', '3': 'd' }, handKeine: new Set([1]) }))), [3])
  const zukunft = titelMit({ id: 5, jpStart: '2026-12-09' })
  const heuteStart = titelMit({ id: 6, jpStart: '2026-12-08' })
  const tagZukunft = titelMit({ id: 7, jpStartTag: '2026-12-09' })
  const tagVorbei = titelMit({ id: 8, jpStartTag: '2026-12-07' })
  gleich(
    'synchroHinterToggle: japanischer Start morgen → ausgenommen; heute oder früher → zählt (Grenze); gilt auch für `jpStartTag`',
    kennungen(
      synchroHinterToggle(
        auslieferung([], [zukunft, heuteStart, tagZukunft, tagVorbei]),
        quellen({ dubsAnilist: { '5': 'd', '6': 'd', '7': 'd', '8': 'd' } }),
      ),
    ),
    [6, 8],
  )
  const zwilling = titelMit({ id: 9, anisearchId: 300 })
  const fremderZwilling = titelMit({ id: 10, anisearchId: 301 })
  const imHaupt = titelMit({ id: 10_000_300 })
  gleich(
    'synchroHinterToggle: aniSearch-Zwilling im Hauptbestand (10 000 000 + Kennung) → umgezogen, kein Treffer; ein anderer Zwilling nicht',
    kennungen(
      synchroHinterToggle(
        auslieferung([imHaupt], [zwilling, fremderZwilling]),
        quellen({ dubsAnilist: { '9': 'd', '10': 'd' } }),
      ),
    ),
    [10],
  )
}

// ---------- joyn-luecke: joynBeleg ----------
function pruefeJoynBeleg(): void {
  const jw = {
    '5': {
      angebote: [
        { anbieter: 'Netflix', url: 'https://example.org/netflix' },
        { anbieter: 'Joyn Plus', url: 'https://example.org/joyn-erste' },
        { anbieter: 'joyn', url: 'https://example.org/joyn-zweite' },
      ],
    },
    '6': {
      angebote: [
        { anbieter: 'Joyn' },
        { anbieter: 'JOYN', url: 'https://example.org/joyn-gross' },
      ],
    },
    '7': { angebote: [{ anbieter: 'Netflix', url: 'https://example.org/n' }, { url: 'https://example.org/ohne-anbieter' }] },
    '8': {},
    '-3': { angebote: [{ anbieter: 'Joyn', url: 'https://example.org/cartoon' }] },
  }
  gleich('joynBeleg: die erste Joyn-Adresse, nicht die zweite und nicht die eines anderen Anbieters', joynBeleg(jw, 5), 'https://example.org/joyn-erste')
  gleich('joynBeleg: ein Joyn-Angebot ohne Adresse zählt nicht, das nächste mit Adresse gilt; Groß-/Kleinschreibung egal', joynBeleg(jw, 6), 'https://example.org/joyn-gross')
  gleich('joynBeleg: kein Joyn unter den Angeboten (auch ein Angebot ohne Anbieter) → undefined', joynBeleg(jw, 7), undefined)
  gleich('joynBeleg: Befund ohne Angebote → undefined', joynBeleg(jw, 8), undefined)
  gleich('joynBeleg: Titel ohne Befund → undefined', joynBeleg(jw, 99), undefined)
  gleich('joynBeleg: negative Cartoon-Kennung wird als Text nachgeschlagen', joynBeleg(jw, -3), 'https://example.org/cartoon')
}

// ---------- freenet-sprache: istFreenetWeg ----------
function pruefeIstFreenetWeg(): void {
  const ist = (name: string): boolean => istFreenetWeg({ name })
  gleich('istFreenetWeg: der Anbietername „freenet meinVOD“ → ja', ist('freenet meinVOD'), true)
  gleich('istFreenetWeg: Groß-/Kleinschreibung egal („Freenet MeinVOD“, „FREENET MEINVOD“)', [ist('Freenet MeinVOD'), ist('FREENET MEINVOD')], [true, true])
  gleich('istFreenetWeg: nur ein Teil des Namens → nein', [ist('freenet'), ist('meinVOD')], [false, false])
  gleich('istFreenetWeg: Zusatz davor, danach oder Zeilenende → nein (der ganze Name muss gleich sein)', [ist('Mein freenet meinVOD'), ist('freenet meinVOD Film'), ist('freenet meinVOD\n')], [false, false, false])
  gleich('istFreenetWeg: anderes Trennzeichen oder zwei Leerzeichen → nein', [ist('freenet-meinVOD'), ist('freenet  meinVOD'), ist('freenetmeinVOD')], [false, false, false])
  gleich('istFreenetWeg: ein anderer Anbieter → nein', [ist('Netflix'), ist('')], [false, false])
}

// ---------- link-rauschen: deutscheWegeJeTitel ----------
function pruefeDeutscheWegeJeTitel(): void {
  const alt = [
    {
      id: 1,
      streams: [
        { url: 'https://example.org/a', dub: true },
        { url: 'https://example.org/b', dub: false },
        { url: 'https://example.org/c' },
      ],
      entfernteStreams: [
        { url: 'https://example.org/d', dub: true },
        { url: 'https://example.org/e', dub: false },
      ],
    },
    { id: 2 },
    {
      id: 3,
      entfernteStreams: [{ url: 'https://example.org/f', dub: true }],
    },
    {
      id: 4,
      streams: [{ url: 'https://example.org/g', dub: false }],
    },
  ]
  gleich(
    'deutscheWegeJeTitel: je Titel nur die Wege mit dub: true, erst die laufenden, dann die Abgänge; Titel ohne Wege → leere Liste',
    [...deutscheWegeJeTitel(alt)],
    [
      [1, [{ url: 'https://example.org/a', dub: true }, { url: 'https://example.org/d', dub: true }]],
      [2, []],
      [3, [{ url: 'https://example.org/f', dub: true }]],
      [4, []],
    ],
  )
  gleich('deutscheWegeJeTitel: leerer Bestand → leere Karte', deutscheWegeJeTitel([]).size, 0)
  gleich(
    'deutscheWegeJeTitel: zweimal dieselbe Kennung → die spätere Zeile gilt',
    [...deutscheWegeJeTitel([{ id: 1, streams: [{ url: 'https://example.org/a', dub: true }] }, { id: 1, streams: [{ url: 'https://example.org/b', dub: true }] }])],
    [[1, [{ url: 'https://example.org/b', dub: true }]]],
  )
}

// ---------- maengel-staffel: laufendErklaert ----------
const folgenTitel = (id: number, episodes: number, format = 'TV'): Title => ({ id, episodes, format }) as unknown as Title
function pruefeLaufendErklaert(): void {
  const laeuftNur = (...ids: number[]) => (t: Title) => ids.includes(t.id)
  const fertigeA = folgenTitel(1, 12)
  const laufendB = folgenTitel(2, 4)
  gleich('laufendErklaert: kein Titel läuft → die laufende Staffel erklärt nichts', laufendErklaert([fertigeA, laufendB], [12, 12], laeuftNur()), false)
  gleich('laufendErklaert: alle Titel laufen → erklärt den Befund ganz', laufendErklaert([fertigeA, laufendB], [12], laeuftNur(1, 2)), true)
  gleich('laufendErklaert: Rest passt zur Liste ohne die letzte Listenstaffel → erklärt', laufendErklaert([fertigeA, laufendB], [12, 12], laeuftNur(2)), true)
  gleich('laufendErklaert: der fertige Titel hat mehr Folgen als jede Staffel (echter Befund) → bleibt', laufendErklaert([folgenTitel(1, 24), laufendB], [12, 12], laeuftNur(2)), false)
  gleich(
    'laufendErklaert: die fertigen Titel zusammen mehr als die Liste ohne die letzte Staffel → Überlappung bleibt',
    laufendErklaert([folgenTitel(1, 12), folgenTitel(2, 12), folgenTitel(3, 4)], [12, 8, 4], laeuftNur(3)),
    false,
  )
  gleich(
    'laufendErklaert: die fertigen Titel passen genau in die Liste ohne die letzte Staffel (24 gegen 12 + 12) → erklärt',
    laufendErklaert([folgenTitel(1, 12), folgenTitel(2, 12), folgenTitel(3, 4)], [12, 12, 4], laeuftNur(3)),
    true,
  )
  gleich(
    'laufendErklaert: mehr laufende Titel als Listenstaffeln: die Liste fällt auf leer, nicht auf „alle bis auf die letzte“ → bleibt Befund',
    laufendErklaert([folgenTitel(1, 12), folgenTitel(2, 4), folgenTitel(3, 4), folgenTitel(4, 4)], [12, 12], laeuftNur(2, 3, 4)),
    false,
  )
  gleich(
    'laufendErklaert: ohne Special passt die Zählweise (13 mit Special gegen 12 in der Liste) → erklärt',
    laufendErklaert([folgenTitel(1, 12), folgenTitel(2, 1, 'SPECIAL'), folgenTitel(3, 4)], [12, 5], laeuftNur(3)),
    true,
  )
  gleich(
    'laufendErklaert: Kurzserien mit halbierter Zählung (26 → 13) passen zur Liste → erklärt; ohne TV_SHORT nicht',
    [
      laufendErklaert([folgenTitel(1, 26, 'TV_SHORT'), laufendB], [13, 4], laeuftNur(2)),
      laufendErklaert([folgenTitel(1, 26, 'TV'), laufendB], [13, 4], laeuftNur(2)),
    ],
    [true, false],
  )
}

// ---------- meldungen-bereiche: zaehltJeStaffel ----------
const meldung = (staffel: number | null, folge: number | null) => ({ staffel, folge_nr: folge })
function pruefeZaehltJeStaffel(): void {
  gleich('zaehltJeStaffel: Staffel 2 beginnt wieder bei Folge 1 (SAO, JoJo) → ja', zaehltJeStaffel([meldung(1, 1), meldung(1, 2), meldung(2, 1), meldung(2, 2)]), true)
  gleich('zaehltJeStaffel: Staffel 2 zählt durch ab Folge 13 (Dorohedoro) → nein', zaehltJeStaffel([meldung(1, 1), meldung(1, 12), meldung(2, 13), meldung(2, 14)]), false)
  gleich('zaehltJeStaffel: nur Staffel 1 → nein, auch wenn sie bei Folge 1 beginnt', zaehltJeStaffel([meldung(1, 1), meldung(1, 2)]), false)
  gleich('zaehltJeStaffel: die kleinste Folge je Staffel zählt, nicht die erste Meldung (Staffel 2: 5, dann 1)', zaehltJeStaffel([meldung(1, 1), meldung(2, 5), meldung(2, 1)]), true)
  gleich('zaehltJeStaffel: kleinste Folge von Staffel 2 ist 2 → nein', zaehltJeStaffel([meldung(1, 1), meldung(2, 3), meldung(2, 2)]), false)
  gleich('zaehltJeStaffel: eine spätere Staffel genügt (Staffel 3 bei 1, Staffel 2 nicht)', zaehltJeStaffel([meldung(1, 1), meldung(2, 13), meldung(3, 1)]), true)
  gleich('zaehltJeStaffel: Staffel 0 mit Folge 1 ist keine spätere Staffel → nein', zaehltJeStaffel([meldung(0, 1), meldung(1, 2)]), false)
  gleich('zaehltJeStaffel: Meldungen ohne Staffel (null) zählen nicht → nein', zaehltJeStaffel([meldung(null, 1), meldung(null, 2)]), false)
  gleich('zaehltJeStaffel: keine Meldungen → nein', zaehltJeStaffel([]), false)
}

try {
  pruefeJahrAbweisungsZeile()
  pruefePasstZumFranchise()
  pruefeAlleAngebote()
  pruefeAnbieterDatumSchluessel()
  pruefeSynchroHinterToggle()
  pruefeJoynBeleg()
  pruefeIstFreenetWeg()
  pruefeDeutscheWegeJeTitel()
  pruefeLaufendErklaert()
  pruefeZaehltJeStaffel()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-v: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-v: alle Prüfungen bestanden')
