/**
 * Test für `tools/sammel-zurueckhalten.mjs`, `tools/sammel-eintraege.mjs` und `tools/quarantaene-kennzeichen.mjs` (22.12.2026): Titel aus dem Protokoll,
 * Zurücksetzen je Dateiform, Zustand und Alarmzeilen, mit festen Werten. Den ganzen Weg fährt `tools/quellen-zurueckhalten.test.mjs`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { kennzeichenDesTitels } from './quarantaene-kennzeichen.mjs'
import { liesMarken, markenZeile } from './quarantaene.mjs'
import { FORMEN, dateiZurueck, schreibweise, setzeZurueck } from './sammel-eintraege.mjs'
import { bericht, main, neuerZustand, titelAusProtokoll, zurueckgehaltenZeilen, zustandsPfad } from './sammel-zurueckhalten.mjs'

const form = (datei, nach) => FORMEN.find((f) => f.datei === datei && (!nach || f.nach === nach))
const ADRESSE = 'https://a.example/serie'

// Kennzeichen: Adressen aus Wegen und Terminen, je mit der Zahl der anderen Titel; Namen nur vom eigenen Titel, je einmal.
const titles = [
  { id: 900001, titleRomaji: 'Eins', streams: [{ url: ADRESSE }] },
  { id: 900002, titleRomaji: 'Zwei', titleDe: 'Zwei', titleEn: 'Two', streams: [{ url: ADRESSE }], watchLinks: [{ url: 'https://disc.example/2' }] },
  { id: 900003, titleRomaji: 'Drei', streams: [{ url: ADRESSE }] },
]
const releases = [
  { titleId: 900001, sources: ['https://news.example/1'] },
  { titleId: 900002, sources: ['https://news.example/2'], platformUrl: 'https://p.example/2' },
]
assert.deepEqual(kennzeichenDesTitels(900002, titles, releases), {
  adressen: { [ADRESSE]: 2, 'https://disc.example/2': 0, 'https://p.example/2': 0, 'https://news.example/2': 0 },
  namen: ['Zwei', 'Two'],
})
// aniSearch-Seite: aus der Kennung einer eigenen Zeile (10 Mio. plus Seite) oder aus `anisearchId`, samt allen Titeln, die sie tragen; ohne Seite fehlt das Feld (oben).
const anisearchTitel = [{ id: 900010, anisearchId: 800011 }, { id: 900011, anisearchId: 800011 }, { id: 10_800_011 }, { id: 900012, anisearchId: 800012 }, { id: 10_800_013 }]
const seite = (id) => kennzeichenDesTitels(id, anisearchTitel, []).seite
assert.deepEqual(seite(10_800_011), { id: 800011, titel: [900010, 900011, 10_800_011] })
assert.deepEqual(seite(900011), { id: 800011, titel: [900010, 900011, 10_800_011] })
assert.deepEqual(seite(900012), { id: 800012, titel: [900012] })
assert.deepEqual(liesMarken(markenZeile(900012, 'p', 'g', { adressen: {}, namen: [], seite: seite(900012) }))[0].seite, { id: 800012, titel: [900012] })

// Die Marke trägt sie hin und zurück; ohne sie bleibt die Marke, wie sie war.
assert.deepEqual(liesMarken(markenZeile(900002, 'p', 'g', { adressen: { [ADRESSE]: 2 }, namen: ['Zwei'] })), [{ titleId: 900002, pruefung: 'p', grund: 'g', adressen: { [ADRESSE]: 2 }, namen: ['Zwei'] }])

// Titel aus dem Protokoll. Rot: nur Marken des Bauabbruchs, und nur wenn jeder Fehler eine hat.
const bau = (id) => `  ✖ Titel ${id}\n${markenZeile(id, 'bau-widerspruch', 'g')}`
const ids = (r) => r.titel?.map((t) => t.titleId)
assert.deepEqual(ids(titelAusProtokoll([bau(1), 'Text ✖ mittendrin', bau(2)].join('\n'), false)), [1, 2])
assert.equal(titelAusProtokoll(`${bau(1)}\n  ✖ Struktur`, false).sperre, '1 von 2 Befunden nennen keinen eindeutigen Titel')
assert.equal(titelAusProtokoll(`✖ x\n${markenZeile(5, 'andere', 'g')}`, false).sperre, 'kein Befund nennt einen eindeutigen Titel')
// Die eine Bestandsprüfung vor dem Vergleich zählt wie der Bauabbruch, auch bei einem Cartoon und nur, wenn jedes ✖ eine Marke hat.
const jaWeg = (id) => `  ✖ ${id} Name\n${markenZeile(id, 'ja-hat-weg', 'g')}`
assert.deepEqual(ids(titelAusProtokoll([jaWeg(1), jaWeg(-2)].join('\n'), false)), [1, -2])
assert.equal(titelAusProtokoll(`${jaWeg(1)}\n✖ Ausnahmen ohne Verstoß`, false).sperre, '1 von 2 Befunden nennen keinen eindeutigen Titel')
// Rot nach dem Vergleich mit der Basis: Er nennt die Titel selbst; Marken geerbter Prüfungen und ✖-Zeilen ohne Marke ändern daran nichts (Protokoll wie PR 7850).
const rotVergleich = [`    ${markenZeile(120892, 'telekom-annahme', 'geerbt')}`, '  ✖ Zeile ohne Marke', 'QUARANTAENE-WAHL {"titleId":-57480,"pruefung":"cartoon-wege-falten","grund":"g"}'].join('\n')
assert.deepEqual(ids(titelAusProtokoll(rotVergleich, false)), [-57480])
// Grün: nur, was der Bestandsbau zurückstellen würde; die Marken geerbter roter Prüfungen zählen nicht.
assert.deepEqual(ids(titelAusProtokoll(`${markenZeile(5, 'geerbt', 'g')}\nQUARANTAENE-WAHL {"titleId":6,"pruefung":"p","grund":"g"}`, true)), [6])
assert.deepEqual(ids(titelAusProtokoll('alles grün', true)), [])

// Objekt nach Titelkennung: geändert → alt, neu → weg, gelöscht → wieder da; fremde bleiben, auch 90000 als Teil der Kennung.
const jw = form('data/justwatch-audio.json')
const t2 = { titleId: 900002, adressen: { [ADRESSE]: 2 }, namen: ['Zwei: Der Film'] }
assert.deepEqual(dateiZurueck({ 90000: 1, 900002: 1 }, { 90000: 2, 900002: 2, 900003: 2 }, jw, t2), { inhalt: { 90000: 2, 900002: 1, 900003: 2 }, eintraege: [{ eintrag: '900002', weitere: 0 }] })
assert.deepEqual(dateiZurueck({}, { 900001: 2, 900002: 2 }, jw, t2).inhalt, { 900001: 2 })
assert.deepEqual(dateiZurueck({ 900002: 1 }, { 900001: 2 }, jw, t2).inhalt, { 900001: 2, 900002: 1 })
assert.equal(dateiZurueck({ 900001: 1, 900002: 1 }, { 900001: 2, 900002: 1 }, jw, t2), null, 'unverändert: kein Beleg')
// Cartoons: beide Dateien führen sie unter der negativen Kennung.
for (const datei of ['data/cartoons.json', 'data/cartoon-folgen.json']) {
  assert.deepEqual(dateiZurueck({ '-5': 1, '-57480': 1 }, { '-5': 2, '-57480': 2 }, form(datei), { titleId: -57480 }), { inhalt: { '-5': 2, '-57480': 1 }, eintraege: [{ eintrag: '-57480', weitere: 0 }] }, datei)
}
// aniSearch-Marken (PR 8107): unter der Seite und unter jedem Titel, der sie trägt; eine Titelkennung, die zufällig wie die Seite heißt, bleibt unberührt und umgekehrt.
const zeile = { titleId: 10_800_011, seite: { id: 800011, titel: [900010, 900011, 10_800_011] } }
for (const datei of ['data/anisearch-dub-ids.json', 'data/anisearch-eintraege.json']) {
  assert.deepEqual(dateiZurueck({ 800012: 'p' }, { 800011: 'd', 800012: 'd', 900010: 'd' }, form(datei), zeile), { inhalt: { 800012: 'd', 900010: 'd' }, eintraege: [{ eintrag: '800011', weitere: 0 }] }, datei)
  assert.equal(dateiZurueck({}, { 800011: 'd', 900001: 'd' }, form(datei), { titleId: 900001 }), null, `${datei}: Titel ohne Seite`)
}
for (const datei of ['data/anisearch-dubs.json', 'data/anisearch.json']) {
  assert.deepEqual(dateiZurueck({ 900010: '-', 900011: '-' }, { 800011: 'd', 900010: 'd', 900011: 'd', 900012: 'd' }, form(datei), zeile).inhalt, { 800011: 'd', 900010: '-', 900011: '-', 900012: 'd' }, datei)
  assert.deepEqual(dateiZurueck({ 900001: '-' }, { 900001: 'd', 900002: 'd' }, form(datei), { titleId: 900001 }).inhalt, { 900001: '-', 900002: 'd' }, `${datei}: Titel ohne Seite`)
}
// Nach ganzer Adresse; die Zahl der anderen Titel geht mit.
const cr = form('data/crunchyroll-offene.json')
assert.deepEqual(dateiZurueck({}, { [`${ADRESSE}/x`]: 1, [ADRESSE]: 1 }, cr, t2), { inhalt: { [`${ADRESSE}/x`]: 1 }, eintraege: [{ eintrag: ADRESSE, weitere: 2 }] })
// Liste: der alte Eintrag steht an der Stelle des neuen, der Rest der Datei bleibt.
const dub = form('data/crunchyroll-dub.json')
const dubNeu = { stand: 2, serien: [{ url: 'a', n: 2 }, { url: ADRESSE, n: 2 }, { url: 'c', n: 2 }] }
assert.deepEqual(dateiZurueck({ stand: 1, serien: [{ url: ADRESSE, n: 1 }] }, dubNeu, dub, t2).inhalt, { stand: 2, serien: [{ url: 'a', n: 2 }, { url: ADRESSE, n: 1 }, { url: 'c', n: 2 }] })
assert.deepEqual(dateiZurueck({ serien: [{ url: ADRESSE, n: 1 }] }, { serien: [{ url: 'a' }] }, dub, t2).inhalt.serien, [{ url: 'a' }, { url: ADRESSE, n: 1 }])
// Verschachteltes Feld: Aussagen hängen an der zugeordneten Titelkennung.
const aussage = (id, n) => ({ n, ergebnis: { zuordnung: { anilistId: id } } })
assert.deepEqual(dateiZurueck({ aussagen: [] }, { aussagen: [aussage(900001, 1), aussage(900002, 1), { n: 1, ergebnis: {} }] }, form('data/proposals/aussagen.json'), t2).inhalt.aussagen, [aussage(900001, 1), { n: 1, ergebnis: {} }])

// Sammelartikel: nur die Teile mit dem Namen des Titels (ohne Rücksicht auf Satzzeichen) bleiben draußen.
const meldungen = form('data/proposals/anime2you.json')
const teil = (titel, datum = 1) => ({ titel, datum })
const artikel = (sammel, n = 1) => ({ articleUrl: ADRESSE, n, sammel })
const zurueck = (a, n) => dateiZurueck({ proposals: a }, { proposals: n }, meldungen, t2)
assert.deepEqual(zurueck([], [{ articleUrl: 'x' }, artikel([teil('Eins'), teil('Zwei – der Film!'), teil('Zwei')])]), {
  inhalt: { proposals: [{ articleUrl: 'x' }, artikel([teil('Eins'), teil('Zwei')])] },
  eintraege: [{ eintrag: ADRESSE, weitere: 0 }],
})
assert.deepEqual(zurueck([artikel([teil('Zwei: Der Film', 0)])], [artikel([teil('Zwei: Der Film', 9), teil('Eins')], 2)]).inhalt.proposals, [artikel([teil('Eins'), teil('Zwei: Der Film', 0)], 2)])
assert.equal(zurueck([artikel([teil('Zwei: Der Film')])], [artikel([teil('Zwei: Der Film'), teil('Eins')], 2)]), null, 'nur fremde Teile neu: kein Beleg an diesem Titel')
// Kein Teil trägt den Namen: der ganze Artikel, mit der Zahl seiner anderen Teile. Einzelartikel: der ganze Artikel.
assert.deepEqual(zurueck([], [artikel([teil('Eins'), teil('Drei'), teil('Vier')]), { articleUrl: 'y' }]), { inhalt: { proposals: [{ articleUrl: 'y' }] }, eintraege: [{ eintrag: ADRESSE, weitere: 2 }] })
assert.deepEqual(zurueck([{ articleUrl: ADRESSE, n: 1 }], [{ articleUrl: ADRESSE, n: 2 }]), { inhalt: { proposals: [{ articleUrl: ADRESSE, n: 1 }] }, eintraege: [{ eintrag: ADRESSE, weitere: 2 }] })
assert.equal(zurueck([artikel([teil('Eins')])], [artikel([teil('Eins')])]), null)

// Schreibweise: Zeichen für Zeichen wie die Datei; eine eigene Form (eine Zeile je Eintrag) wird nicht angefasst.
for (const text of ['{"a":[1,2]}', '{"a":[1,2]}\n', '{\n  "a": 1\n}\n', '{\n "a": 1\n}']) assert.equal(schreibweise(text)(JSON.parse(text)), text)
assert.equal(schreibweise('[\n{"a":1},\n{"a":2}\n]'), undefined)

// Alle Dateien zusammen: nur geänderte, bekannte Dateien; Titel ohne geänderten Eintrag und untreue Dateien stehen benannt in der Antwort.
const stand = {
  'data/justwatch-audio.json': { alt: '{"900001":1}', neu: '{"900001":2,"900002":2,"900003":2}' },
  'data/crunchyroll-offene.json': { alt: null, neu: `{ "${ADRESSE}":1}` },
  'data/fremd.json': { alt: '{}', neu: '{"900002":1}' },
}
const alle = setzeZurueck({ titel: [t2, { titleId: 900009 }, { titleId: 900003 }], geaendert: Object.keys(stand), lies: (d) => stand[d] })
assert.deepEqual([...alle.schreiben], [['data/justwatch-audio.json', '{"900001":2}']])
assert.deepEqual(alle.ohneBeleg, [900009])
assert.deepEqual(alle.unberuehrt, ['data/crunchyroll-offene.json'])
assert.deepEqual(setzeZurueck({ titel: [t2], geaendert: ['data/tmdb-poster.json'], lies: () => ({ alt: '{}', neu: null }) }).unberuehrt, ['data/tmdb-poster.json'])

// Zustand: Läufe in Folge zählen je Titel, wer fehlt, fällt heraus; der Alarm beginnt beim zweiten.
const belegt = new Map([[900001, []], [900002, [{ datei: 'd.json', eintrag: ADRESSE, weitere: 2 }]]])
const vorher = { titel: [{ titleId: 900002, seit: '2026-12-20', laeufe: 1 }, { titleId: 900008, seit: '2026-12-01', laeufe: 9 }] }
const z = neuerZustand({ schluessel: 'W/j/n', titel: [{ titleId: 900001, pruefung: 'p', grund: 'g1' }, { titleId: 900002, pruefung: 'p', grund: 'g2' }], belegt, vorher, heute: '2026-12-22' })
assert.deepEqual(z.titel.map((t) => [t.titleId, t.seit, t.laeufe]), [[900001, '2026-12-22', 1], [900002, '2026-12-20', 2]])
assert.match(bericht(z), /900001 \(p\), erster Lauf: g1/)
assert.match(bericht(z), new RegExp(`900002 \\(p\\), \\*\\*ALARM: 2\\. Lauf in Folge, seit 2026-12-20\\*\\*: g2 — alter Stand in d\\.json \\(${ADRESSE}, gilt auch für 2 weitere Titel\\)`))
assert.equal(zustandsPfad('Täglich — alle Quellen/sammeln/chore(data): X'), 'data/sammel-zurueckgehalten/t-glich-alle-quellen-sammeln-chore-data-x.json')

// Wache: je Titel eine Zeile, ALARM ab dem zweiten Lauf; eine kaputte Datei ist selbst eine Meldung, kein Ordner keine.
const wo = mkdtempSync(join(tmpdir(), 'sammel-zurueck-'))
try {
  assert.deepEqual(zurueckgehaltenZeilen(wo), [])
  const lege = (name, text) => {
    const pfad = join(wo, 'data/sammel-zurueckgehalten', name)
    mkdirSync(dirname(pfad), { recursive: true })
    writeFileSync(pfad, text)
  }
  lege('a.json', JSON.stringify(z))
  lege('b.json', '{kaputt')
  const zeilen = zurueckgehaltenZeilen(wo)
  assert.equal(zeilen.length, 3)
  assert.match(zeilen[0], /^Sammler hält Titel 900001 zurück, 1\. Lauf in Folge, seit 2026-12-22 \(W\/j\/n\): g1$/)
  assert.match(zeilen[1], /^ALARM Sammler hält Titel 900002 zurück, 2\. Lauf/)
  assert.match(zeilen[2], /^ALARM\? .*b\.json nicht lesbar/)
  // Verdrahtung: die Wache (`laeufe-aufraeumen --trocken`) druckt sie; ohne gh und ohne Netz.
  const ohneNetz = 'import cp from "node:child_process";import{syncBuiltinESMExports}from "node:module";cp.execFileSync=()=>{throw new Error("gh weg")};syncBuiltinESMExports();globalThis.fetch=async()=>new Response("{}",{status:500})'
  const speicher = ['weich', 'schreiblast', 'haenger'].flatMap((n) => [`--${n}-speicher`, join(wo, `${n}.json`)])
  const wache = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(ohneNetz)}`, fileURLToPath(new URL('./laeufe-aufraeumen.mjs', import.meta.url)), '--trocken', '--wurzel', wo, ...speicher], { encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...process.env, LAUF_TOKEN: '', BEKANNTE_WARNUNGEN_DATEI: fileURLToPath(new URL('./testdaten/bekannte-warnungen-leer.json', import.meta.url)) } })
  for (const z of zeilen) assert.ok(wache.stdout.split('\n').includes(z), `${z}\n---\n${wache.stdout}${wache.stderr}`)
} finally {
  rmSync(wo, { recursive: true, force: true })
}
assert.equal(main(['titel']), 2)
assert.equal(main(['unbekannt', 'x']), 2)

console.log('sammel-zurueckhalten: alle Zusicherungen gehalten.')
