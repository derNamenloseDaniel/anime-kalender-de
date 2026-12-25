/**
 * Teile der Zeitprobe (`tools/zeitprobe.mjs`): Zeitpunkte (`zeitprobe-punkte.mjs`), Urteil (`zeitprobe-urteil.mjs`), Auswertung und Schritte
 * (`zeitprobe-lauf.mjs`), Ersatz-Katalog (`zeitprobe-kulisse.mjs`) und die zwei Vorlader `uhr-versatz.cjs` und `netz-aus.cjs` im Kindprozess.
 * Der ganze Lauf steht in `zeitprobe.test.mjs`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { zeitpunkte, kurzform } from './zeitprobe-punkte.mjs'
import { bericht, urteile } from './zeitprobe-urteil.mjs'
import { auswerten, befundzeilen, schritte, umgebung } from './zeitprobe-lauf.mjs'
import { ersatzAbgerufene, ersatzKatalog } from './zeitprobe-kulisse.mjs'
import { plan } from './zeitprobe.mjs'

const hier = import.meta.dirname
const isos = (heute, tage) => zeitpunkte(heute, tage).map((p) => p.iso.slice(0, 16))

// ---------- Zeitpunkte ----------
assert.deepEqual(isos('2026-12-25'), [
  '2026-12-26T12:00', '2026-12-26T22:30', '2026-12-26T23:30', '2026-12-31T22:30', '2026-12-31T23:30', '2027-01-01T12:00', '2027-01-04T12:00',
  '2027-02-01T12:00', '2027-03-01T12:00', '2027-03-28T12:00', '2027-03-28T22:30', '2027-04-01T12:00',
], 'zu Weihnachten: Jahreswechsel, Monatsanfänge und Sommerzeit')
assert.deepEqual(isos('2026-12-25', 8), ['2026-12-26T12:00', '2026-12-26T22:30', '2026-12-26T23:30', '2026-12-31T22:30', '2026-12-31T23:30', '2027-01-01T12:00'], 'die nächsten 8 Tage')
assert.deepEqual(isos('2026-12-25', 7).at(-1), '2027-01-01T12:00', 'der letzte Tag des Fensters zählt mit')
assert.deepEqual(isos('2026-12-25', 6).at(-1), '2026-12-31T23:30', 'der Tag danach nicht')
assert.deepEqual(isos('2027-01-02', 9), ['2027-01-03T12:00', '2027-01-03T22:30', '2027-01-03T23:30', '2027-01-04T12:00', '2027-01-09T12:00'], 'im neuen Jahr: erster Montag, eine Woche weiter')
assert.deepEqual(isos('2026-09-20', 41).filter((t) => t > '2026-09-28'), ['2026-10-01T12:00', '2026-10-25T12:00', '2026-10-25T22:30'], 'Herbst: Ende der Sommerzeit')
assert.equal(zeitpunkte('2027-12-20').find((p) => p.name === 'erster Montag im neuen Jahr').iso, '2028-01-10T12:00:00.000Z', 'der 4. Januar 2028 ist ein Dienstag')
assert.deepEqual(zeitpunkte('2026-12-25').filter((p) => p.iso.startsWith('2027-01-01')).map((p) => p.name), ['Neujahr'], 'Neujahr heißt so, nicht Monatsanfang')
assert.equal(zeitpunkte('2026-12-31')[0].iso, '2027-01-01T12:00:00.000Z', 'an Silvester ist Neujahr der nächste Tag und steht einmal da')
assert.equal(zeitpunkte('2026-12-31').filter((p) => p.iso.startsWith('2026')).length, 0, 'heute gehört nicht dazu')
assert.equal(kurzform('2026-12-31T22:30:00.000Z'), '2026-12-31T2230')

// ---------- Auswahl ----------
const alle = plan('2026-12-25', { tage: '100', punkt: '', 'mit-logik': true })
assert.deepEqual(alle.filter((p) => p.alles).map((p) => p.iso.slice(0, 16)), ['2026-12-31T23:30', '2027-04-01T12:00'], 'die ganze Prüfliste an Neujahr und am letzten Zeitpunkt')
assert.equal(plan('2026-12-25', { tage: '100', punkt: '', 'mit-logik': false }).filter((p) => p.alles).length, 0)
assert.deepEqual(plan('2026-12-25', { tage: '100', punkt: '2027-02', 'mit-logik': false }).map((p) => p.iso.slice(0, 10)), ['2027-02-01'])

// ---------- Urteil ----------
const gruen = (schritt) => ({ [schritt]: { schritt, status: 0, zeilen: [] } })
const rot = (schritt, name, ...zeilen) => ({ [name]: { schritt, status: 1, zeilen } })
const heute = { name: 'heute', iso: '2026-12-25T08:00:00.000Z', erg: { ...gruen('bau'), ...gruen('liste'), ...gruen('logik'), ...rot('liste', 'alt.ts', '✖ Titel 5 fehlt seit 3 Tagen, Stand 2026-12-25', '✖ Titel 6 fehlt') } }
const punkt = (iso, erg) => ({ name: iso, iso: `${iso}T12:00:00.000Z`, erg: { ...gruen('bau'), ...gruen('liste'), ...erg } })
const lauf = [
  punkt('2027-02-01', { ...gruen('logik'), ...rot('liste', 'neu.ts', '✖ Titel 7 abgelaufen am 2027-01-15'), ...rot('logik', 'frist.ts', '✖ Frist vorbei'), ...rot('liste', 'stumm.ts') }),
  punkt('2027-01-01', { ...rot('liste', 'alt.ts', '✖ Titel 5 fehlt seit 10 Tagen, Stand 2027-01-01', '✖ Titel 6 fehlt', '✖ Titel 9 fehlt') }),
]
const { fehler, gewollt } = urteile(heute, lauf, [{ pruefung: 'frist.ts', muster: 'Frist', abTagen: 38, grund: 'Wiedervorlage' }, { pruefung: 'frist.ts', muster: 'Titel 9', abTagen: 0, grund: 'andere Prüfung' }, { pruefung: 'neu.ts', muster: 'Titel 8', abTagen: 0, grund: 'anderer Titel' }, { pruefung: 'neu.ts', muster: 'Titel 7', abTagen: 39, grund: 'zu nah' }])
assert.deepEqual(fehler, [
  { pruefung: 'alt.ts', zeile: '✖ Titel 9 fehlt', ab: '2027-01-01T12:00:00.000Z', zuletztGruen: heute.iso },
  { pruefung: 'neu.ts', zeile: '✖ Titel 7 abgelaufen am 2027-01-15', ab: '2027-02-01T12:00:00.000Z', zuletztGruen: '2027-01-01T12:00:00.000Z' },
  { pruefung: 'stumm.ts', zeile: 'rot (Exit 1) ohne lesbare Meldung', ab: '2027-02-01T12:00:00.000Z', zuletztGruen: '2027-01-01T12:00:00.000Z' },
], 'nur was heute fehlt, in Zeitreihenfolge; wandernde Tage und Zahlen von Tagen machen keinen neuen Befund')
assert.deepEqual(gewollt, [{ pruefung: 'frist.ts', zeile: '✖ Frist vorbei', ab: '2027-02-01T12:00:00.000Z', zuletztGruen: heute.iso, grund: 'Wiedervorlage' }], 'check:logic lief davor nur heute')
const wiederholt = urteile(heute, [punkt('2027-01-01', rot('liste', 'neu.ts', '✖ Titel 7 seit 1 Tagen')), punkt('2027-01-04', rot('liste', 'neu.ts', '✖ Titel 7 seit 4 Tagen', '✖ Titel 70 seit 4 Tagen'))])
assert.deepEqual(wiederholt.fehler.map((b) => `${b.ab.slice(0, 10)} ${b.zeile}`), ['2027-01-01 ✖ Titel 7 seit 1 Tagen', '2027-01-04 ✖ Titel 70 seit 4 Tagen'], 'derselbe Befund zählt am ersten Tag, eine andere Kennung ist ein anderer')
assert.deepEqual(urteile({ ...heute, erg: rot('liste', 'stumm.ts') }, [punkt('2027-01-01', rot('liste', 'stumm.ts'))]).fehler, [], 'heute schon ohne Meldung rot')
assert.deepEqual(urteile(heute, [punkt('2027-01-01', rot('liste', 'x.ts', 'um 17:30 am 3.1.2027', 'um 9:15 am 14.11.'))]).fehler.length, 1, 'Uhrzeit und deutsches Datum wandern')

const text = bericht({ fehler: [1, 2, 3].map((n) => ({ ...fehler[0], zeile: `✖ ${n}` })), gewollt }, 2)
assert.deepEqual(text, [
  'Zeitprobe: 3 Befunde kommen allein durch Zeitablauf:',
  '  alt.ts',
  '    ab 2027-01-01 12:00 UTC (grün 2026-12-25 08:00 UTC): ✖ 1',
  '    ab 2027-01-01 12:00 UTC (grün 2026-12-25 08:00 UTC): ✖ 2',
  '    … und 1 weitere',
  'Gewollt (tools/zeitprobe-gewollt.json): 1',
  '  frist.ts',
  '    ab 2027-02-01 12:00 UTC (grün 2026-12-25 08:00 UTC): ✖ Frist vorbei [Wiedervorlage]',
])
assert.deepEqual(bericht({ fehler: [], gewollt: [] }), ['Zeitprobe: Kein Befund kommt allein durch Zeitablauf.'])
assert.equal(bericht({ fehler: [1, 2, 3, 4, 5].map((n) => ({ ...fehler[0], zeile: `✖ ${n}` })), gewollt: [] }).length, 7, 'fünf Zeilen je Prüfung ohne Kürzung')

// ---------- Auswertung der Schritte ----------
const PKG = { scripts: { 'check:bestand': 'npm run check:a && node tools/netz-wiederholen.mjs check:b && npm run check:bestand-liste' } }
const namen = (alles) => schritte(PKG, alles).map((s) => s.name)
assert.deepEqual(namen(false), ['data:build', 'data:arbeitslisten', 'data:validate', 'check:qualitaet', 'check:cr-termine', 'check:wiedervorlage', 'check:a', 'check:b', 'check:bestand-liste'])
assert.deepEqual(namen(true).filter((n) => !namen(false).includes(n)), ['check:logic'])
assert.deepEqual(schritte(PKG, true).filter((s) => s.schreibt).map((s) => s.name), ['data:build', 'data:arbeitslisten'])
assert.deepEqual(schritte(PKG, true).at(-1).befehl, ['node', 'tools/check-logic-alle.mjs', 'tools/check-logic-liste.txt', 'check:logic', '--alle'])
assert.deepEqual(befundzeilen('  ✖ eins\r\nalles gut\nQUARANTAENE {"titleId":1}\n⚠ Widerspruch (Vergleichsmodus): x\n::error::y\nFEHLT z\nTypeError: a\nABBRUCH: b\nFrist abgelaufen\nFEHLER: c\nVERSTÖSSE: 3').length, 9)
const einzel = { name: 'check:a' }
assert.deepEqual(auswerten(einzel, 0, '✖ erwarteter Fehler im Testfall'), { 'check:a': { schritt: 'check:a', status: 0, zeilen: [] } }, 'grün zählt nicht, was es druckt')
assert.deepEqual(auswerten(einzel, 1, '✖ eins\nEnde')['check:a'].zeilen, ['✖ eins'])
assert.deepEqual(auswerten(einzel, 1, 'a\nb\n\nc\nd\n')['check:a'].zeilen, ['b', 'c', 'd'], 'ohne Befundzeile die letzten drei')
assert.deepEqual(auswerten({ name: 'data:build', bau: true }, 0, '⚠ Widerspruch (Vergleichsmodus): x\nfertig')['data:build'], { schritt: 'data:build', status: 0, zeilen: ['⚠ Widerspruch (Vergleichsmodus): x'] }, 'der Bau sagt es auch bei Exit 0')
assert.deepEqual(auswerten({ name: 'data:build', bau: true }, 0, 'fertig')['data:build'].zeilen, [])
const liste = { name: 'check:logic', liste: true }
const LISTE = '[check:logic 1/2] pipeline/check-a.ts\n✖ Titel 3\n[check:logic 2/2] pipeline/check-b.ts\n✖ erwartet\ncheck:logic: 1 von 2 Prüfungen rot:\n  - pipeline/check-a.ts\n'
assert.deepEqual(auswerten(liste, 1, LISTE), {
  'check:logic': { schritt: 'check:logic', status: 0, zeilen: [] },
  'pipeline/check-a.ts': { schritt: 'check:logic', status: 1, zeilen: ['✖ Titel 3'] },
}, 'eine rote Liste zählt ihre roten Prüfungen einzeln')
assert.deepEqual(auswerten(liste, 1, '::error::Dublette'), { 'check:logic': { schritt: 'check:logic', status: 1, zeilen: ['::error::Dublette'] } }, 'die Liste selbst ist gescheitert')
assert.deepEqual(auswerten(liste, 0, LISTE), { 'check:logic': { schritt: 'check:logic', status: 0, zeilen: [] } })

// ---------- Umgebung ----------
const env = umgebung(7, '/tmp/ort', { PATH: 'x', GH_TOKEN: 'geheim', TMDB_API_KEY: 'geheim', LAUF_TOKEN: 'geheim', NODE_OPTIONS: '--max-old-space-size=1', TZ: 'Europe/Berlin' })
assert.deepEqual(env, {
  PATH: 'x',
  TZ: 'UTC',
  UHR_VERSATZ_MS: '7',
  NETZ_WIEDERHOLEN_PAUSE_S: '0',
  NODE_OPTIONS: '--max-old-space-size=1 --require "/tmp/ort/uhr-versatz.cjs" --require "/tmp/ort/netz-aus.cjs"',
}, 'kein Geheimnis, UTC, beide Vorlader')

// ---------- Ersatz-Katalog ----------
const COVER = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/'
const katalog = ersatzKatalog({
  geholtAm: '2026-12-25T00:00:00.000Z',
  ohneSynchro: [
    { id: 900002, malId: 7, titleRomaji: 'R', titleEn: 'E', titleNative: 'N', format: 'TV', jpYear: 2027, jpStart: '2027-02', jpStatus: 'NOT_YET_RELEASED', episodes: 12, land: 'CN', genres: ['Drama'], score: 70, coverImage: `${COVER}large/a.jpg` },
    { id: 10_900_003, titleRomaji: 'aniSearch-Zeile' },
    { id: -900004, titleRomaji: 'Cartoon' },
  ],
  titel: [{ id: 900001, titleRomaji: 'S', jpStart: 'falsche Quelle', jpEnd: '2020-01-01', coverImage: 'https://image.tmdb.org/b.jpg' }],
  starts: new Map([[900001, '2019-10-01']]),
})
const LEER = { format: null, jahr: null, folgen: null, genres: [], score: null, cover: null }
assert.deepEqual(katalog, {
  geholtAm: '2026-12-25T00:00:00.000Z',
  eintraege: [
    { ...LEER, id: 900001, t: ['S', null, null], start: '2019-10-01', status: 'FINISHED' },
    { id: 900002, mal: 7, t: ['R', 'E', 'N'], format: 'TV', jahr: 2027, folgen: 12, start: '2027-02', status: 'NOT_YET_RELEASED', land: 'CN', genres: ['Drama'], score: 70, cover: 'large/a.jpg' },
  ],
}, 'nach Kennung, ohne aniSearch-Zeilen und Cartoons')
const kennungen = ersatzKatalog({ ohneSynchro: [0, 1, 9_999_999, 10_000_000].map((id) => ({ id })), titel: [], starts: new Map() }).eintraege
assert.deepEqual(kennungen.map((e) => [e.id, e.status]), [[1, null], [9_999_999, null]], 'Grenzen der AniList-Kennungen')

const toggle = [
  { id: 900011, titleRomaji: 'G', jpStart: '2027-04-08', jpStatus: 'NOT_YET_RELEASED', jpYear: 2027 },
  { id: 900012, titleRomaji: 'H', jpStart: '2026-10', jpStatus: 'RELEASING' },
  { id: 900013, titleRomaji: 'I', jpStart: '2027' },
  { id: 900014, titleRomaji: 'J', jpYear: 2028 },
  { id: 900015, titleRomaji: 'ohne Deutsch' },
  { id: 900016, titleRomaji: 'ohne Marke' },
  { id: 10_900_017, titleRomaji: 'aniSearch-Zeile' },
]
const abgerufen = ersatzAbgerufene(toggle, { 900011: 'p', 900012: 'd', 900013: 'c', 900014: 'p', 900015: '-', 10900017: 'p' })
assert.deepEqual(Object.values(abgerufen).map((m) => [m.id, m.title.romaji, m.season, m.status, Object.values(m.startDate)]), [
  [900011, 'G', 'SPRING', 'NOT_YET_RELEASED', [2027, 4, 8]],
  [900012, 'H', 'FALL', 'RELEASING', [2026, 10, null]],
  [900013, 'I', null, null, [2027, null, null]],
  [900014, 'J', null, null, [2028, null, null]],
], 'geplante, vertonte und abgebrochene Titel hinter dem Toggle, Datum so genau wie bekannt')

// ---------- Vorlader im Kindprozess ----------
const kind = (vorlader, code, umwelt = {}, art = '-p') => {
  const r = spawnSync(process.execPath, ['--require', join(hier, vorlader), art, code], { encoding: 'utf8', timeout: 30_000, windowsHide: true, env: { ...process.env, NODE_OPTIONS: '', TZ: 'UTC', ...umwelt } })
  return r.status === 0 ? r.stdout.trim() : `Exit ${r.status}: ${/\w*Error: .*/.exec(r.stderr)?.[0]}`
}
const WOCHE = String(7 * 86_400_000)
// Der Abstand zur ungestellten Uhr des Kinds selbst (ein eigener Kontext hat sein eigenes Date), damit der Test an keiner echten Uhrzeit hängt.
const ABSTAND = (jetzt) => `Math.round((${jetzt} - require("node:vm").runInNewContext("Date.now()")) / 60000) + 0`
const uhr = (code, ms = WOCHE) => kind('uhr-versatz.cjs', code, { UHR_VERSATZ_MS: ms })
for (const jetzt of ['Date.now()', 'new Date().getTime()', 'Date.parse(Date())', 'new (class extends Date {})().getTime()', 'performance.timeOrigin + performance.now()']) assert.equal(uhr(ABSTAND(jetzt)), '10080', jetzt)
const FORMAT = 'const f = new Intl.DateTimeFormat("sv-SE"); const soll = new Date().toISOString().slice(0, 10);'
assert.equal(uhr(`${FORMAT} f.format() === soll && f.formatToParts().map((p) => p.value).join("") === soll`), 'true', 'Intl ohne Zeitpunkt')
assert.equal(uhr(`${FORMAT} f.format(0) + f.formatToParts(0)[0].value`), '1970-01-011970', 'Intl mit Zeitpunkt')
assert.equal(uhr('class U extends Date {}; new U() instanceof U'), 'true', 'eine Unterklasse bleibt sie selbst')
assert.equal(uhr('new Date(0).toISOString() + new Date(2026, 0, 2).getDate() + Date.UTC(1970, 0, 2) + (structuredClone(new Date(0)) instanceof Date)'), '1970-01-01T00:00:00.000Z286400000true', 'mit Argumenten wie das Original')
assert.equal(uhr(ABSTAND('Date.now()'), ''), '0', 'ohne Variable geht die Uhr richtig')
assert.equal(uhr(ABSTAND('Date.now()'), '0'), '0')
assert.match(uhr('1', 'morgen'), /^Exit 1: Error: UHR_VERSATZ_MS ist keine ganze Zahl: „morgen“/)
assert.equal(uhr(`require("node:child_process").execFileSync(process.execPath, ["-p", ${JSON.stringify(ABSTAND('Date.now()'))}], { encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "--require " + ${JSON.stringify(join(hier, 'uhr-versatz.cjs'))} } }).trim()`), '10080', 'auch im Kindeskind')

const abruf = (ziel) => kind('netz-aus.cjs', `fetch(${ziel}).then((r) => r.text()).then((t) => console.log(t), (e) => console.log(e.message, e.cause?.message))`, {}, '-e')
for (const ziel of ['"https://example.invalid/x"', 'new URL("https://example.invalid/x")', 'new Request("https://example.invalid/x")']) assert.equal(abruf(ziel), 'fetch failed Zeitprobe: kein Netz (example.invalid)', ziel)
assert.equal(abruf('"data:text/plain,da"'), 'da')
const EIGENER = 'const s = require("node:http").createServer((q, a) => a.end(q.method)).listen(0, "127.0.0.1", () => fetch("http://127.0.0.1:" + s.address().port, { method: "POST" }).then((r) => r.text()).then((t) => { console.log(t); s.close() }))'
assert.equal(kind('netz-aus.cjs', EIGENER, {}, '-e'), 'POST', 'der eigene Rechner bleibt erreichbar, samt Optionen')

console.log('zeitprobe-teile: alle Fälle grün')
