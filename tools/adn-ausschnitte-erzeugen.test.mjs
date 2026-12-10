/** Test zu `tools/adn-ausschnitte-erzeugen.mjs`: Aufruf `node tools/adn-ausschnitte-erzeugen.test.mjs`. Wegwerf-Wurzel unter tmpdir (Archiv, gespeicherte Seiten, Ausgabe), kein echtes `data/`. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'adn-ausschnitte-erzeugen.mjs')
const AUSGABE = 'extension/adn-ausschnitte.fixture.json'

/** Ein Archiv-Video mit allen zwölf übernommenen Feldern plus Feldern, die nie übernommen werden dürfen. */
const roh = (id, order, season, showId) => ({
  id,
  order,
  season,
  title: `Titel ${id}`,
  name: `Name ${id}`,
  number: `${id}`,
  shortNumber: `k${id}`,
  reference: `ref-${id}`,
  type: 'EPISODE',
  languages: ['vostde'],
  releaseDate: `2026-01-0${(id % 9) + 1}T00:00:00Z`,
  duration: 1400 + id,
  show: {
    id: showId,
    title: `Show ${showId}`,
    geheim: 'x',
  },
  zugangsToken: `GEHEIM-${id}`,
  url: `https://example.invalid/${id}`,
})
/** Dasselbe Video, wie es in der Fixture stehen muss (feste Reihenfolge der Felder). */
const soll = (id, season, showId) => ({
  id,
  title: `Titel ${id}`,
  name: `Name ${id}`,
  number: `${id}`,
  shortNumber: `k${id}`,
  season,
  reference: `ref-${id}`,
  type: 'EPISODE',
  languages: ['vostde'],
  releaseDate: `2026-01-0${(id % 9) + 1}T00:00:00Z`,
  duration: 1400 + id,
  show: {
    id: showId,
    title: `Show ${showId}`,
  },
})

/** Archive: je Show die Videos in absichtlich falscher Reihenfolge; Staffel null bei Filmen. */
const ARCHIVE = {
  1140: [roh(14, 3, null, 1140), roh(11, 1, null, 1140), roh(13, 2, null, 1140), roh(12, 0, null, 1140)],
  1225: [roh(21, 1, null, 1225)],
  1375: [roh(35, 5, 2, 1375), roh(31, 1, 1, 1375), roh(33, 3, 1, 1375), roh(32, 2, 1, 1375), roh(34, 4, 2, 1375), roh(36, 6, 2, 1375)],
  1369: [roh(41, 1, 1, 1369), roh(42, 2, 1, 1369)],
  1433: [roh(51, 2, 1, 1433), roh(52, 1, 1, 1433)],
}

const ALLE_ERLAUBT = ['text-SYNCHRO', 'text-UNTERTITEL', 'text-HD', 'text-SD', 'text-count', 'text-NEUE FOLGE', 'show-tab', 'show-videos', 'show-video-item', 'season-1', 'season-12-selected', 'button-resume']
const VERBOTEN = ['text-SYNCHRO-x', 'xshow-tab', 'season-x', 'season-', 'season-1-unselected', 'text-hd', 'konto-name', 'text-OTHER']

/** Gespeicherte Seite: Kopf und Fuß mit Konto-Testids außerhalb von `<main>`, im Hauptteil die übergebenen. */
const seite = ({ h1 = null, ids = [], kein = false, zaehler = null, fuss = false }) =>
  `<html><head><script id="__NEXT_DATA__">{"token":"GEHEIM"}</script></head><body><header data-testid="text-HD"><span data-testid="konto-profil">Max</span></header>` +
  `<main>${h1 === null ? '' : `<h1 class="t">  ${h1}  </h1>`}${ids.map((t) => `<div data-testid="${t}"></div>`).join('')}` +
  `${zaehler === null ? '' : `<span data-testid="text-count">${zaehler}</span>`}${kein ? '<p>Kein Video verfügbar</p>' : ''}</main>` +
  `<footer data-testid="show-videos">${fuss ? 'Kein Video verfügbar' : ''}</footer></body></html>`

const SEITEN = {
  'example - film page - dub': [['a.html', seite({ h1: 'Film Eins', ids: [...ALLE_ERLAUBT.filter((t) => t !== 'text-count'), ...VERBOTEN], zaehler: '1 Film', fuss: true })]],
  'example - film page - no video': [['THE LEGEND OF HEI I.html', seite({ h1: 'Hei Eins', kein: false })], ['Kopie von THE LEGEND OF HEI II.html', seite({ h1: 'Kopie', kein: false })], ['THE LEGEND OF HEI II.html', seite({ h1: 'Hei Zwei', kein: true })]],
  'example - film page - sub - 3 filme': [['b.html', seite({ h1: 'Dreier', ids: ['text-UNTERTITEL', 'season-1'], zaehler: '3 Filme' })]],
  'example - serien page - dub - abgeschlossen - 2 staffeln': [
    ['Dorohedoro - Staffel 1.html', seite({ h1: 'Dorohedoro S1', ids: ['text-SYNCHRO', 'season-1-selected'] })],
    ['Dorohedoro - Staffel 2.html', seite({ h1: 'Dorohedoro S2', ids: ['text-SYNCHRO', 'season-2-selected'] })],
  ],
  'example - serien page - sub': [['c.html', seite({ ids: ['text-UNTERTITEL'] })]],
  'example - serien page - sub - weekly release - 2 folgen': [['d.html', seite({ h1: 'Wöchentlich', ids: ['text-NEUE FOLGE', 'show-video-item', 'show-video-item'], zaehler: '2 Folgen' })]],
}

const wurzel = mkdtempSync(join(tmpdir(), 'adn-ausschnitte-'))
const lauf = (cwd, ...args) => spawnSync(process.execPath, [WERKZEUG, ...args], { cwd, encoding: 'utf8', timeout: 60_000, windowsHide: true })
let faelle = 0
const ok = (name) => {
  faelle += 1
  console.log(`  ✓ ${name}`)
}

/** Baut eine Arbeitswurzel mit Archiv, Seiten und leerem `extension/`; `aendere(seiten)` darf die Seiten vorher umbauen. */
function baue(name, aendere = () => {}) {
  const cwd = join(wurzel, name)
  mkdirSync(join(cwd, 'data', 'adn-raw'), { recursive: true })
  mkdirSync(join(cwd, 'extension'), { recursive: true })
  for (const [id, videos] of Object.entries(ARCHIVE)) writeFileSync(join(cwd, 'data', 'adn-raw', `${id}.json.gz`), gzipSync(JSON.stringify({ videos, zusatz: 'x' })))
  const seiten = structuredClone(SEITEN)
  aendere(seiten)
  const seitenOrdner = join(cwd, 'seiten')
  for (const [ordner, dateien] of Object.entries(seiten)) {
    mkdirSync(join(seitenOrdner, ordner), { recursive: true })
    for (const [datei, html] of dateien) writeFileSync(join(seitenOrdner, ordner, datei), html)
  }
  return { cwd, seitenOrdner }
}

try {
  {
    const { cwd, seitenOrdner } = baue('gut')
    const r = lauf(cwd, seitenOrdner)
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout, '7 Fälle geschrieben\n')
    ok('Lauf meldet sieben Fälle, Exit 0')
    const text = readFileSync(join(cwd, AUSGABE), 'utf8')
    const erwartet = {
      'film-synchro': {
        show: 1140,
        seite: { h1: 'Film Eins', testids: [...ALLE_ERLAUBT.filter((t) => t !== 'text-count'), 'text-count'], keinVideo: false, zaehler: '1 Film' },
        videos: [soll(12, null, 1140), soll(11, null, 1140)],
      },
      'film-ohne-video': { show: null, seite: { h1: 'Hei Zwei', testids: [], keinVideo: true, zaehler: null }, videos: [] },
      'film-untertitel-3': { show: 1225, seite: { h1: 'Dreier', testids: ['text-UNTERTITEL', 'season-1', 'text-count'], keinVideo: false, zaehler: '3 Filme' }, videos: [soll(21, null, 1225)] },
      'serie-synchro-s1': {
        show: 1375,
        seite: { h1: 'Dorohedoro S1', testids: ['text-SYNCHRO', 'season-1-selected'], keinVideo: false, zaehler: null },
        videos: [soll(31, 1, 1375), soll(32, 1, 1375), soll(34, 2, 1375), soll(35, 2, 1375)],
      },
      'serie-synchro-s2': {
        show: 1375,
        seite: { h1: 'Dorohedoro S2', testids: ['text-SYNCHRO', 'season-2-selected'], keinVideo: false, zaehler: null },
        videos: [soll(31, 1, 1375), soll(32, 1, 1375), soll(34, 2, 1375), soll(35, 2, 1375)],
      },
      'serie-untertitel': { show: 1369, seite: { h1: null, testids: ['text-UNTERTITEL'], keinVideo: false, zaehler: null }, videos: [soll(41, 1, 1369), soll(42, 1, 1369)] },
      'serie-woechentlich': {
        show: 1433,
        seite: { h1: 'Wöchentlich', testids: ['text-NEUE FOLGE', 'show-video-item', 'show-video-item', 'text-count'], keinVideo: false, zaehler: '2 Folgen' },
        videos: [soll(52, 1, 1433), soll(51, 1, 1433)],
      },
    }
    assert.equal(text, JSON.stringify(erwartet, null, 1) + '\n')
    ok('Fixture: Seiten nur aus <main> mit Positivliste, je Staffel zwei Videos nach order, nur die übernommenen Felder')
    assert.ok(!text.includes('GEHEIM') && !text.includes('konto-') && !text.includes('example.invalid'))
    ok('kein Konto-, Token- oder Adressrest in der Ausgabe')
  }
  {
    const { cwd } = baue('ohne-argument')
    const r = lauf(cwd)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /Ordner mit den gespeicherten ADN-Seiten fehlt/)
    assert.ok(!existsSync(join(cwd, AUSGABE)))
    ok('ohne Ordner: Fehler, keine Ausgabedatei')
  }
  {
    const { cwd, seitenOrdner } = baue('doppelt', (s) => s['example - film page - dub'].push(['zweite.html', seite({ h1: 'Doppelt' })]))
    const r = lauf(cwd, seitenOrdner)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /example - film page - dub: 2 Treffer für die Seite/)
    assert.ok(!existsSync(join(cwd, AUSGABE)))
    ok('zwei Seiten ohne Namensteil: Fehler „2 Treffer“, nichts geschrieben')
  }
  {
    const { cwd, seitenOrdner } = baue('fehlt', (s) => s['example - serien page - dub - abgeschlossen - 2 staffeln'].pop())
    const r = lauf(cwd, seitenOrdner)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /0 Treffer für Dorohedoro - Staffel 2/)
    ok('fehlende Staffelseite: Fehler „0 Treffer für <Name>“')
  }
  {
    const { cwd, seitenOrdner } = baue('nicht-html', (s) => s['example - film page - dub'].push(['notiz.txt', 'kein html']))
    const r = lauf(cwd, seitenOrdner)
    assert.equal(r.status, 0, r.stderr)
    ok('Dateien ohne .html zählen nicht als Treffer')
  }
  {
    const { cwd, seitenOrdner } = baue('archiv-weg')
    rmSync(join(cwd, 'data', 'adn-raw', '1369.json.gz'))
    const r = lauf(cwd, seitenOrdner)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /1369\.json\.gz/)
    ok('fehlendes Archiv der Show: Fehler mit Dateiname')
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`adn-ausschnitte-erzeugen.test: ${faelle} Fälle ok`)
