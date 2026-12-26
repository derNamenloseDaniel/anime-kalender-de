/**
 * Deutsch nur angenommen, Seite nie gelesen: `ton-nie-gemessen.ts`, DD-63 (`daten-detektiv/regeln-seite-ungemessen.ts`) und die Prime-Prüfliste
 * (`pruefliste-angenommen.mjs`). Je Grenze ein Fall mit und ohne Fund.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import { tonNurAngenommen } from './daten-detektiv/regeln-seite-ungemessen.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG } from './daten-detektiv/seiten-liste.ts'
import { HOECHSTENS, mitAngenommenen } from './pruefliste-angenommen.mjs'
import { angenommenAbschnitt, angenommeneWege, jeAnbieterText, teileNachMessung } from './ton-nie-gemessen.ts'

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

// ---- Liste ohne Erweiterung ----
assert.deepEqual(angenommenAbschnitt([]), [])
{
  const text = angenommenAbschnitt(angenommeneWege([titel(1, [joyn(1)], { score: 1 }), titel(2, [joyn(2)], { score: 9 })])).join('\n')
  assert.match(text, /Seite nie gelesen \(2\)/)
  assert.match(text, /\| Titel 2 \| 2 \| \[öffnen\]\(https:\/\/www\.joyn\.de\/serien\/p2\) \|\n\| Titel 1 \| 1 \|/)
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
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([titel(1, [joyn(1)]), ...ohne]))
    writeFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), JSON.stringify([titel(-2, [joyn(2)])]))
    const skript = fileURLToPath(new URL('../pipeline/report-dub-checks.ts', import.meta.url))
    const tsx = pathToFileURL(resolve(import.meta.dirname, '..', 'node_modules', 'tsx', 'dist', 'loader.mjs')).href
    execFileSync(process.execPath, ['--import', tsx, skript], { env: { ...process.env, AK_ROOT: wurzel }, stdio: 'pipe', timeout: 60_000, windowsHide: true })
    const liste = (name: string) => join(wurzel, 'daniel-zum-abarbeiten', 'listen', name)
    const text = readFileSync(liste('07-joyn.md'), 'utf8')
    assert.match(text, /## Nur angenommen, Seite nie gelesen \(2\)/)
    assert.match(text, /\| Titel -2 \| -2 \|/)
    assert.match(text, offen ? /\*\*1 offene Verweise\*\*/ : /keine Verweise ohne Angabe/)
    assert.ok(!existsSync(liste('07-netflix.md')), 'nur Joyn bekommt eine Liste ohne Verweise ohne Angabe')
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

console.log('ok ton-nie-gemessen')
