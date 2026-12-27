/**
 * Deutsch nur angenommen, Seite nie gelesen: `ton-nie-gemessen.ts`, DD-63 (`daten-detektiv/regeln-seite-ungemessen.ts`) und die Prime-Prüfliste
 * (`pruefliste-angenommen.mjs`). Je Grenze ein Fall mit und ohne Fund.
 * Typen der Werkzeuge: `pruefliste-angenommen.d.mts`, `pruefliste-termin-ohne-weg.d.mts`.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { tonNurAngenommen } from './daten-detektiv/regeln-seite-ungemessen.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG } from './daten-detektiv/seiten-liste.ts'
import { HOECHSTENS, mitAngenommenen } from './pruefliste-angenommen.mjs'
import { angenommenAbschnitt, angenommeneWege, ART_TEXT, jeAnbieterText, nachBekanntheit, teileNachMessung } from './ton-nie-gemessen.ts'

const seite = (n: number) => `https://www.amazon.de/dp/B0PROBE0${String(n).padStart(2, '0')}`
const kanal = (n: number, extra: object = {}) => ({ platform: 'primevideo', url: seite(n), kanal: 'Crunchyroll', dub: true, dubAbgeleitet: 'kanal-erbt', ...extra })
const joyn = (n: number) => ({ platform: 'joyn', url: `https://www.joyn.de/serien/p${n}`, dub: true, dubAbgeleitet: 'joyn-pauschal' })
const titel = (id: number, streams: object[], extra: object = {}) => ({ id, titleDe: `Titel ${id}`, streams, ...extra }) as unknown as Title
const beleg = (anilistId: number, extra: object) => ({ anilistId, platform: 'primevideo', checkedAt: '2026-10-31', ...extra }) as never
const ids = (w: { t: Title }[]) => w.map((x) => x.t.id)

// ---- Was angenommen ist: abgeleitet, „anderswo“, „netflix-eigen“; gemessen, ohne Deutsch und entfernt nicht ----
{
  const wege = angenommeneWege([
    titel(1, [joyn(1)]),
    titel(2, [kanal(2)]),
    titel(3, [{ platform: 'primevideo', url: seite(3), dub: true, dubBeleg: 'anderswo' }]),
    titel(4, [{ platform: 'netflix', url: 'https://www.netflix.com/title/4', dub: true, dubBeleg: 'netflix-eigen' }]),
    titel(5, [{ platform: 'netflix', url: 'https://www.netflix.com/title/5', dub: true, dubBeleg: 'meldung' }]),
    titel(6, [{ platform: 'adn', url: 'https://adn/6', dub: true }]),
    titel(7, [{ platform: 'primevideo', url: seite(7), dub: false, dubBeleg: 'anderswo' }]),
    titel(8, [{ ...joyn(8), entferntAm: '2026-12-01' }]),
    titel(9, [kanal(9)], {
      watchLinks: [
        { name: 'Amazon Prime (Crunchyroll)', url: seite(9), dubAbgeleitet: 'kanal-erbt' },
        { name: 'Amazon Prime (ADN)', url: seite(10), dubAbgeleitet: 'kanal-erbt' },
        { name: 'Videoload', url: 'https://v/9', dubAbgeleitet: 'telekom-annahme' },
        { name: 'aniSearch', url: 'https://a/9' },
      ],
    }),
  ])
  assert.deepEqual(wege.map((w) => [w.t.id, w.anbieter, w.platform, w.bezug]), [
    [1, 'Joyn', 'joyn', false],
    [2, 'Prime Video (Crunchyroll)', 'primevideo', false],
    [3, 'Prime Video', 'primevideo', false],
    [4, 'Netflix', 'netflix', false],
    [9, 'Prime Video (Crunchyroll)', 'primevideo', false],
    [9, 'Amazon Prime (ADN)', 'primevideo', true],
    [9, 'Videoload', 'Videoload', true],
  ])
}

// ---- Gelesen ist genau die Seite, beim selben Titel und Anbieter ----
{
  const wege = angenommeneWege([titel(2, [kanal(2)])])
  const nie = (belege: never[], meldungen: object = {}) => ids(teileNachMessung(wege, belege, meldungen as never).nie)
  assert.deepEqual(nie([]), [2])
  for (const [extra, was] of [
    [{ url: seite(2), dub: true }, 'Ja'],
    [{ url: seite(2), dub: false }, 'Nein'],
    [{ url: seite(2), kanalMessung: 'ja' }, 'Kanalmessung'],
    [{ url: seite(2), available: false }, 'nicht da'],
    [{ url: seite(2), note: 'Tonspuren: English' }, 'Tonspuren in der Notiz'],
    [{ url: seite(5), note: 'Amazon-Seite B0PROBE002: Tonspuren: English' }, 'Seite in der Notiz'],
    [{ dub: true }, 'Beleg ohne Adresse'],
  ] as const) assert.deepEqual(nie([beleg(2, extra)]), [], was)
  for (const [b, was] of [
    [beleg(2, { url: seite(5), dub: true }), 'andere Seite'],
    [beleg(3, { url: seite(2), dub: true }), 'anderer Titel'],
    [beleg(2, { url: seite(2), dub: true, platform: 'netflix' }), 'anderer Anbieter'],
    [beleg(2, { url: seite(2), dub: true, nurArtikel: true }), 'nur ein Artikel'],
    [beleg(2, { url: seite(2) }), 'Zeile ohne Tonangabe'],
  ] as const) assert.deepEqual(nie([b]), [2], was)
  const meldung = (extra: object) => ({ [seite(6)]: { titleId: 2, plattform: 'primevideo', ...extra } })
  assert.deepEqual(nie([], meldung({ seite: 'B0PROBE002' })), [], 'Meldung nennt die Seite')
  assert.deepEqual(nie([], meldung({ asin: 'B0PROBE002' })), [], 'Meldung nennt die ASIN')
  assert.deepEqual(nie([], { [seite(2)]: { titleId: 2, plattform: 'primevideo' } }), [], 'Meldung unter der Adresse')
  assert.deepEqual(nie([], meldung({ seite: 'B0PROBE005' })), [2])
  assert.deepEqual(nie([], meldung({ titleId: 3, seite: 'B0PROBE002' })), [2])
  assert.deepEqual(nie([], meldung({ plattform: 'netflix', seite: 'B0PROBE002' })), [2])
}

// ---- Gelesen ohne Deutsch: die jüngste Lesung zählt ----
{
  const wege = angenommeneWege([titel(2, [kanal(2)])])
  const nein = (...belege: never[]) => ids(teileNachMessung(wege, belege).nein)
  const lesung = (kanalMessung: string, checkedAt: string) => beleg(2, { url: seite(2), kanalMessung, checkedAt })
  assert.deepEqual(nein(lesung('nein', '2026-10-31')), [2])
  assert.deepEqual(nein(lesung('ja', '2026-10-13'), lesung('nein', '2026-10-31')), [2])
  assert.deepEqual(nein(lesung('nein', '2026-10-13'), lesung('ja', '2026-10-31')), [])
  assert.deepEqual(nein(lesung('ja', '2026-10-31'), lesung('nein', '2026-10-13')), [])
}

// ---- Felder des Wegs, Adressformen, Gleichstand ----
{
  const [mitSeite, bezug] = angenommeneWege([titel(1, [kanal(1, { seite: seite(2) })], { watchLinks: [{ name: 'Videoload', url: 'https://v/1', dubAbgeleitet: 'telekom-annahme' }] })])
  assert.deepEqual([mitSeite!.url, mitSeite!.seite, bezug!.url, bezug!.art], [seite(1), seite(2), 'https://v/1', 'telekom-annahme'])
  assert.deepEqual(teileNachMessung([mitSeite!], [beleg(1, { url: seite(2), dub: true })]).nie, [], 'die Seite hinter der Adresse zählt')
  const gti = 'amzn1.dv.gti.0a1b2c3d-1111-2222-3333-444455556666'
  const beiGti = angenommeneWege([titel(1, [kanal(1, { url: `https://watch.amazon.de/detail?gti=${gti}` })])])
  const unterDetail = `https://www.amazon.de/gp/video/detail/${gti}`
  assert.deepEqual(teileNachMessung(beiGti, [beleg(1, { url: unterDetail, dub: true })]).nie, [], 'Beleg: dieselbe Kennung in anderer Form')
  assert.deepEqual(teileNachMessung(beiGti, [], { [unterDetail]: { titleId: 1, plattform: 'primevideo' } }).nie, [], 'Meldung: dieselbe Kennung in anderer Form')
  const netflix = angenommeneWege([titel(1, [{ platform: 'netflix', url: 'https://www.netflix.com/title/81', dub: true, dubBeleg: 'netflix-eigen' }])])
  const beimNetflix = 'http://netflix.com/title/81/'
  assert.deepEqual(teileNachMessung(netflix, [beleg(1, { platform: 'netflix', url: beimNetflix, dub: true })]).nie, [], 'Beleg: Adresse ohne Amazon-Kennung')
  assert.deepEqual(teileNachMessung(netflix, [], { [beimNetflix]: { titleId: 1, plattform: 'netflix' } }).nie, [], 'Meldung: Adresse ohne Amazon-Kennung')
  const gleichTags = (a: string, b: string) => teileNachMessung([mitSeite!], [a, b].map((kanalMessung) => beleg(1, { url: seite(1), kanalMessung }))).nein.length
  assert.deepEqual([gleichTags('ja', 'nein'), gleichTags('nein', 'ja')], [1, 0], 'am selben Tag gilt die spätere Zeile')
}
{
  const weg = (id: number, bezug: boolean, score?: number, jpYear?: number) => ({ t: titel(id, [], { score, jpYear }), bezug }) as never
  const reihe = (...w: never[]) => [...w].sort(nachBekanntheit).map((x: { t: Title }) => x.t.id)
  assert.deepEqual(reihe(weg(1, true, 99), weg(2, false, 1)), [2, 1], 'Anbieter-Weg vor Bezugsweg')
  assert.deepEqual(reihe(weg(2, false, 1), weg(1, true, 99)), [2, 1])
  assert.deepEqual(reihe(weg(1, false), weg(2, false, 1)), [2, 1], 'ohne Bewertung zählt als 0')
  assert.deepEqual(reihe(weg(2, false, 1), weg(1, false)), [2, 1])
  assert.deepEqual(reihe(weg(1, false, 5), weg(2, false, 5, 1)), [2, 1], 'ohne Jahr zählt als 0')
  assert.deepEqual(reihe(weg(2, false, 5, 1), weg(1, false, 5)), [2, 1])
  assert.deepEqual(reihe(weg(1, false, 5, 2000), weg(2, false, 5, 2020)), [2, 1], 'jüngeres Jahr zuerst')
  assert.deepEqual(reihe(weg(2, false, 5, 2000), weg(1, false, 5, 2000)), [1, 2])
}
{
  const arten = ['kanal-erbt', 'telekom-annahme', 'schwester-shop'].map((art, i) => titel(i + 1, [kanal(i + 1, { dubAbgeleitet: art })]))
  const belegArt = ['anderswo', 'netflix-eigen'].map((dubBeleg, i) => titel(i + 4, [{ platform: 'netflix', url: `https://www.netflix.com/title/${i}`, dub: true, dubBeleg }]))
  const r = tonNurAngenommen({ heute: '2026-12-26', titles: [...arten, ...belegArt], cartoons: [], releases: [] } as unknown as Bestand)
  for (const t of r.treffer) assert.match(t.text, /: Deutsch (vom|aus der|von einer) .+, Seite nie gemessen$/)
  assert.equal(r.treffer.length, 5)
  assert.equal(Object.keys(ART_TEXT).length, 6)
  assert.equal(r.treffer[0]!.ort, seite(1))
  assert.match(r.hinweis!, /Weg behauptet es: 0$/)
}
{
  const namenlos = (id: number, extra: object) => ({ id, streams: [kanal(id)], ...extra }) as unknown as Title
  const rel = (slug: string, datum: string) => ({ slug, titleId: 9, name: slug, platform: 'adn', releaseType: 'batch', schedule: { firstEpisodeDate: datum } }) as unknown as Release
  const basis = { heute: '2026-12-26', titles: [namenlos(1, {}), namenlos(2, { titleEn: 'Zwei' })], cartoons: [], releases: [rel('a-frueh', '2019-01-01'), rel('b-spaet', '2025-01-01')] }
  const nein = [1, 2].map((id) => beleg(id, { url: seite(id), kanalMessung: 'nein' }))
  const r = tonNurAngenommen({ ...basis, handbelege: nein } as unknown as Bestand)
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['b-spaet', 'a-frueh'], 'jüngste Starts zuerst')
  assert.match(r.hinweis!, /Weg behauptet es: 2 \(1 1, Zwei 2\)$/)
  assert.equal(r.name, 'Deutsch nur angenommen, Seite nie gemessen (ganzer Bestand)')
  assert.equal(r.folge, 'Besucher schaltet ein und hört kein Deutsch')
  const meldungen = { [seite(1)]: { titleId: 1, plattform: 'primevideo' } }
  assert.equal(tonNurAngenommen({ ...basis, releases: [], primeMeldungen: meldungen } as unknown as Bestand).treffer.length, 1, 'eine Meldung zählt als gelesen')
  assert.deepEqual(EINSTUFUNG['DD-63'] && [EINSTUFUNG['DD-63'].wirkung, EINSTUFUNG['DD-63'].sicherheit, EINSTUFUNG['DD-63'].empfehlung], [3, 0.5, 'nein'])
  assert.match(EINSTUFUNG['DD-63']!.stichprobe!, /Altbestand als Messung/)
}

// ---- DD-63: ohne Altersgrenze, je Anbieter ausgewiesen, nur Messung ----
{
  const rel = (slug: string, titleId: number, datum: string, platform = 'adn') =>
    ({ slug, titleId, name: slug, platform, releaseType: 'batch', schedule: { firstEpisodeDate: datum } }) as unknown as Release
  const b = {
    heute: '2026-12-26',
    titles: [titel(1, [joyn(1)], { score: 50 }), titel(2, [kanal(2)], { score: 90 }), titel(3, [joyn(3)], { score: 80 }), titel(4, [{ platform: 'adn', url: 'https://adn/4', dub: true, dubBeleg: 'adn' }])],
    cartoons: [titel(-5, [joyn(5)])],
    /* Alt und angenommen: als Weg; alt und gemessen: nicht; 120 Tage gehören DD-58, 121 hierher. */
    releases: [rel('alt-joyn', 1, '2020-01-01', 'joyn'), rel('alt-gemessen', 4, '2020-01-01'), rel('tag-121', 7, '2026-08-27'), rel('tag-120', 8, '2026-08-28'), rel('aelter', 6, '2019-01-01')],
    handbelege: [beleg(2, { url: seite(2), kanalMessung: 'nein' })],
  } as unknown as Bestand
  const r = tonNurAngenommen(b)
  assert.equal(r.id, 'DD-63')
  assert.equal(r.geprueft, 4)
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['3|Joyn|https://www.joyn.de/serien/p3', '1|Joyn|https://www.joyn.de/serien/p1', '-5|Joyn|https://www.joyn.de/serien/p5', 'tag-121', 'aelter'])
  assert.equal(r.treffer[0]!.text, 'Titel 3, Joyn: Deutsch pauschal, weil Joyn deutsch ist, Seite nie gemessen')
  assert.equal(r.treffer[3]!.text, 'tag-121, ADN: Start 2026-08-27 als deutsch geführt, Ton nie gemessen')
  assert.equal(r.hinweis, 'je Anbieter: Joyn 3; je Art: joyn-pauschal 3; alte Starts 2; Seite gelesen ohne Deutsch, Weg behauptet es: 1 (Titel 2 2)')
  assert.ok(MESSUNG.has('DD-63'), 'Altbestand meldet nicht täglich neu')
}
assert.equal(jeAnbieterText(['a', 'c', 'b', 'c']), 'c 2, a 1, b 1')
assert.equal(jeAnbieterText(['b', 'a']), 'a 1, b 1')
assert.equal(jeAnbieterText(['a', 'b']), 'a 1, b 1')

// ---- Liste ohne Erweiterung ----
assert.deepEqual(angenommenAbschnitt([]), [])
{
  const text = angenommenAbschnitt(angenommeneWege([titel(1, [joyn(1)], { score: 1 }), titel(2, [joyn(2)], { score: 9 })])).join('\n')
  assert.match(text, /Seite nie gelesen \(2\)/)
  assert.match(text, /\| Titel 2 \| 2 \| \[öffnen\]\(https:\/\/www\.joyn\.de\/serien\/p2\) \|\n\| Titel 1 \| 1 \|/)
}

{
  const roh = (id: number, extra: object) => ({ id, streams: [joyn(id)], ...extra }) as unknown as Title
  const text = angenommenAbschnitt(angenommeneWege([roh(1, { titleDe: 'A|B', score: 3 }), roh(2, { titleEn: 'Nur englisch', score: 2 }), roh(3, { titleRomaji: 'Romaji', score: 1 }), roh(4, {})])).join('\n')
  for (const zeile of ['| A/B | 1 |', '| Nur englisch | 2 |', '| Romaji | 3 |', '| 4 | 4 |']) assert.ok(text.includes(zeile), zeile)
}

// ---- Prime-Prüfliste: hinten dran, höchstens `HOECHSTENS`, Vorhandenes und Gesehenes nicht ----
{
  const viele = Array.from({ length: HOECHSTENS + 5 }, (_, i) => titel(i + 1, [kanal(i + 1)], { score: i }))
  const { liste, dazu } = mitAngenommenen({ B0VORN0001: { titel: 'vorn' } }, viele, [], {})
  assert.equal(HOECHSTENS, 25)
  assert.equal(dazu, HOECHSTENS)
  assert.equal(Object.keys(liste).length, HOECHSTENS + 1)
  assert.deepEqual(Object.keys(liste).slice(0, 2), ['B0VORN0001', 'B0PROBE030'], 'hinten dran, die bestbewerteten zuerst')
  assert.equal(liste.B0PROBE001, undefined)
  const zwei = [titel(1, [kanal(1)]), titel(2, [kanal(2)]), titel(3, [kanal(3)]), titel(4, [joyn(4)])]
  const rest = mitAngenommenen({ B0PROBE001: { titel: 'schon da' } }, zwei, [], {}, { gesehen: new Set(['B0PROBE002']) })
  assert.deepEqual(Object.keys(rest.liste), ['B0PROBE001', 'B0PROBE003'])
  assert.equal(rest.liste.B0PROBE001!.titel, 'schon da')
  assert.deepEqual(rest.liste.B0PROBE003!.eintraege, [{ id: 3, name: 'Titel 3', folgen: null, offen: true }])
  const einer = titel(3, [kanal(3, { seite: seite(8) })], { episodes: 12 })
  assert.deepEqual(mitAngenommenen({}, [einer], [], {}).liste.B0PROBE008, {
    titel: 'Titel 3',
    url: seite(8),
    erneut: 'Prime Video (Crunchyroll): „deutsch“ nur angenommen, Seite nie gelesen. Bitte melden',
    eintraege: [{ id: 3, name: 'Titel 3', folgen: 12, offen: true }],
  })
  assert.equal(mitAngenommenen({}, [{ id: 7, streams: [kanal(7)] } as unknown as Title], [], {}).liste.B0PROBE007!.titel, '7')
  assert.equal(mitAngenommenen({}, zwei.slice(2, 3), [], { [seite(3)]: { titleId: 3, plattform: 'primevideo' } }).dazu, 0, 'eine Meldung zählt als gelesen')
  /* Kreislauf: Die Meldung zur Seite (Kanal: nur `kanalMessung`) nimmt den Eintrag herunter. */
  assert.equal(mitAngenommenen({}, zwei.slice(2, 3), [beleg(3, { url: seite(3), kanalMessung: 'nein' })], {}).dazu, 0)
}

// ---- Joyn hat keine Erweiterung: `report-dub-checks` schreibt den Abschnitt in seine Liste, sonst keine ----
for (const offen of [false, true]) {
  const wurzel = mkdtempSync(join(tmpdir(), 'joyn-liste-'))
  try {
    mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
    mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
    /* Ein Weg ohne Angabe: dann schreibt die Zeilenschleife die Joyn-Datei, sonst die Leerfassung. */
    const ohne = offen ? [titel(3, [{ platform: 'joyn', url: 'https://www.joyn.de/serien/p3' }], { jpEnd: '2020-01-01' })] : []
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([titel(1, [joyn(1)]), titel(4, [joyn(4)]), ...ohne]))
    if (!offen) writeFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), JSON.stringify([titel(-2, [joyn(2)])]))
    writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), "- anilistId: 4\n  platform: joyn\n  dub: true\n  checkedAt: '2026-12-01'\n")
    mkdirSync(join(wurzel, 'daniel-zum-abarbeiten', 'listen'), { recursive: true })
    writeFileSync(join(wurzel, 'daniel-zum-abarbeiten', 'listen', `${'07-netflix'}.md`), 'alt')
    const skript = fileURLToPath(new URL('../pipeline/report-dub-checks.ts', import.meta.url))
    const tsx = pathToFileURL(resolve(import.meta.dirname, '..', 'node_modules', 'tsx', 'dist', 'loader.mjs')).href
    execFileSync(process.execPath, ['--import', tsx, skript], { env: { ...process.env, AK_ROOT: wurzel }, stdio: 'pipe', timeout: 60_000, windowsHide: true })
    const liste = (anbieter: string) => join(wurzel, 'daniel-zum-abarbeiten', 'listen', `07-${anbieter}.md`)
    const text = readFileSync(liste('joyn'), 'utf8')
    assert.match(text, offen ? /## Nur angenommen, Seite nie gelesen \(1\)/ : /## Nur angenommen, Seite nie gelesen \(2\)/)
    assert.equal(/\| Titel -2 \| -2 \|/.test(text), !offen)
    assert.doesNotMatch(text, /Titel 4 /)
    assert.match(text, offen ? /\*\*1 offene Verweise\*\*/ : /keine Verweise ohne Angabe/)
    assert.match(readFileSync(liste('netflix'), 'utf8'), /nichts offen/, 'eine alte Liste wird geleert')
    assert.ok(!existsSync(liste('disneyplus')), 'ohne alte Liste und ohne Abschnitt keine neue')
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('ok ton-nie-gemessen')
